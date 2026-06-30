// packages
import express from "express";
//controller
import {
  uploadPhoto,
  updatePhoto,
  deletePhoto,
  getAllPhotos,
  getPhotoByPublicId,
} from "../controllers/file.controller.js"; // Adjust path if needed

//config
import upload from "../config/multer.js"; // Adjust path if needed, assuming 'middlewares' folder

// middlewares
import { isAuthenticated, isEmployee } from "../middlewares/auth.middleware.js";

// routes

const router = express.Router();

//upload photo
//POST
router.post("/upload",
  isAuthenticated,
  isEmployee,
  upload.single("photo"),
  uploadPhoto);

//update photo
//PUT
router.put(
  "/update",
  isAuthenticated,
  isEmployee,
  upload.single("photo"),
  updatePhoto
);

//delete photo
//DELETE
router.delete("/delete",
  isAuthenticated,
  isEmployee,
  deletePhoto);

//get all photos
//GET
router.get("/",
  isAuthenticated,
  isEmployee,
  getAllPhotos);

//get photo by id
//GET
router.get("/get-by-public-id",
  isAuthenticated,
  isEmployee,
  getPhotoByPublicId);

export default router;
