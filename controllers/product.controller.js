//packages
import asyncHandler from "express-async-handler";

//models
import ProductModel from "../models/product.model.js";

/**
 * @desc    save a new product
 * @route   POST /api/v1/product/save
 * @access  Private
 */

export const saveProduct = asyncHandler(async (req, res) => {
  const { type = "", code = "", name = "", color = "" ,rate=0} = req.body;

  const product = await ProductModel.create({
    type,
    code,
    name,
    color,
    rate
  });
  if (!product) {
    res.status(400);
    throw new Error("Failed to save product");
  }
  res.status(200).json({
    success: true,
    message: "Product saved successfully",
    data: product,
  });
});

/**
 * @desc get all products
 * @route GET /api/v1/product/get-all
 * @access Private
 */

export const getAllProducts = asyncHandler(async (req, res) => {
  const { name, type ,category} = req.query;

  const query = { isDeleted: false };

  if (name) {
    query.$or = [
      { code: { $regex: name, $options: "i" } },
      { name: { $regex: `^${name}`, $options: "i" } },
    ];
  }

  if (type) {
    query.type = { $regex: type, $options: "i" };
  }

  if(category){
    query.category = { $regex: category, $options: "i" };
  }

  const products = await ProductModel.find(query)
    .select("-isDeleted -createdAt -updatedAt")
    .limit(5);
  
  if (!products) {
    products = [];
  }
  res.status(200).json({
    success: true,
    message: "Products fetched successfully",
    data: products,
  });
});
