// Packages
import asyncHandler from "express-async-handler";
// Models
import CategoryModel from "../models/category.model.js";
// Utils
import { uploadToCloudinary } from "../utils/uploadToCloudinary.js";

// ---------------------------------------------------------------------

/**
 * @desc    Create a new category
 * @route   POST /api/v1/category/create
 * @access  Private
 */
export const createCategory = asyncHandler(async (req, res) => {
  const { name, position } = req.body;

  if (!req.file) {
    res.status(400);
    throw new Error("Category image file is required");
  }

  // Upload to Cloudinary
  const uploadResult = await uploadToCloudinary(req.file.buffer, "categories");

  if (!uploadResult) {
    res.status(500);
    throw new Error("Failed to upload category image to Cloudinary");
  }

  const category = new CategoryModel({
    name,
    position,
    image: uploadResult.secure_url,
    image_public_id: uploadResult.public_id,
  });

  if (!category) {
    res.status(400);
    throw new Error("Failed to create category");
  }

  const savedCategory = await category.save();

  if (!savedCategory) {
    res.status(400);
    throw new Error("Failed to save category");
  }

  res.status(201).json({
    success: true,
    category: savedCategory,
  });
});
