// Packages
import express from "express";
// Config
import upload from "../config/multer.js";
// Controllers
import { createCategory } from "../controllers/category.controller.js";
// Middlewares
import { validateRequest } from "../middlewares/validator.js";
import { isAuthenticated, isEmployee } from "../middlewares/auth.middleware.js";
// Validators
import { createCategoryValidator } from "../validators/category.validator.js";
// Routes
const router = express.Router();

// --------------------------------------------------------------------------------

// POST
// Create a  category
router.post(
  "/create",
  isAuthenticated,
  isEmployee,
  upload.single("image"),
  validateRequest(createCategoryValidator),
  createCategory
);

export default router;
