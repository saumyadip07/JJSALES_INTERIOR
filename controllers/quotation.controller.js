import asyncHandler from "express-async-handler";
import QuotationModel from "../models/quotation.model.js";
import CustomerModel from "../models/customer.model.js";
import CategoryModel from "../models/category.model.js";

// @desc    Progressive Add to Quotation (one category at a time - form based)
// @route   POST /api/quotation/save
// @access  Public (or add auth later)
export const createQuotation = asyncHandler(async (req, res) => {
  const {
    quotationId, // Optional (for updating existing quotation)
    customerId,
    referenceNo,
    deliveryDate,
    deliveryAddress,
    contactPersonName,
    contactPhone,
    roomName,
    category, // Whole category object (from form fields)
  } = req.body;

  // Validate customer
  const customer = await CustomerModel.findById(customerId);
  if (!customer) {
    res.status(400);
    throw new Error("Invalid customerId");
  }

  // Validate categoryId exists in master Category
  const categoryMaster = await CategoryModel.findById(category.categoryId);
  if (!categoryMaster) {
    res.status(400);
    throw new Error(`Invalid categoryId: ${category.categoryId}`);
  }

  // Ensure categoryType matches master name
  if (category.categoryType !== categoryMaster.name) {
    res.status(400);
    throw new Error(
      `CategoryType mismatch. Expected: ${categoryMaster.name}, Got: ${category.categoryType}`
    );
  }

  let quotation;

  if (quotationId) {
    // Update existing quotation
    quotation = await QuotationModel.findById(quotationId);
    if (!quotation) {
      res.status(404);
      throw new Error("Quotation not found for given quotationId");
    }

    // Find if room already exists
    let room = quotation.rooms.find((r) => r.roomName === roomName);
 
    if (room) {
      // Room exists → Check if this category already exists (by categoryId)
      const categoryIndex = room.categories.findIndex(
        (c) => c.categoryId.toString() === category.categoryId
      );

      if (categoryIndex !== -1) {
        // Category exists → Update it
        room.categories[categoryIndex] = category;
      } else {
        // Category doesn't exist → Push new
        room.categories.push(category);
      }
    } else {
      // Room doesn't exist → Create new room with this category
      quotation.rooms.push({
        roomName,
        categories: [category],
      });
    }

    await quotation.save();
  } else {
    // Create new quotation document
    quotation = await QuotationModel.create({
      customerId,
      referenceNo,
      deliveryDate,
      deliveryAddress,
      contactPersonName,
      contactPhone,
      rooms: [
        {
          roomName,
          categories: [category],
        },
      ],
    });
  }

  res.status(200).json({
    success: true,
    message: quotationId
      ? "Quotation updated successfully"
      : "Quotation created successfully",
    quotationId: quotation._id,
    quotation,
  });
});
