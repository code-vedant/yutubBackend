import { Router } from "express";
import {
  addVideoToPlaylist, createPlaylist, deletePlaylist, getPlaylistById,
  getUserPlaylists, removeVideoFromPlaylist, updatePlaylist,
} from "../controllers/playlist.controller.js";
import { verifyJWT } from "../middlewares/auth.middleware.js";

const router = Router();

router.get("/user/:userId", getUserPlaylists);
router.get("/:playlistId", getPlaylistById);
router.use(verifyJWT);
router.post("/", createPlaylist);
router.patch("/add/:videoId/:playlistId", addVideoToPlaylist);
router.patch("/remove/:videoId/:playlistId", removeVideoFromPlaylist);
router.patch("/:playlistId", updatePlaylist);
router.delete("/:playlistId", deletePlaylist);

export default router;
