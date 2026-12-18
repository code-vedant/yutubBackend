import { Router } from "express";
import {
  createCollection, getUserCollections, getCollectionById,
  addPhotoToCollection, removePhotoFromCollection, deleteCollection, updateCollection,
} from "../controllers/collection.controller.js";
import { verifyJWT } from "../middlewares/auth.middleware.js";

const router = Router();

router.get("/user/:userId", getUserCollections);
router.get("/:collectionId", getCollectionById);
router.use(verifyJWT);
router.post("/", createCollection);
router.patch("/add/:photoId/:collectionId", addPhotoToCollection);
router.patch("/remove/:photoId/:collectionId", removePhotoFromCollection);
router.patch("/:collectionId", updateCollection);
router.delete("/:collectionId", deleteCollection);

export default router;
