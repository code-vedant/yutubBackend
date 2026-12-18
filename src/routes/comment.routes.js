import { Router } from "express";
import {
  getVideoComments, getTweetComments, getPhotoComments,
  addVideoComment, addTweetComment, addPhotoComment,
  updateComment, deleteComment,
} from "../controllers/comment.controller.js";
import { verifyJWT } from "../middlewares/auth.middleware.js";

const router = Router();

// Explicit resource prefixes prevent three different comment types from
// competing for the same /:id route.
router.get("/video/:videoId", getVideoComments);
router.post("/video/:videoId", verifyJWT, addVideoComment);
router.get("/tweet/:tweetId", getTweetComments);
router.post("/tweet/:tweetId", verifyJWT, addTweetComment);
router.get("/photo/:photoId", getPhotoComments);
router.post("/photo/:photoId", verifyJWT, addPhotoComment);
router.patch("/c/:commentId", verifyJWT, updateComment);
router.delete("/c/:commentId", verifyJWT, deleteComment);

export default router;
