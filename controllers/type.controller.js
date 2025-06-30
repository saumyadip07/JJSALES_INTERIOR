//Packages
import asyncHandler from "express-async-handler";

//Models
import TypeModel from "../models/type.model.js";
import BrandModel from "../models/brand.model.js";



// ---------------------------------------------------------------------------


/**
 * @desc    Create a new type
 * @route   POST /api/v1/type/create
 * @access  Private
*/

export const createType = asyncHandler(async (req, res) => {
  const { name, brand } = req.body;

  //create a new type
  const newType = await TypeModel.create({
    name: name,
    brand: brand,
  });
  if (!newType) {
    res.status(400);
    throw new Error("Failed to create type");
  }
  res.status(200).json({
    success: true,
    message: "Type created successfully",
    data: newType,
  });
})