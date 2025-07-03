// import asyncHandler from "express-async-handler";
// import QuotationModel from "../models/quotation.model.js";
// import CustomerModel from "../models/customer.model.js";
// import CategoryModel from "../models/category.model.js";

// // @desc    Progressive Add to Quotation (one category at a time - form based)
// // @route   POST /api/quotation/save
// // @access  Public (or add auth later)
// export const createQuotation = asyncHandler(async (req, res) => {
//   const {
//     quotationId, // Optional (for updating existing quotation)
//     customerId,
//     referenceNo,
//     deliveryDate,
//     deliveryAddress,
//     contactPersonName,
//     contactPhone,
//     roomName,
//     category, // Whole category object (from form fields)
//   } = req.body;

//   // Validate customer
//   const customer = await CustomerModel.findById(customerId);
//   if (!customer) {
//     res.status(400);
//     throw new Error("Invalid customerId");
//   }

//   // Validate categoryId exists in master Category
//   const categoryMaster = await CategoryModel.findById(category.categoryId);
//   if (!categoryMaster) {
//     res.status(400);
//     throw new Error(`Invalid categoryId: ${category.categoryId}`);
//   }

//   // Ensure categoryType matches master name
//   if (category.categoryType !== categoryMaster.name) {
//     res.status(400);
//     throw new Error(
//       `CategoryType mismatch. Expected: ${categoryMaster.name}, Got: ${category.categoryType}`
//     );
//   }

//   let quotation;

//   if (quotationId) {
//     // Update existing quotation
//     quotation = await QuotationModel.findById(quotationId);
//     if (!quotation) {
//       res.status(404);
//       throw new Error("Quotation not found for given quotationId");
//     }

//     // Find if room already exists
//     let room = quotation.rooms.find((r) => r.roomName === roomName);

//     if (room) {
//       // Room exists → Check if this category already exists (by categoryId)
//       const categoryIndex = room.categories.findIndex(
//         (c) => c.categoryId.toString() === category.categoryId
//       );

//       if (categoryIndex !== -1) {
//         // Category exists → Update it
//         room.categories[categoryIndex] = category;
//       } else {
//         // Category doesn't exist → Push new
//         room.categories.push(category);
//       }
//     } else {
//       // Room doesn't exist → Create new room with this category
//       quotation.rooms.push({
//         roomName,
//         categories: [category],
//       });
//     }

//     await quotation.save();
//   } else {
//     // Create new quotation document
//     quotation = await QuotationModel.create({
//       customerId,
//       referenceNo,
//       deliveryDate,
//       deliveryAddress,
//       contactPersonName,
//       contactPhone,
//       rooms: [
//         {
//           roomName,
//           categories: [category],
//         },
//       ],
//     });
//   }

//   res.status(200).json({
//     success: true,
//     message: quotationId
//       ? "Quotation updated successfully"
//       : "Quotation created successfully",
//     quotationId: quotation._id,
//     quotation,
//   });
// });

import asyncHandler from "express-async-handler";
import QuotationModel from "../models/quotation.model.js";
import CategoryModel from "../models/category.model.js";
import { uploadToCloudinary } from "../utils/uploadToCloudinary.js";

/**
 * Create or Update Quotation Step by Step (Category-wise, Room-wise)
 * Handles Cloudinary uploads for inside fields (pharma, fabrics, etc)
 */
export const createOrUpdateQuotation = asyncHandler(async (req, res) => {
  console.log("req.body", req.body);
  const {
    quotation_id,
    customer_id,
    reference_no,
    delivery_date,
    delivery_address,
    contact_person_name,
    contact_phone,
    room_name,
    category_id,
  } = req.body;
console.log("req.body.rooms", req.body.rooms);
  let category_data = req.body.rooms && req.body.rooms[0] && req.body.rooms[0].category_data
    ? JSON.parse(req.body.rooms[0].category_data)
    : null;

  console.log("category_data", category_data);
  if (!customer_id || !room_name || !category_id || !category_data) {
    res.status(400);
    throw new Error(
      "Missing required fields (customer_id, room_name, category_id, category_data)"
    );
  }

  // ✅ Validate category exists
  const categoryMaster = await CategoryModel.findById(category_id);
  if (!categoryMaster) {
    res.status(400);
    throw new Error("Invalid category_id ");
  }

  // ✅ Handle Cloudinary Uploads for inside category fields
  // Example for Mattress Category: Pharma Photo and Fabric Photos
  // if (req.files) {
  //   console.log("req.files", req.files);
  //   // ✅ Pharma Photo
  //   if (req.files.pharma.photo) {
  //     const pharmaUpload = await uploadToCloudinary(
  //       req.files.pharma.photo.buffer,
  //       "quotation_pharma_photos"
  //     );
  //     category_data.pharma = {
  //       name: category_data.pharma?.name || "",
  //       photo: pharmaUpload.secure_url,
  //       photo_public_id: pharmaUpload.public_id,
  //     };
  //   }

  //   // ✅ Fabric Photos (Multiple)
  //   if (req.files.fabrics.photo && Array.isArray(category_data.fabrics)) {
  //     category_data.fabrics = await Promise.all(
  //       req.files.fabrics.photo.map(async (file, index) => {
  //         const upload = await uploadToCloudinary(
  //           file.buffer,
  //           "quotation_fabrics_photos"
  //         );

  //         return {
  //           ...(category_data.fabrics[index] || {}),
  //           photo: upload.secure_url,
  //           photo_public_id: upload.public_id,
  //         };
  //       })
  //     );
  //   }

  //   // ✅ Add similar blocks if other category fields have images (example: design_photo, etc)
  //   //catalogs photo
  //   if (req.files.catalogs.photo && Array.isArray(category_data.catalogs)) {
  //     category_data.catalogs = await Promise.all(
  //       req.files.catalogs.photo.map(async (file, index) => {
  //         const upload = await uploadToCloudinary(
  //           file.buffer,
  //           "quotation_catalogs_photos"
  //         );

  //         return {
  //           ...(category_data.catalogs[index] || {}),
  //           photo: upload.secure_url,
  //           photo_public_id: upload.public_id,
  //         };
  //       })
  //     );
  //   }

  //   //sofa photo
  //   if (req.files.sofa.photo) {
  //     const sofaUpload = await uploadToCloudinary(
  //       req.files.sofa.photo.buffer,
  //       "quotation_sofa_photos"
  //     );
  //     category_data.sofa = {
  //       name: category_data.sofa?.name || "",
  //       photo: sofaUpload.secure_url,
  //       photo_public_id: sofaUpload.public_id,
  //     };
  //   }

  //   //products photo
  //   if (req.files.products.photo && Array.isArray(category_data.products)) {
  //     category_data.products = await Promise.all(
  //       req.files.products.photo.map(async (file, index) => {
  //         const upload = await uploadToCloudinary(
  //           file.buffer,
  //           "quotation_products_photos"
  //         );

  //         return {
  //           ...(category_data.products[index] || {}),
  //           photo: upload.secure_url,
  //           photo_public_id: upload.public_id,
  //         };
  //       })
  //     );
  //   }

  //   //design photo
  //   if (req.files.design.photo) {
  //     const designUpload = await uploadToCloudinary(
  //       req.files.design.photo.buffer,
  //       "quotation_design_photos"
  //     );
  //     category_data.design = {
  //       name: category_data.design?.name || "",
  //       photo: designUpload.secure_url,
  //       photo_public_id: designUpload.public_id,
  //     };
  //   }
  // }

  let quotation;

  if (quotation_id) {
    quotation = await QuotationModel.findById(quotation_id);
    if (!quotation) {
      res.status(404);
      throw new Error("Quotation not found for update");
    }
  } else {
    // Create new Quotation
    quotation = new QuotationModel({
      customer_id,
      reference_no,
      delivery_date,
      delivery_address,
      contact_person_name,
      contact_phone,
      rooms: [],
    });
  }

  // ✅ Find or create Room
  let room = quotation.rooms.find((r) => r.room_name === room_name);
  if (!room) {
    room = {
      room_name,
      categories: [],
    };
    quotation.rooms.push(room);
  }

  // ✅ Check for Existing Category with same category_id + type + position (to decide Update or Insert)
  let existingCategory = room.categories.find(
    (cat) => cat.category_id.toString() === category_id.toString()
  );

  if (existingCategory) {
    // ✅ Update Existing Category Fields
    existingCategory.set({
      ...existingCategory.toObject(),
      ...category_data,
    });
  } else {
    // ✅ Push as New Category
    room.categories.push({
      category_id,

      ...category_data,
    });
  }

  await quotation.save();

  res.status(200).json({
    success: true,
    quotation_id: quotation._id,
    message: quotation_id ? "Quotation updated" : "Quotation created",
    quotation,
  });
});
