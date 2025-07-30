// routes/fileRoutes.js
import express from "express";
import {
  uploadPhoto,
  updatePhoto,
  deletePhoto,
  getAllPhotos,
  getPhotoById,
} from "../controllers/file.controller.js"; // Adjust path if needed

import upload from "../config/multer.js"; // Adjust path if needed, assuming 'middlewares' folder

const router = express.Router();

// 'photo' is the field name for the uploaded file in the form-data
router.post("/upload", upload.single("photo"), uploadPhoto);
router.put("/update/:id", upload.single("photo"), updatePhoto);
router.delete("/delete/:id", deletePhoto);
router.get("/", getAllPhotos);
router.get("/:id", getPhotoById);

export default router;
