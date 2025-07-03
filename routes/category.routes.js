// Packages
import express from "express";
// Config
import upload from "../config/multer.js";
// Controllers
import {
  createCategory,
  getAllCategories,
  getSingleCategory,
} from "../controllers/category.controller.js";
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


//GET
// get all categories
router.get("/get-all", isAuthenticated, isEmployee, getAllCategories);




//GET
// get single category
router.get("/:id", isAuthenticated, isEmployee, getSingleCategory);
export default router;

