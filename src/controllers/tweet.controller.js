import mongoose, { isValidObjectId } from "mongoose";
import { Tweet } from "../models/tweet.model.js";
import { User } from "../models/user.model.js";
import { apiResponse } from "../utils/apiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const getAllTweets = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 10));
  const search = String(req.query.search || "").slice(0, 100).replace(/-/g, " ").trim();
  const sortField = ["createdAt"].includes(req.query.sortBy) ? req.query.sortBy : "createdAt";
  const sortOrder = req.query.sortType === "asc" ? 1 : -1;

  const pipeline = [];
  if (search) {
    const escaped = search.replace(/[.*+?^${}()|[\\]\\\\]/g, "\\\\$&");
    pipeline.push({ $match: { content: { $regex: escaped, $options: "i" } } });
  }
  pipeline.push(
    { $sort: { [sortField]: sortOrder, _id: -1 } },
    {
      $lookup: {
        from: "users", localField: "owner", foreignField: "_id", as: "ownerDetails",
        pipeline: [{ $project: { fullName: 1, username: 1, avatar: 1 } }],
      },
    },
    { $unwind: "$ownerDetails" },
    {
      $project: {
        content: 1, images: 1, createdAt: 1, owner: 1,
        "ownerDetails._id": 1, "ownerDetails.fullName": 1,
        "ownerDetails.username": 1, "ownerDetails.avatar": 1,
      },
    }
  );
  const result = await Tweet.aggregatePaginate(Tweet.aggregate(pipeline), { page, limit });
  return res.status(200).json(new apiResponse(200, result, "Tweets fetched successfully"));
});

const getTweetById = asyncHandler(async (req, res) => {
  const { tweetId } = req.params;

  if (!isValidObjectId(tweetId)) {
    return res.status(400).json(new apiResponse(400, null, "Invalid tweet ID"));
  }

  const tweet = await Tweet.findById(tweetId).populate("owner", "fullName username avatar");

  if (!tweet) {
    return res.status(404).json(new apiResponse(404, null, "Tweet not found"));
  }

  return res
    .status(200)
    .json(new apiResponse(200, tweet, "Tweet fetched successfully"));
})

const createTweet = asyncHandler(async (req, res) => {
  const { content } = req.body;

  if (!content || content.trim() === "") {
    return res.status(400).json(new apiResponse(400, null, "Content is required & cannot be empty"));
  }

  let imageUrls = [];

  if (req.files && req.files.length > 0) {
    try {
      const uploadPromises = req.files.map((file) => 
        uploadBufferToCloudinary(file.buffer, "tweets")
      );
      const uploadResults = await Promise.all(uploadPromises);
      imageUrls = uploadResults.map(result => result.secure_url);
    } catch (error) {
      return res.status(500).json(new apiResponse(500, null, "Image upload failed"));
    }
  }

  const tweet = await Tweet.create({
    content,
    owner: req.user._id,
    images: imageUrls, // assuming Tweet schema has images: [String]
  });

  if (!tweet) {
    return res.status(500).json(new apiResponse(500, null, "Tweet creation failed"));
  }

  return res
    .status(201)
    .json(new apiResponse(201, tweet, "Tweet created successfully"));
});

const getUserTweets = asyncHandler(async (req, res) => {
  const { userId } = req.params;
  if (!isValidObjectId(userId)) {
    return res.status(400).json(new apiResponse(400, null, "Invalid user ID"));
  }
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 12));
  const result = await Tweet.aggregatePaginate(
    Tweet.aggregate([
      { $match: { owner: new mongoose.Types.ObjectId(userId) } },
      { $sort: { createdAt: -1, _id: -1 } },
      {
        $lookup: {
          from: "users", localField: "owner", foreignField: "_id", as: "ownerDetails",
          pipeline: [{ $project: { fullName: 1, username: 1, avatar: 1 } }],
        },
      },
      { $unwind: "$ownerDetails" },
    ]),
    { page, limit }
  );
  return res.status(200).json(new apiResponse(200, result, "User tweets fetched successfully"));
});

const updateTweet = asyncHandler(async (req, res) => {
  const { tweetId } = req.params;
  const { content } = req.body;

  if (!content || content.trim() === "") {
    return res.status(400).json(new apiResponse(400, null, "Content cannot be empty"));
  }

  if (!isValidObjectId(tweetId)) {
    return res.status(400).json(new apiResponse(400, null, "Invalid tweet ID"));
  }

  const tweet = await Tweet.findById(tweetId);
  if (!tweet) {
    return res.status(404).json(new apiResponse(404, null, "Tweet not found"));
  }

  if (tweet.owner.toString() !== req.user._id.toString()) {
    return res.status(401).json(new apiResponse(401, null, "User is unauthorized to update this tweet"));
  }

  const updatedTweet = await Tweet.findByIdAndUpdate(
    tweetId,
    {
      $set: { content },
    },
    { new: true }
  );

  if (!updatedTweet) {
    return res.status(500).json(new apiResponse(500, null, "Error while updating tweet"));
  }

  return res
    .status(200)
    .json(new apiResponse(200, updatedTweet, "Tweet updated successfully"));
});

const deleteTweet = asyncHandler(async (req, res) => {
  const { tweetId } = req.params;

  if (!isValidObjectId(tweetId)) {
    return res.status(400).json(new apiResponse(400, null, "Invalid tweet ID"));
  }

  const tweet = await Tweet.findById(tweetId);
  if (!tweet) {
    return res.status(404).json(new apiResponse(404, null, "Tweet not found"));
  }

  if (tweet.owner.toString() !== req.user._id.toString()) {
    return res.status(401).json(new apiResponse(401, null, "User is unauthorized to delete this tweet"));
  }

  const deletedTweet = await Tweet.findByIdAndDelete(tweetId);

  if (!deletedTweet) {
    return res.status(500).json(new apiResponse(500, null, "Error while deleting tweet"));
  }

  return res
    .status(200)
    .json(new apiResponse(200, deletedTweet, "Tweet deleted successfully"));
});


export { getAllTweets,getTweetById,createTweet, getUserTweets, updateTweet, deleteTweet };
