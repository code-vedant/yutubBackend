import { Router } from "express";
import {
  changeCurrentPassword, getCurrentUser, getUserById, getUserchannelProfile,
  getWatchHistory, loginUser, logoutUser, registerUser, updateAccountsDetails,
  updateUserAvatar, updateUserCoverImage,
} from "../controllers/user.controller.js";
import { upload } from "../middlewares/multer.middlerware.js";
import { verifyJWT } from "../middlewares/auth.middleware.js";

const router = Router();

router.post("/register", upload.single("avatar"), registerUser);
router.post("/login", loginUser);
router.post("/logout", verifyJWT, logoutUser);
router.post("/change-password", verifyJWT, changeCurrentPassword);
router.get("/current-user", verifyJWT, getCurrentUser);
router.patch("/update-account", verifyJWT, updateAccountsDetails);
router.patch("/avatar", verifyJWT, upload.single("avatar"), updateUserAvatar);
router.patch("/cover-image", verifyJWT, upload.single("coverImage"), updateUserCoverImage);
router.get("/history", verifyJWT, getWatchHistory);
router.get("/c/:username", verifyJWT, getUserchannelProfile);
router.get("/:id", getUserById);

export default router;
