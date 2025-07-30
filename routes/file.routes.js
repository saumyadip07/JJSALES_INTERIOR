// packages
import express from "express";
//controller
import {
  uploadPhoto,
  updatePhoto,
  deletePhoto,
  getAllPhotos,
  getPhotoById,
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
router.put("/update/:id",
  isAuthenticated,
  isEmployee,
  upload.single("photo"),
  updatePhoto);

//delete photo
//DELETE
router.delete("/delete/:id",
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
router.get("/:id",
  isAuthenticated,
  isEmployee,
  getPhotoById);

export default router;
