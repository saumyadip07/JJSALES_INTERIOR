//Packages
import asyncHandler from "express-async-handler";

//Models
import TypeModel from "../models/type.model.js";
import BrandModel from "../models/brand.model.js";
import mongoose from "mongoose";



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


/**
 * @desc    Get all types
 * @route   GET /api/v1/type/get-all
 * @access  Public
 */

export const getAllTypes = asyncHandler(async (req, res) => {

  const types = await TypeModel.aggregate([
    
    {
      $lookup: {
        from: "brands",
        localField: "brand",
        foreignField: "_id",
        as: "brand",
      },
    },
    {
      $unwind:{path: "$brand",preserveNullAndEmptyArrays: true},
      
    },
    {
      $project: {
        _id: 1,
        name: 1,
        brand: {
          _id: 1,
          name: 1,
        },
      },
    }
  ]);

  // console.log("types", types);

  if(!types || types.length === 0) {
    res.status(400);
    throw new Error("Failed to get types");
  }
  res.status(200).json({
    success: true,
    message: "Types fetched successfully",
    data: types,
  });
})


/**
 * @desc    Get type by BrandId
 * @route   GET /api/v1/type/get-by-brand/:brandId,
 * @access  Public
 */

export const getTypeByBrandId = asyncHandler(async (req, res) => {
  const { brandId } = req.params;
//  console.log("brandId", brandId)
  const types= await TypeModel.aggregate([
    {
      $match: {
        brand: new mongoose.Types.ObjectId(brandId),
      },
    },
    {
      $project: {
        _id: 1,
        name: 1,
      },
    }
  ])

  if(!types || types.length === 0) {
    res.status(400);
    throw new Error("Failed to get types");
  }
  res.status(200).json({
    success: true,
    message: "Types fetched successfully",
    data: types,
  });
})