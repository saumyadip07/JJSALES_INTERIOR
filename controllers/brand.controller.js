//Packages
import asyncHandler from "express-async-handler";

//Models
import BrandModel from "../models/brand.model.js";



// ---------------------------------------------------------------------------


/**
 * @desc    Create a new brand
 * @route   POST /api/v1/brand/create
 * @access  Private
*/

export const createBrand = asyncHandler(async (req, res) => {
  const { name} = req.body;

  //create a new brand
  const newBrand = await BrandModel.create({
    name: name,

   
  });
  if (!newBrand) {
    res.status(400);
    throw new Error("Failed to create brand");
  }

  res.status(200).json({
    success: true,
    message: "Brand created successfully",
    data: newBrand,
  });
});