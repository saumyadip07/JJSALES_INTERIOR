//Packages
import asyncHandler from "express-async-handler";

//Models
import TypeModel from "../models/type.model.js";
import BrandModel from "../models/brand.model.js";
import QuotationModel from "../models/quotation.model.js";
import mongoose from "mongoose";



// ---------------------------------------------------------------------------


/**
 * @desc    Create a new type
 * @route   POST /api/v1/type/create
 * @access  Private
*/

export const createType = asyncHandler(async (req, res) => {
  const { name, brand } = req.body;

  if(name && !brand) {
     const existedType = await TypeModel.findOne({
       name: name,
       isDeleted: false,
     });

     if (existedType && !existedType.brand) {
       res.status(400);
       throw new Error("Type name already exists");
     }
  }else if(name && brand){
    const existedType = await TypeModel.findOne({
      name: name,
      brand: brand,
      isDeleted: false,
    });
    if (existedType) {
      res.status(400);
      throw new Error("Type with similar brand already exists");
    }
  }
 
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


/**
 * @desc    update a type
 * @route   PUT /api/v1/type/update/:id
 * @access  Private
 */

export const updateType = asyncHandler(async (req, res) => {
  

  const { id } = req.params;
  const { name } = req.body;

  const type = await TypeModel.findOne({_id:id, isDeleted: false });
  if(!type) {
    res.status(400);
    throw new Error("Type not found");
  }
  
  const updatedType=await TypeModel.findByIdAndUpdate(id,{name},{new:true})
  if(!updatedType) {
    res.status(400);
    throw new Error("Failed to update type");
  }
  res.status(200).json({
    success: true,
    message: "Type updated successfully",
    data: updatedType,
  });
})

/**
 * @desc    delete a type
 * @route   DELETE /api/v1/type/delete/:id
 * @access  Private
 */

export const deleteType = asyncHandler(async (req, res) => {
  const { id } = req.params;
  
  const type = await TypeModel.findOne({_id:id,  isDeleted: false });
  if(!type) {
    res.status(400);
    throw new Error("Type not found");
  }

  // is the type present in any quotation
  const quotationWithType = await QuotationModel.findOne({
    $or: [
      {
        "rooms.category_data.type": new mongoose.Types.ObjectId(id),
      },
      {
        "rooms.category_data.model": new mongoose.Types.ObjectId(id),
      },
    ],

    isDeleted: false, // check for active quotations only
  });
  if(quotationWithType) {
    res.status(400); 
    throw new Error(
      `Cannot delete type. It is currently in use in quotation with ID: ${quotationWithType._id}.`
    );
  }

  const deletedType = await TypeModel.findByIdAndUpdate(
    id,
    { isDeleted: true },
    { new: true }
  )
  if(!deletedType) {
    res.status(400);
    throw new Error("Failed to delete type");
  }
  res.status(200).json({
    success: true,
    message: "Type deleted successfully",
    // data: deletedType,
  });
})