import { Router } from "express";
import {
  deleteVideo,
  getUserVideos,
  getAllVideos,
  getVideoById,
  publishAVideo,
  togglePublishStatus,
  updateVideo,
  addVideoToWatchHistory,
  removeVideoFromWatchHistory
} from "../controllers/video.controller.js";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import { upload } from "../middlewares/multer.middlerware.js";

const router = Router();

router
  .route("/")
  .get(getAllVideos)
  .post(
    verifyJWT,
    upload.fields([
      {
        name: "videoFile",
        maxCount: 1,
      },
      {
        name: "thumbnail",
        maxCount: 1,
      },
    ]),
    publishAVideo
  );

router.route("/user/:userId").get(getUserVideos);

router
  .route("/:videoId")
  .get(getVideoById)
  .delete(verifyJWT,deleteVideo)
  .patch(verifyJWT, upload.single("thumbnail"), updateVideo);

router.route("/watchhistory/:videoId").post(verifyJWT, addVideoToWatchHistory);
router.route("/watchhistory/:videoId").delete(verifyJWT, removeVideoFromWatchHistory);


router.route("/toggle/publish/:videoId").patch(verifyJWT,togglePublishStatus);

export default router;
