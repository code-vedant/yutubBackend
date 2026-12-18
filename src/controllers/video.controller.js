import mongoose, { isValidObjectId } from "mongoose";
import { Video } from "../models/video.model.js";
import { User } from "../models/user.model.js";
import { apiResponse } from "../utils/apiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { cloudinary, uploadBufferToCloudinary } from "../utils/cloudinary.js";

const getAllVideos = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 10));
  const query = String(req.query.query || "").slice(0, 100).replace(/-/g, " ").trim();
  const allowedSortFields = new Set(["createdAt", "views", "title"]);
  const sortField = allowedSortFields.has(req.query.sortBy) ? req.query.sortBy : "createdAt";
  const sortOrder = req.query.sortType === "asc" ? 1 : -1;

  const pipeline = [{ $match: { isPublished: true } }];

  if (query) {
    // Escape user input so arbitrary regex operators cannot trigger expensive patterns.
    const escaped = query.replace(/[.*+?^${}()|[\\]\\\\]/g, "\\\\$&");
    pipeline.push({
      $match: {
        $or: [
          { title: { $regex: escaped, $options: "i" } },
          { description: { $regex: escaped, $options: "i" } },
        ],
      },
    });
  }

  pipeline.push(
    { $sort: { [sortField]: sortOrder, _id: -1 } },
    {
      $lookup: {
        from: "users",
        localField: "owner",
        foreignField: "_id",
        as: "ownerData",
        pipeline: [{ $project: { fullName: 1, avatar: 1, username: 1 } }],
      },
    },
    { $unwind: { path: "$ownerData", preserveNullAndEmptyArrays: true } },
    {
      $project: {
        title: 1, description: 1, createdAt: 1, duration: 1,
        thumbnail: 1, videoFile: 1, views: 1, isPublished: 1, owner: 1,
        ownerData: 1,
      },
    }
  );

  const result = await Video.aggregatePaginate(Video.aggregate(pipeline), { page, limit });
  return res.status(200).json(new apiResponse(200, result, "Videos fetched successfully"));
});

const getUserVideos = asyncHandler(async (req, res) => {
  const { userId } = req.params;
  if (!isValidObjectId(userId)) {
    return res.status(400).json(new apiResponse(400, null, "Invalid User ID"));
  }

  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 12));
  const pipeline = [
    { $match: { owner: new mongoose.Types.ObjectId(userId), isPublished: true } },
    { $sort: { createdAt: -1, _id: -1 } },
    {
      $lookup: {
        from: "users", localField: "owner", foreignField: "_id", as: "ownerData",
        pipeline: [{ $project: { fullName: 1, avatar: 1, username: 1 } }],
      },
    },
    { $unwind: { path: "$ownerData", preserveNullAndEmptyArrays: true } },
    {
      $project: {
        _id: 1, title: 1, description: 1, thumbnail: 1, videoFile: 1,
        duration: 1, views: 1, isPublished: 1, createdAt: 1, ownerData: 1,
      },
    },
  ];
  const videos = await Video.aggregatePaginate(Video.aggregate(pipeline), { page, limit });
  return res.status(200).json(new apiResponse(200, videos, "User videos fetched successfully"));
});

const publishAVideo = asyncHandler(async (req, res) => {
  const { title, description } = req.body;
  const thumbnailBuffer = req.files?.thumbnail?.[0]?.buffer;
  const videoBuffer = req.files?.videoFile?.[0]?.buffer;

  if (!title) {
    return res
      .status(400)
      .json(new apiResponse(400, null, "Please provide a title"));
  }
  if (!description) {
    return res
      .status(400)
      .json(new apiResponse(400, null, "Please provide a description"));
  }
  if (!thumbnailBuffer) {
    return res
      .status(400)
      .json(new apiResponse(400, null, "Thumbnail is required"));
  }
  if (!videoBuffer) {
    return res
      .status(400)
      .json(new apiResponse(400, null, "Video is required"));
  }

  const thumbnail = await uploadBufferToCloudinary(thumbnailBuffer, `thumbnail_${title}`);
  const video = await uploadBufferToCloudinary(videoBuffer, `video_${title}`);

  if (!thumbnail?.url) {
    return res
      .status(500)
      .json(new apiResponse(500, null, "Error while uploading thumbnail"));
  }
  if (!video?.url) {
    return res
      .status(500)
      .json(new apiResponse(500, null, "Error while uploading video"));
  }

  const newVideo = await Video.create({
    title,
    description,
    thumbnail: thumbnail.secure_url || thumbnail.url,
    videoFile: video.secure_url || video.url,
    duration: video.duration,
    owner: req.user._id,
  });

  return res
    .status(200)
    .json(new apiResponse(200, newVideo, "Video uploaded successfully"));
});

const getVideoById = asyncHandler(async (req, res) => {
  const { videoId } = req.params;
  if (!isValidObjectId(videoId)) {
    return res.status(400).json(new apiResponse(400, null, "Invalid Video ID"));
  }

  const videoObjectId = new mongoose.Types.ObjectId(videoId);
  const userObjectId = req.user?._id
    ? new mongoose.Types.ObjectId(req.user._id)
    : null;

  // Increment views separately; count lookups return one small document each
  // instead of materialising every comment and like into the video document.
  await Video.updateOne({ _id: videoObjectId }, { $inc: { views: 1 } });

  const pipeline = [
    { $match: { _id: videoObjectId } },
    {
      $lookup: {
        from: "users", localField: "owner", foreignField: "_id", as: "owner",
        pipeline: [{ $project: { fullName: 1, username: 1, avatar: 1 } }],
      },
    },
    { $unwind: { path: "$owner", preserveNullAndEmptyArrays: true } },
    {
      $lookup: {
        from: "comments", localField: "_id", foreignField: "video", as: "commentStats",
        pipeline: [{ $count: "count" }],
      },
    },
    {
      $lookup: {
        from: "likes", localField: "_id", foreignField: "video", as: "likeStats",
        pipeline: [{ $count: "count" }],
      },
    },
  ];

  if (userObjectId) {
    pipeline.push({
      $lookup: {
        from: "likes",
        let: { currentVideoId: "$_id" },
        pipeline: [{
          $match: {
            $expr: {
              $and: [
                { $eq: ["$video", "$$currentVideoId"] },
                { $eq: ["$likedBy", userObjectId] },
              ],
            },
          },
        }, { $limit: 1 }, { $project: { _id: 1 } }],
        as: "viewerLike",
      },
    });
  }

  pipeline.push({
    $project: {
      _id: 1, videoFile: 1, thumbnail: 1, title: 1, description: 1,
      duration: 1, views: 1, isPublished: 1, createdAt: 1,
      owner: {
        _id: { $ifNull: ["$owner._id", null] },
        username: { $ifNull: ["$owner.username", "Unknown"] },
        fullName: { $ifNull: ["$owner.fullName", "Unknown"] },
        avatar: { $ifNull: ["$owner.avatar", ""] },
      },
      commentsCount: { $ifNull: [{ $arrayElemAt: ["$commentStats.count", 0] }, 0] },
      likesCount: { $ifNull: [{ $arrayElemAt: ["$likeStats.count", 0] }, 0] },
      isLiked: userObjectId ? { $gt: [{ $size: "$viewerLike" }, 0] } : { $literal: false },
    },
  });

  const [video] = await Video.aggregate(pipeline);
  if (!video) {
    return res.status(404).json(new apiResponse(404, null, "Video not found"));
  }

  return res.status(200).json(new apiResponse(200, video, "Video fetched successfully"));
});

const updateVideo = asyncHandler(async (req, res) => {
  const { videoId } = req.params;

  if (!isValidObjectId(videoId)) {
    return res.status(400).json(new apiResponse(400, null, "Invalid video ID"));
  }

  const { title, description } = req.body;
  const thumbnailBuffer = req.file?.buffer;

  if (!title) {
    return res
      .status(401)
      .json(new apiResponse(401, null, "Please provide a title"));
  }
  if (!description) {
    return res
      .status(401)
      .json(new apiResponse(401, null, "Please provide a description"));
  }
  const existingVideo = await Video.findOne({ _id: videoId, owner: req.user._id });
  if (!existingVideo) {
    return res.status(404).json(new apiResponse(404, null, "Video not found or not owned by user"));
  }

  const thumbnail = thumbnailBuffer
    ? await uploadBufferToCloudinary(thumbnailBuffer, `thumbnail_${videoId}`)
    : null;

  if (thumbnailBuffer && !thumbnail?.secure_url) {
    return res.status(500).json(new apiResponse(500, null, "Error while uploading thumbnail"));
  }

  const update = { title: title.trim(), description: description.trim() };
  if (thumbnail?.secure_url) update.thumbnail = thumbnail.secure_url;
  const video = await Video.findOneAndUpdate(
    { _id: videoId, owner: req.user._id },
    update,
    { new: true, runValidators: true }
  );

  return res
    .status(200)
    .json(new apiResponse(200, video, "Video updated successfully"));
});

const deleteVideo = asyncHandler(async (req, res) => {
  const { videoId } = req.params;

  if (!isValidObjectId(videoId)) {
    return res.status(400).json(new apiResponse(400, null, "Invalid video id"));
  }

  const video = await Video.findOneAndDelete({ _id: videoId, owner: req.user._id });

  if (!video) {
    return res.status(404).json(new apiResponse(404, null, "Video not found"));
  }

  return res
    .status(200)
    .json(new apiResponse(200, video, "Video deleted successfully"));
});

const togglePublishStatus = asyncHandler(async (req, res) => {
  const { videoId } = req.params;

  if (!isValidObjectId(videoId)) {
    return res.status(400).json(new apiResponse(400, null, "Invalid video id"));
  }

  const video = await Video.findOne({ _id: videoId, owner: req.user._id });
  if (!video) {
    return res.status(404).json(new apiResponse(404, null, "Video not found"));
  }

  video.isPublished = !video.isPublished;
  await video.save();

  return res
    .status(200)
    .json(new apiResponse(200, video, "Video status updated successfully"));
});

const addVideoToWatchHistory = asyncHandler(async (req, res) => {
  const { videoId } = req.params;

  if (!videoId) {
    return res.status(400).json(new apiResponse(400, null, "Invalid video id"));
  }

  let videoObjectId;
  try {
    videoObjectId = new mongoose.Types.ObjectId(videoId);
  } catch {
    return res
      .status(400)
      .json(new apiResponse(400, null, "Invalid Video ID format"));
  }

  const video = await Video.findById(videoObjectId);
  if (!video) {
    return res.status(404).json(new apiResponse(404, null, "Video not found"));
  }

  // Use an atomic update instead of saving the potentially stale req.user
  // document. Concurrent API requests can otherwise trigger a Mongoose
  // VersionError when watchHistory is modified by another request.
  await User.updateOne(
    { _id: req.user._id },
    [
      {
        $set: {
          watchHistory: {
            $concatArrays: [
              [videoObjectId],
              {
                $filter: {
                  input: { $ifNull: ["$watchHistory", []] },
                  as: "watchedVideoId",
                  cond: { $ne: ["$$watchedVideoId", videoObjectId] },
                },
              },
            ],
          },
        },
      },
    ]
  );

  return res.status(200).json(
    new apiResponse(200, video, "Video added to watch history")
  );
});

const removeVideoFromWatchHistory = asyncHandler(async (req, res) => {
  const { videoId } = req.params;

  if (!videoId) {
    return res.status(400).json(new apiResponse(400, null, "Invalid video id"));
  }

  let videoObjectId;
  try {
    videoObjectId = new mongoose.Types.ObjectId(videoId);
  } catch {
    return res
      .status(400)
      .json(new apiResponse(400, null, "Invalid Video ID format"));
  }

  if (!req.user) {
    return res.status(401).json(new apiResponse(401, null, "Unauthorized"));
  }

  const updateResult = await User.updateOne(
    { _id: req.user._id, watchHistory: videoObjectId },
    { $pull: { watchHistory: videoObjectId } }
  );

  if (updateResult.modifiedCount === 0) {
    return res.status(404).json(new apiResponse(404, null, "Video not found in watch history"));
  }

  return res.status(200).json(
    new apiResponse(200, null, "Video removed from watch history")
  );
})


export {
  getAllVideos,
  getUserVideos,
  publishAVideo,
  getVideoById,
  updateVideo,
  deleteVideo,
  togglePublishStatus,
  addVideoToWatchHistory,
  removeVideoFromWatchHistory
};
