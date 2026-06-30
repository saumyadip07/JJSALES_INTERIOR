// Packages
import asyncHandler from "express-async-handler";
import mongoose from "mongoose";
// Models
import CategoryModel from "../models/category.model.js";
import QuotationModel from "../models/quotation.model.js";
// Utils
import {
  deleteFromCloudinary,
  uploadToCloudinary,
} from "../utils/uploadToCloudinary.js";

// ---------------------------------------------------------------------

/**
 * @desc    Create a new category
 * @route   POST /api/v1/category/create
 * @access  Private
 */
export const createCategory = asyncHandler(async (req, res) => {
  const { name, position } = req.body;

  const existedCategoryName = await CategoryModel.findOne({
    name: name,
    isDeleted: false,
  });
  if (existedCategoryName) {
    res.status(400);
    throw new Error("Category name  already exists");
  }

  // console.log(req.file);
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
    data: savedCategory,
  });
});

/**
 * @desc    Get all categories
 * @route   GET /api/v1/category/get-all
 * @access  Public
 */

export const getAllCategories = asyncHandler(async (req, res) => {
  const categories = await CategoryModel.aggregate([
    {
      $match: {
        isDeleted: false,
      },
    },
    {
      $project: {
        _id: 1,
        name: 1,
        position: 1,
        image: 1,
        image_public_id: 1,
      },
    },
  ]);

  categories.sort((a, b) => a.position - b.position);

  res.status(200).json({
    success: true,
    data: categories,
  });
});

/**
 * @desc    Get a single category
 * @route   GET /api/v1/category/:id
 * @access  Public
 */

export const getSingleCategory = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const category = await CategoryModel.aggregate([
    {
      $match: {
        _id: new mongoose.Types.ObjectId(id),
        isDeleted: false,
      },
    },
    {
      $project: {
        _id: 1,
        name: 1,
        position: 1,
        image: 1,
        image_public_id: 1,
      },
    },
  ]);

  if (!category) {
    res.status(404);
    throw new Error("Category not found with this id");
  }

  res.status(200).json({
    success: true,
    data: category,
  });
});

/**
 * @desc    update a category
 * @route   PUT /api/v1/category/update/:id
 * @access  Private
 */

export const updateCategory = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const { name, newPosition } = req.body;

  const category = await CategoryModel.findOne({ _id: id, isDeleted: false });
  if (!category) {
    res.status(400);
    throw new Error("Category not found");
  }

  if (newPosition) {
    let oldPosition = category.position;

    const prevCategory = await CategoryModel.findOne({
      position: newPosition,
      isDeleted: false,
    });

    if (prevCategory) {
      prevCategory.position = oldPosition;
      await prevCategory.save();
    }
    category.position = newPosition;
  }

  if (name) {
    const sameNameCategory = await CategoryModel.findOne({
      name: name,
      isDeleted: false,
    });

    if (sameNameCategory) {
      res.status(400);
      throw new Error("Category name already exists");
    }

    category.name = name;
  }

  if (req.file) {
    let oldImagePublicId = category.image_public_id;

    if (oldImagePublicId) {
      await deleteFromCloudinary(oldImagePublicId);
    }

    // Upload to Cloudinary

    const uploadResult = await uploadToCloudinary(
      req.file.buffer,
      "categories"
    );

    if (!uploadResult) {
      res.status(500);
      throw new Error("Failed to upload category image to Cloudinary");
    }

    category.image = uploadResult.secure_url;
    category.image_public_id = uploadResult.public_id;
  }

  const updatedCategory = await CategoryModel.findByIdAndUpdate(id, category, {
    new: true,
  });
  if (!updatedCategory) {
    res.status(400);
    throw new Error("Failed to update category");
  }
  res.status(200).json({
    success: true,
    message: "Category updated successfully",
    data: updatedCategory,
  });
});

/**
 * @desc    delete a category
 * @route   DELETE /api/v1/category/delete/:id
 * @access  Private
 */

export const deleteCategory = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const category = await CategoryModel.findOne({ _id: id, isDeleted: false });
  if (!category) {
    res.status(400);
    throw new Error("Category not found");
  }

  // is the category present in any quotation
  const quotationWithCategory = await QuotationModel.findOne({
    "rooms.category_data.category_id": new mongoose.Types.ObjectId(id),
    isDeleted: false, // check for active quotations only
  });

  if (quotationWithCategory) {
    res.status(400);
    throw new Error(
      `Cannot delete category. It is currently in use in quotation with ID: ${quotationWithCategory._id}.`
    );
  }

  const deletedCategory = await CategoryModel.findByIdAndUpdate(
    id,
    { isDeleted: true },
    { new: true } // Return the updated document
  );

  if (!deletedCategory) {
    res.status(400);
    throw new Error("Failed to delete category");
  }
  res.status(200).json({
    success: true,
    message: "Category deleted successfully",
  });
});
