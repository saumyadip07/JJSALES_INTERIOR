//----------------------------------------------------------------------------------------------
// Full working code

//packages
import asyncHandler from "express-async-handler";
import mongoose from "mongoose";
import dayjs from "dayjs";
import utc from "dayjs/plugin/utc.js";
import timezone from "dayjs/plugin/timezone.js";
dayjs.extend(utc);
dayjs.extend(timezone);

//models
import QuotationModel from "../models/quotation.model.js";
import CategoryModel from "../models/category.model.js";
import CustomerModel from "../models/customer.model.js";
import filesModel from "../models/file.model.js";
import ProductModel from "../models/product.model.js";
import InvoiceModel from "../models/invoice.model.js";

//utils
import {
  uploadToCloudinary,
  deleteFromCloudinary,
} from "../utils/uploadToCloudinary.js";
import { quotationAndInvoiceFormatData } from "../utils/formattedOverview.js";

//helper
import { generateQuotationId } from "../helper/randomNumberGenerator.js";




/*
@desc delete each object of category_data or delete the room
@route delete /quotation/delete/:quotationid
@access Private
*/

// Helper function to collect public_ids from a category_data object
const collectPublicIdsFromCategory = (category) => {
  const ids = [];
  if (category.pharma && category.pharma.photo_public_id) {
    ids.push(category.pharma.photo_public_id);
  }
  if (category.sofa && category.sofa.photo_public_id) {
    ids.push(category.sofa.photo_public_id);
  }

  if (category.design && category.design.photo_public_id) {
    ids.push(category.design.photo_public_id);
  }

  if (category.fabrics && category.fabrics.length > 0) {
    category.fabrics.forEach((fabric) => {
      if (fabric.photo_public_id) {
        ids.push(fabric.photo_public_id);
      }
    });
  }

  if (category.catalogs && category.catalogs.length > 0) {
    category.catalogs.forEach((catalog) => {
      if (catalog.photo_public_id) {
        ids.push(catalog.photo_public_id);
      }
    });
  }

  if (category.products && category.products.length > 0) {
    category.products.forEach((product) => {
      if (product.photo_public_id) {
        ids.push(product.photo_public_id);
      }
    });
  }
  return ids;
};

export const deleteCategoryObjectOrRoom = asyncHandler(async (req, res) => {
  const { quotation_id, room_id } = req.params;
  // Query parameters for deletion targets
  const { category_id, category_data_item_id } = req.query;

  // 1. Validate mandatory room_id for any deletion operation
  if (!room_id) {
    res.status(400);
    throw new Error("Room ID is required to perform a deletion operation.");
  }

  // 2. Find the quotation
  const quotation = await QuotationModel.findOne({
    _id: quotation_id,
    isDeleted: false,
  });

  if (!quotation) {
    res.status(404);
    throw new Error("Quotation not found.");
  }

  if (quotation.isInvoiced === true) {
    res.status(400);
    throw new Error("Quotation is already invoiced so cannot delete any data.");
  }

  if (quotation.isOpen === false) {
    res.status(400);
    throw new Error("Quotation is already closed so cannot delete any data.");
  }

  // 3. Find the room
  const roomIndex = quotation.rooms.findIndex(
    (r) => r._id.toString() === room_id
  );
  if (roomIndex === -1) {
    res.status(404);
    throw new Error(`Room with ID '${room_id}' not found in this quotation.`);
  }

  let room = quotation.rooms[roomIndex];
  let publicIdsToDelete = []; // Array to collect all public_ids for Cloudinary deletion
  let message = "";
  let roomName = room.room_name; // Store room name before potential modification/deletion

  // --- Deletion Logic based on the specified priority ---

  // Priority 1: Delete an entire room (if only room_id is provided, or if it's the highest priority)
  // This condition checks if neither category_type_id nor category_data_objectId are present.
  if (!category_id && !category_data_item_id) {
    const roomToDelete = quotation.rooms[roomIndex]; // Get the room object before splicing

    // Collect all public_ids from all category_data objects within this room
    roomToDelete.category_data.forEach((category) => {
      publicIdsToDelete.push(...collectPublicIdsFromCategory(category));
    });

    quotation.rooms.splice(roomIndex, 1); // Remove the room from the quotation
    message = `Room '${roomName}' (ID: ${room_id}) and all its category data successfully deleted from quotation.`;
  }
  // Priority 2: Delete all category_data objects matching a specific category_type_id
  // This executes if room_id is given, and category_id is given, but category_data_item_Id is NOT (due to priority).
  else if (category_id) {
    let removedCount = 0;
    const remainingCategories = [];

    room.category_data.forEach((category) => {
      if (
        category.category_id &&
        category.category_id.toString() === category_id
      ) {
        publicIdsToDelete.push(...collectPublicIdsFromCategory(category));
        removedCount++;
      } else {
        remainingCategories.push(category); // Keep categories that don't match the ID
      }
    });

    if (removedCount === 0) {
      res.status(404);
      throw new Error(
        `No category data objects found with category_id '${category_id}' in room '${roomName}'.`
      );
    }

    room.category_data = remainingCategories; // Update the room's category_data array
    message = `All ${removedCount} category data objects with category_id '${category_id}' successfully deleted from room '${roomName}'.`;
  }
  // Priority 3: Delete a specific category_data object by its _id (category_data_item_id)
  // This executes if room_id is given, and category_data_item_id is given.
  // It also implies that if category_id was also given, it's ignored due to the higher priority of category__id deletion.
  else if (category_data_item_id) {
    const categoryIndex = room.category_data.findIndex(
      (c) => c._id.toString() === category_data_item_id
    );
    if (categoryIndex === -1) {
      res.status(404);
      throw new Error(
        `Category data object with ID '${category_data_item_id}' not found in room '${roomName}'.`
      );
    }

    const categoryToDelete = room.category_data[categoryIndex];
    publicIdsToDelete.push(...collectPublicIdsFromCategory(categoryToDelete)); // Collect all public_ids
    room.category_data.splice(categoryIndex, 1); // Remove the specific category data object
    message = `Category '${categoryToDelete.category_type}' (ID: ${category_data_item_id}) and associated data successfully deleted from room '${roomName}'.`;
  } else {
    // This 'else' block should ideally not be reached if validation is robust
    // but acts as a catch-all for unexpected parameter combinations.
    res.status(400);
    throw new Error("Invalid combination of deletion parameters provided.");
  }

  // 4. Save the updated quotation to the database
  await quotation.save();

  // 5. Delete photos from Cloudinary AND Database after successful quotation update
  for (const publicId of publicIdsToDelete) {
    let cloudinaryDeletionSuccessful = false;
    try {
      await deleteFromCloudinary(publicId);
      cloudinaryDeletionSuccessful = true;
      // console.log(
      //   `Cloudinary: Successfully deleted asset with publicId: ${publicId}`
      // );
    } catch (cloudinaryError) {
      console.error(
        `Cloudinary Error: Failed to delete asset ${publicId}:`,
        cloudinaryError.message
      );
      // Decide your strategy here:
      // 1. If Cloudinary fails, should DB record remain? (Current: still try to delete DB record)
      // 2. Or, should DB record only be deleted if Cloudinary was successful? (Modify below)
    }

    // Attempt to delete the photo document from the database
    try {
      // Assuming your FileModel (or PhotoModel) stores photo_public_id
      if (cloudinaryDeletionSuccessful === true) {
        const deletedPhotoDoc = await filesModel.findOneAndDelete({
          photo_public_id: publicId,
        });
        if (deletedPhotoDoc) {
          // console.log(
          //   `Database: Successfully deleted photo document for publicId: ${publicId}`
          // );
        } else {
          console.warn(
            `Database: Photo document not found for publicId: ${publicId} (might have been already deleted or never existed).`
          );
        }
      }
    } catch (dbError) {
      console.error(
        `Database Error: Failed to delete photo document for publicId ${publicId}:`,
        dbError.message
      );
      // Log the error.
    }
  }

  res.status(200).json({
    success: true,
    message: message,
  });
});

/*
@desc    delete quotation
@route   DELETE /quotation/delete/
@access  Private
*/
export const deleteQuotation = asyncHandler(async (req, res) => {
  const { quotation_id } = req.query;

  const quotation = await QuotationModel.findOne({
    _id: quotation_id,
    isDeleted: false,
  });

  if (!quotation) {
    res.status(404);
    throw new Error("Quotation not found");
  }

  if (quotation.isInvoiced === true) {
    res.status(400);
    throw new Error("Cannot delete an invoiced quotation");
  }
  if (quotation.isOpen === false) {
    res.status(400);
    throw new Error("Cannot delete a closed quotation");
  }

  quotation.isDeleted = true;
  await quotation.save();

  res.status(200).json({
    success: true,
    message: "Quotation deleted successfully",
  });
});

/*
@desc    get all quotations
@route   GET /quotation/get-all
@access  Private
*/

// export const getAllQuotations = asyncHandler(async (req, res) => {
//   const {
//     name,
//     page,
//     limit,
//     startDate,
//     endDate,
//     minAmount,
//     maxAmount,
//     isOpen,
//   } = req.query;
//   const query = { isDeleted: false };

//   // ✅ Only add isOpen if provided
//   if (isOpen) {
//     query.isOpen = isOpen === "true"; // convert string → boolean
//   }

//   if (name) {
//     query.$or = [
//       { full_name: { $regex: name, $options: "i" } },
//       { quotationId: name },
//     ];
//   }
//   const timeZone = "Asia/Kolkata";
//   if (startDate && endDate) {
//     query.createdAt = {
//       $gte: dayjs.tz(startDate, timeZone).startOf("day").utc().toDate(),
//       $lte: dayjs.tz(endDate, timeZone).endOf("day").utc().toDate(),
//     };
//   }

//   console.log("query", query);
//   const pageNum = parseInt(page) || 1;
//   const pageLimit = parseInt(limit) || 10;
//   const skip = (pageNum - 1) * pageLimit;
//   const total = await QuotationModel.countDocuments({ isDeleted: false });
//   const count = await QuotationModel.countDocuments(query);

//   const allCategories = [
//     "Mattress",
//     "Roman Blinds",
//     "Other Blinds",
//     "Curtains",
//     "Flooring",
//     "Sofa",
//     "Wallpaper",
//     "Panels",
//     "Head Boards",
//     "Chair",
//   ];

//   const quotations = await QuotationModel.aggregate([
//     { $match: query },

//     { $unwind: { path: "$rooms", preserveNullAndEmptyArrays: true } },
//     {
//       $unwind: {
//         path: "$rooms.category_data",
//         preserveNullAndEmptyArrays: true,
//       },
//     },

//     // Group by quotationId + category
//     {
//       $group: {
//         _id: {
//           quotationId: "$quotationId",
//           full_name: "$full_name",
//           createdAt: "$createdAt",
//           delivery_date: "$delivery_date",
//           category: {
//             $ifNull: ["$rooms.category_data.category_type", null],
//           },
//         },
//         count: {
//           $sum: {
//             $cond: [
//               { $ifNull: ["$rooms.category_data.category_type", false] },
//               1,
//               0,
//             ],
//           },
//         },
//       },
//     },

//     // Group back to quotation level
//     {
//       $group: {
//         _id: {
//           quotationId: "$_id.quotationId",
//           full_name: "$_id.full_name",
//           createdAt: "$_id.createdAt",
//           delivery_date: "$_id.delivery_date",
//         },
//         categories: {
//           $push: {
//             k: { $ifNull: ["$_id.category", "Unknown"] },
//             v: "$count",
//           },
//         },
//       },
//     },
//     {
//       $addFields: {
//         total_amount: 0,
//         lastNumber: {
//           $toInt: {
//             $arrayElemAt: [{ $split: ["$_id.quotationId", "-"] }, -1],
//           },
//         },
//       },
//     },
//     // Ensure only valid k/v pairs are sent to $arrayToObject
//     {
//       $project: {
//         _id: 0,
//         quotationId: "$_id.quotationId",
//         full_name: "$_id.full_name",
//         date: "$_id.createdAt",
//         createdAt: {
//           $dateToString: { format: "%Y-%m-%d", date: "$_id.createdAt" },
//         },
//         delivery_date: {
//           $dateToString: { format: "%Y-%m-%d", date: "$_id.delivery_date" },
//         },
//         items: {
//           $mergeObjects: [
//             // Default 0 for all categories
//             allCategories.reduce((acc, cat) => ({ ...acc, [cat]: 0 }), {}),
//             // Convert categories array to object, but only valid ones
//             {
//               $arrayToObject: {
//                 $filter: {
//                   input: "$categories",
//                   as: "cat",
//                   cond: {
//                     $and: [
//                       { $ne: ["$$cat.k", null] },
//                       { $ne: ["$$cat.k", "Unknown"] },
//                     ],
//                   },
//                 },
//               },
//             },
//           ],
//         },
//         total_amount: 1,
//       },
//     },
//     { $sort: { date: -1 } },

//     { $skip: skip },
//     { $limit: pageLimit },
//   ]);

//   // console.log("quotations", quotations);
//   res.status(200).json({
//     success: true,
//     message: "Quotations fetched successfully",
//     data: quotations,

//     total,
//     count,
//     page: pageNum,
//     limit: pageLimit,
//     totalPages: Math.ceil(count / pageLimit),
//   });
// });

export const getAllQuotations = asyncHandler(async (req, res) => {
  const { name, page, limit, startDate, endDate, isOpen } = req.query;

  // 1. Build the initial filter ONLY for fields on the Quotation model
  const initialMatchQuery = { isDeleted: false };

  if (isOpen) {
    initialMatchQuery.isOpen = isOpen === "true";
  }

  const timeZone = "Asia/Kolkata";
  if (startDate && endDate) {
    initialMatchQuery.createdAt = {
      $gte: dayjs.tz(startDate, timeZone).startOf("day").utc().toDate(),
      $lte: dayjs.tz(endDate, timeZone).endOf("day").utc().toDate(),
    };
  }

  const pageNum = parseInt(page) || 1;
  const pageLimit = parseInt(limit) || 10;
  const skip = (pageNum - 1) * pageLimit;

  const allCategories = [
    "Mattress",
    "Roman Blinds",
    "Other Blinds",
    "Curtains",
    "Flooring",
    "Sofa",
    "Wallpaper",
    "Panels",
    "Head Boards",
    "Chair",
  ];

  // 2. This is the main data processing pipeline.
  // We will reuse this for both getting data and counting.
  const pipeline = [
    // Start with basic filters on the quotations collection
    { $match: initialMatchQuery },

    // Join with the customers collection to get customer details
    {
      $lookup: {
        from: "customers", // The name of the customers collection
        localField: "customer_id",
        foreignField: "_id",
        as: "customer",
      },
    },

    // Deconstruct the customer array created by $lookup
    { $unwind: { path: "$customer", preserveNullAndEmptyArrays: true } },

    // 3. CRITICAL: Apply the name search AFTER the lookup.
    // This allows searching on both quotationId and the joined customer.full_name
    ...(name
      ? [
          {
            $match: {
              $or: [
                { quotationId: { $regex: name, $options: "i" } },
                { "customer.full_name": { $regex: name, $options: "i" } },
              ],
            },
          },
        ]
      : []),

    // The rest of your data shaping pipeline remains the same
    { $unwind: { path: "$rooms", preserveNullAndEmptyArrays: true } },
    {
      $unwind: {
        path: "$rooms.category_data",
        preserveNullAndEmptyArrays: true,
      },
    },
    {
      $group: {
        _id: {
          quotationDocId: "$_id",
          quotationId: "$quotationId",
          customer_name: "$customer.full_name",
          customer_phone: "$customer.phone",
          createdAt: "$createdAt",
          delivery_date: "$delivery_date",
          category: { $ifNull: ["$rooms.category_data.category_type", null] },
        },
        count: {
          $sum: {
            $cond: [
              { $ifNull: ["$rooms.category_data.category_type", false] },
              1,
              0,
            ],
          },
        },
        categoryAmount: { $sum: "$rooms.category_data.total_amount" }, // 👈 add this
      },
    },
    {
      $group: {
        _id: {
          quotationDocId: "$_id.quotationDocId",
          quotationId: "$_id.quotationId",
          customer_name: "$_id.customer_name",
          customer_phone: "$_id.customer_phone",
          createdAt: "$_id.createdAt",
          delivery_date: "$_id.delivery_date",
        },
        categories: {
          $push: { k: { $ifNull: ["$_id.category", "Unknown"] }, v: "$count" },
        },
        total_amount: { $sum: "$categoryAmount" }, // 👈 sum all category amounts
      },
    },

    {
      $project: {
        _id: "$_id.quotationDocId", // expose MongoDB _id
        quotationId: "$_id.quotationId",
        full_name: "$_id.customer_name",
        phone: "$_id.customer_phone",
        date: "$_id.createdAt",
        createdAt: {
          $dateToString: { format: "%Y-%m-%d", date: "$_id.createdAt" },
        },
        delivery_date: {
          $dateToString: { format: "%Y-%m-%d", date: "$_id.delivery_date" },
        },
        items: {
          $mergeObjects: [
            allCategories.reduce((acc, cat) => ({ ...acc, [cat]: 0 }), {}),
            {
              $arrayToObject: {
                $filter: {
                  input: "$categories",
                  as: "cat",
                  cond: {
                    $and: [
                      { $ne: ["$$cat.k", null] },
                      { $ne: ["$$cat.k", "Unknown"] },
                    ],
                  },
                },
              },
            },
          ],
        },
        total_amount: 1,
      },
    },
    { $sort: { date: -1 } },
  ];

  // 4. Use $facet to run two pipelines at once: one for counting and one for getting the page data.
  // This is extremely efficient.
  const results = await QuotationModel.aggregate([
    {
      $facet: {
        // Pipeline to get the actual data for the current page
        paginatedResults: [...pipeline, { $skip: skip }, { $limit: pageLimit }],
        // Pipeline to get the total count of documents that match the filters
        totalCount: [...pipeline, { $count: "count" }],
      },
    },
  ]);

  const quotations = results[0].paginatedResults;
  const count = results[0].totalCount[0]?.count || 0;

  // Get the absolute total of all non-deleted quotations
  const total = await QuotationModel.countDocuments({ isDeleted: false });

  res.status(200).json({
    success: true,
    message: "Quotations fetched successfully",
    data: quotations,
    total, // Total quotations in the entire DB
    count, // Total quotations matching the current filter
    page: pageNum,
    limit: pageLimit,
    totalPages: Math.ceil(count / pageLimit),
  });
});
/*
@desc    get room id and category id of a quotation (BY quotation id)
@route   GET /quotation/single/:quotation_id
@access  Private
*/

export const getSingleQuotation = asyncHandler(async (req, res) => {
  const { quotation_id } = req.params;

  const quotation = await QuotationModel.findOne({
    _id: quotation_id,
    isDeleted: false,
  });

  if (!quotation) {
    res.status(404);
    throw new Error("Quotation not found");
  }

  //populate customer details
  // await quotation.populate(
  //   "customer_id",
  //   "full_name phone email address family_members"
  // );

  const data = await QuotationModel.aggregate([
    {
      $match: {
        _id: new mongoose.Types.ObjectId(quotation_id),
        isDeleted: false,
      },
    },
    {
      $lookup: {
        from: "customers",
        localField: "customer_id",
        foreignField: "_id",
        as: "customer",
      },
    },
    { $unwind: { path: "$customer", preserveNullAndEmptyArrays: true } },

    // // lookup family members
    // {
    //   $lookup: {
    //     from: "customers",
    //     localField: "customer.family_members.family_member_name",
    //     foreignField: "_id",
    //     as: "family_members_details",
    //   },
    // },

    // {
    //   $lookup: {
    //     from: "customers",
    //     localField: "reference_name",
    //     foreignField: "_id",
    //     as: "reference",
    //   },
    // },
    // { $unwind: { path: "$reference", preserveNullAndEmptyArrays: true } },
    // {
    //   $lookup: {
    //     from: "customers",
    //     localField: "contact_person_name",
    //     foreignField: "_id",
    //     as: "contact_person",
    //   },
    // },
    // { $unwind: { path: "$contact_person", preserveNullAndEmptyArrays: true } },

    // {
    //   $addFields: {
    //     customer_details: {
    //       _id: "$customer._id",
    //       full_name: "$customer.full_name",
    //       phone: "$customer.phone",
    //       email: "$customer.email",
    //       address: "$customer.address",
    //       family_members: {
    //         $map: {
    //           input: "$customer.family_members",
    //           as: "fm",
    //           in: {
    //             _id: "$$fm._id",
    //             family_member_name: {
    //               $let: {
    //                 vars: {
    //                   match: {
    //                     $arrayElemAt: [
    //                       {
    //                         $filter: {
    //                           input: "$family_members_details",
    //                           as: "fmd",
    //                           cond: {
    //                             $eq: ["$$fmd._id", "$$fm.family_member_name"],
    //                           },
    //                         },
    //                       },
    //                       0,
    //                     ],
    //                   },
    //                 },
    //                 in: "$$match.full_name",
    //               },
    //             },
    //             family_member_phone: {
    //               $let: {
    //                 vars: {
    //                   match: {
    //                     $arrayElemAt: [
    //                       {
    //                         $filter: {
    //                           input: "$family_members_details",
    //                           as: "fmd",
    //                           cond: {
    //                             $eq: ["$$fmd._id", "$$fm.family_member_name"],
    //                           },
    //                         },
    //                       },
    //                       0,
    //                     ],
    //                   },
    //                 },
    //                 in: "$$match.phone",
    //               },
    //             },
    //           },
    //         },
    //       },
    //     },
    //     reference_name: "$reference.full_name",
    //     reference_phone: "$reference.phone",
    //     contact_person_name: "$contact_person.full_name",
    //     contact_phone: "$contact_person.phone",
    //   },
    // },

    {
      $addFields: {
        customer_details: {
          _id: "$customer._id",
          full_name: "$customer.full_name",
          phone: "$customer.phone",
          email: "$customer.email",
          address: "$customer.address",
          family_members: {
            $map: {
              input: "$customer.family_members",
              as: "fm",
              in: {
                _id: "$$fm._id",
                family_member_name: "$$fm.family_member_name",
                family_member_phone: "$$fm.family_member_phone",
              },
            },
          },
        },
      },
    },

    {
      $project: {
        customer_details: 1,
        rooms: 1,
        reference_name: 1,
        reference_phone: 1,
        contact_person_name: 1,
        contact_phone: 1,
        createdAt: 1,
        updatedAt: 1,
        delivery_date: 1,
        delivery_address: 1,
        delivery_address_option: 1,
        timeZone: 1,
        quotationId: 1,
        isOpen: 1,
        isInvoiced: 1,
        final_total_amount: 1,
        isDeleted: 1,
      },
    },
  ]);

  if (!data || data.length === 0) {
    res.status(404);
    throw new Error("Quotation data not found");
  }

  // const roomCategoryData = quotation.rooms.map((room) => ({

  //   room_id: room._id,
  //   room_name: room.room_name,
  //   category: room.category_data.map((categoryData) => {
  //     return {

  //       ...categoryData.toObject()
  //    }
  //   }),
  // }));

  // let quotation_details = {
  //   customer_id: quotation.customer_id,
  //   delivery_date: quotation.delivery_date,
  //   createdAt: quotation.createdAt,
  //   quotationId: quotation.quotationId,
  //   isOpen: quotation.isOpen,
  //   isInvoiced: quotation.isInvoiced,
  //   final_total_amount: quotation.final_total_amount,
  //   contact_person_name: quotation.contact_person_name,
  //   contact_phone: quotation.contact_phone,
  //   delivery_address: quotation.delivery_address,
  //   reference_name: quotation.reference_name,
  //   reference_phone: quotation.reference_phone,
  //   timeZone: quotation.timeZone,

  // };

  res.status(200).json({
    success: true,
    message: "Quotation fetched successfully",
    // data: roomCategoryData,
    data: data[0],
  });
});

/*
@desc    get category data of a quotation (BY quotation id)
@route   GET /quotation/:quotation_id/:room_id
@access  Private
*/

export const getCategoryData = asyncHandler(async (req, res) => {
  const { quotation_id, room_id } = req.params;
  const { category_id, category_data_item_id } = req.query;

  const quotation = await QuotationModel.findOne({
    _id: quotation_id,
    isDeleted: false,
  }).lean();

  if (!quotation) {
    res.status(404);
    throw new Error("Quotation not found");
  }

  // Your baseline: Everything is scoped to the room_id
  const room = quotation.rooms.find((room) => room._id.toString() === room_id);

  if (!room) {
    res.status(404);
    throw new Error("Room not found");
  }

  let rawData = [];

  // This block handles your specified priority perfectly.
  if (category_data_item_id) {
    // PRIORITY 1: Find the single, specific item.
    const foundItem = room.category_data.find(
      (item) => item._id.toString() === category_data_item_id
    );
    if (foundItem) {
      rawData = [foundItem];
    }
  } else if (category_id) {
    // PRIORITY 2: If no item_id, find all items in the category.
    rawData = room.category_data.filter(
      (item) => item.category_id.toString() === category_id
    );
  } else {
    // DEFAULT: If no IDs, get all items in the room.
    rawData = room.category_data;
  }

  // This part remains the same, cleaning the final output
  const categoryDataList = rawData.map(
    ({ category_id, category_type, ...rest }) => {
      return rest;
    }
  );

  res.status(200).json({
    success: true,
    message: "Category data fetched successfully",
    data: [{ room_id: room_id, room_name: room.room_name, categoryDataList }],
  });
});


//@desc    create new quotation with default room
//@route   POST /quotation/create
//@access  Private

// quotation create
// export const createQuotation = asyncHandler(async (req, res) => {
//   const {
//     customer_id,
//     reference_name,
//     reference_phone,
//     delivery_address,
//     delivery_address_option,
//     delivery_date,
//     contact_person_name,
//     contact_phone,
//     timeZone,
//   } = req.body;

//   const customer = await CustomerModel.findById(customer_id).select(
//     "+full_name"
//   );

//   //if reference person is not register as a customer add it as a customer
//   let reference_id = null;
//   let updated_reference_phone = null;
//   if (reference_name && reference_phone) {
//     const existedCustomer = await CustomerModel.findOne({
//       phone: reference_phone.trim(),
//       isDeleted: false,
//     });
//     console.log("existedCustomer", existedCustomer);
//     if (!existedCustomer) {
//       const newCustomer = await CustomerModel.create({
//         full_name: reference_name?.trim(),
//         phone: reference_phone?.trim(),
//       });
//       reference_id = newCustomer._id;
//       updated_reference_phone = newCustomer.phone;
//       if (!newCustomer) {
//         res.status(400);
//         throw new Error("Failed to add reference person as a customer");
//       }
//     } else {
//       reference_id = existedCustomer._id;
//       updated_reference_phone = existedCustomer.phone;
//     }
//   }
//   // if contact person is not register as a customer add it as a customer

//   let contact_person_id = null;
//   let updated_contact_phone = null;
//   if (contact_person_name && contact_phone) {
//     const existedCustomer = await CustomerModel.findOne({
//       phone: contact_phone.trim(),
//       isDeleted: false,
//     });
//     if (!existedCustomer) {
//       const newCustomer = await CustomerModel.create({
//         full_name: contact_person_name?.trim(),
//         phone: contact_phone?.trim(),
//       });
//       contact_person_id = newCustomer._id;
//       updated_contact_phone = newCustomer.phone;

//       if (!newCustomer) {
//         res.status(400);
//         throw new Error("Failed to add contact person as a customer");
//       }
//     } else {
//       contact_person_id = existedCustomer._id;
//       updated_contact_phone = existedCustomer.phone;
//     }
//   }

//   const quotationId = await generateQuotationId();
//   // 1. Create the base quotation document
//   let newQuotation = await QuotationModel.create({
//     customer_id,
//     full_name: customer?.full_name,
//     reference_name: reference_id,
//     // reference_phone: updated_reference_phone,
//     delivery_address,
//     delivery_address_option,
//     delivery_date,
//     contact_person_name: contact_person_id,
//     // contact_phone: updated_contact_phone,
//     timeZone,
//     quotationId,
//   });

//   if (!newQuotation) {
//     res.status(400);
//     throw new Error("Failed to create quotation");
//   }

//   // 2. Generate a new ObjectId for the default room
//   const defaultRoomId = new mongoose.Types.ObjectId();

//   // Pushing the object directly will cause Mongoose to instantiate a subdocument with an _id
//   newQuotation.rooms.push({
//     room_name: "Room 1",
//     category_data: [],
//     // Mongoose will assign an _id here automatically when pushed.
//     // We'll then retrieve it for the response.
//   });

//   const createdDefaultRoom = newQuotation.rooms[newQuotation.rooms.length - 1];

//   // 4. Save the quotation to persist the default room
//   // Note: If you don't save here, the room won't be in the database.

//   const responseData = await newQuotation.save();

//   newQuotation = responseData.populate(
//     "customer_id",
//     "reference_name reference_phone contact_person_name contact_phone"
//   );

//   // 5. Send response
//   res.status(200).json({
//     success: true,
//     message: "Quotation created successfully with a default room.",
//     quotation_id: newQuotation._id, // The ID of the main quotation
//     default_room_id: createdDefaultRoom._id, // The ID of the newly created default room
//     data: newQuotation, // Send the full quotation object which now includes the room
//   });
// });

export const createQuotation = asyncHandler(async (req, res) => {
  const {
    customer_id,
    reference_name,
    reference_phone,
    delivery_address,
    delivery_address_option,
    delivery_date,
    contact_person_name,
    contact_phone,
    timeZone,
  } = req.body;

  const customer = await CustomerModel.findOne({
    _id: customer_id,
    isDeleted: false,
  }).select("+full_name");

  // if reference person is not registered, create them
  // let reference_id = null;
  // let updated_reference_phone = null;
  // let updated_reference_name = null;
  // if (reference_name && reference_phone) {
  //   const existedCustomer = await CustomerModel.findOne({
  //     phone: reference_phone.trim(),
  //     isDeleted: false,
  //   });

  //   if (
  //     existedCustomer &&
  //     existedCustomer.full_name.trim().toLowerCase() !==
  //       reference_name.trim().toLowerCase()
  //   ) {
  //     res.status(400);
  //     throw new Error(
  //       "Reference name does not match the existing customer's name"
  //     );
  //   }

  //   if (!existedCustomer) {
  //     const newCustomer = await CustomerModel.create({
  //       full_name: reference_name?.trim(),
  //       phone: reference_phone?.trim(),
  //     });
  //     reference_id = newCustomer._id;
  //     updated_reference_phone = newCustomer.phone;
  //     updated_reference_name = newCustomer.full_name;
  //   } else {
  //     reference_id = existedCustomer._id;
  //     updated_reference_phone = existedCustomer.phone;
  //     updated_reference_name = existedCustomer.full_name;
  //   }
  // }

  // if contact person is not registered, create them
  // let contact_person_id = null;
  // let updated_contact_phone = null;
  // let updated_contact_name = null;
  // if (contact_person_name && contact_phone) {
  //   const existedCustomer = await CustomerModel.findOne({
  //     phone: contact_phone.trim(),
  //     isDeleted: false,
  //   });

  //   if (
  //     existedCustomer &&
  //     existedCustomer.full_name.trim().toLowerCase() !==
  //       contact_person_name.trim().toLowerCase()
  //   ) {
  //     res.status(400);
  //     throw new Error(
  //       "Contact name does not match the existing customer's name"
  //     );
  //   }

  //   if (!existedCustomer) {
  //     const newCustomer = await CustomerModel.create({
  //       full_name: contact_person_name?.trim(),
  //       phone: contact_phone?.trim(),
  //     });
  //     contact_person_id = newCustomer._id;
  //     updated_contact_phone = newCustomer.phone;
  //     updated_contact_name = newCustomer.full_name;
  //   } else {
  //     contact_person_id = existedCustomer._id;
  //     updated_contact_phone = existedCustomer.phone;
  //     updated_contact_name = existedCustomer.full_name;
  //   }
  // }

  const quotationId = await generateQuotationId();

  let modified_delivery_address = {};
  //saving delivery address as in quotation model delivery address saving in object


  // if (delivery_address) {
  //   // 1. Ensure unique address_type
  //   let baseType = delivery_address.address_type; 
  //   let newType = baseType;
  //   let counter = 0;

  //   // Keep incrementing until it's unique
  //  while (
  //    customer?.address?.some(
  //      (addr) =>
  //        addr.address_type?.trim().toLowerCase() ===
  //        newType?.trim().toLowerCase()
  //    )
  //  ) {
  //    counter++;
  //    newType = `${baseType} ${counter}`;
  //  }
  //   delivery_address.address_type = newType;

  //   // Format delivery address
  //   modified_delivery_address = {
  //     address_type: delivery_address?.address_type,
  //     street_address: delivery_address?.street_address,
  //     map_location: delivery_address?.map_location,
  //     city: delivery_address?.city,
  //     state: delivery_address?.state,
  //     pinCode: delivery_address?.pinCode,
  //   };

  //   // //check if delivery address is present in customer address or not and if not saved , save it in customer address and in address_type give quotationId

  //   // // Save new address to customer if not duplicate
  //   // const isDuplicateAddress = customer?.address?.some(
  //   //   (address) =>
  //   //     address.street_address?.trim().toLowerCase() ===
  //   //       modified_delivery_address.street_address?.trim().toLowerCase() &&
  //   //     address.pinCode === modified_delivery_address.pinCode &&
  //   //     address.city?.trim().toLowerCase() ===
  //   //       modified_delivery_address.city?.trim().toLowerCase() &&
  //   //     address.state?.trim().toLowerCase() ===
  //   //       modified_delivery_address.state?.trim().toLowerCase()
  //   // );


  //     customer.address.push(modified_delivery_address);
  //     await customer.save();
    
  // }
  
  
  // Create quotation
  let newQuotation = await QuotationModel.create({
    customer_id,
    full_name: customer?.full_name,
    reference_name: reference_name,
    reference_phone: reference_phone, // store relation
    delivery_address: delivery_address,
    delivery_address_option,
    delivery_date,
    contact_person_name: contact_person_name, // store relation
    contact_phone: contact_phone,
    timeZone,
    quotationId,
  });

  if (!newQuotation) {
    res.status(400);
    throw new Error("Failed to create quotation");
  }

  // add default room
  newQuotation.rooms.push({
    room_name: "Room 1",
    category_data: [],
  });

  const createdDefaultRoom = newQuotation.rooms[newQuotation.rooms.length - 1];
  const savedQuotation = await newQuotation.save();

  // populate reference and contact
  await savedQuotation.populate([
    { path: "customer_id", select: "full_name phone address" },
    // { path: "reference_name", select: "full_name phone" },
    // { path: "contact_person_name", select: "full_name phone" },
  ]);

  // send response
  res.status(200).json({
    success: true,
    message: "Quotation created successfully with a default room.",
    _id: savedQuotation._id,
    default_room_id: createdDefaultRoom._id,
    data: {
      // Flattened fields
      customer_details: {
        customer_id: savedQuotation.customer_id?._id,
        full_name: savedQuotation.customer_id?.full_name,
        phone: savedQuotation.customer_id?.phone,
        address: savedQuotation.customer_id?.address,
        reference_name: savedQuotation.reference_name,
        reference_phone: savedQuotation.reference_phone,
        contact_person_name: savedQuotation.contact_person_name,
        contact_phone: savedQuotation.contact_phone,
        delivery_date: savedQuotation.delivery_date,
        delivery_address: savedQuotation.delivery_address,
        delivery_address_option: savedQuotation.delivery_address_option,
      },
      quotationId: savedQuotation.quotationId,

      timeZone: savedQuotation.timeZone,
      isOpen: savedQuotation.isOpen,
      final_total_amount: savedQuotation.final_total_amount,
      isInvoiced: savedQuotation.isInvoiced,
      isDeleted: savedQuotation.isDeleted,
      createdAt: savedQuotation.createdAt,
      updatedAt: savedQuotation.updatedAt,
      rooms: savedQuotation.rooms,
    },
  });
});



//@desc    update quotation details
//@route   PUT /quotation/update/:quotation_id
//@access  Private

const applyIncomingData = async (
  targetMongooseDoc,
  incomingData,
  schema,
  currentPath = ""
) => {
  if (!targetMongooseDoc || !incomingData || !schema || !schema.paths) {
    console.log(
      `[DEBUG - applyIncomingData] EARLY EXIT: Path '${currentPath}'. Missing targetDoc, incomingData, or schema.`
    );
    return;
  }

  // console.log(
  //   `\n[DEBUG - applyIncomingData] START PROCESSING: Path '${currentPath}'. Incoming Data Keys: [${Object.keys(
  //     incomingData || {}
  //   ).join(", ")}]`
  // );
  // console.log(
  //   `[DEBUG - applyIncomingData] Target Mongoose Doc Constructor Name: ${targetMongooseDoc.constructor.name}`
  // );

  // Create a set of processed fields to avoid redundant processing of nested fields
  const processedFields = new Set();

  for (const key in schema.paths) {
    const schemaPath = schema.paths[key];
    const fieldNameInSchema = schemaPath.path; // e.g., "brand", "pharma.name", "fabrics.0.code"
    const fullPath = currentPath
      ? `${currentPath}.${fieldNameInSchema}`
      : fieldNameInSchema;

    // Skip if this is a sub-path of an object we've already handled as a whole
    const topLevelFieldName = fieldNameInSchema.split(".")[0];
    if (
      processedFields.has(topLevelFieldName) &&
      topLevelFieldName !== fieldNameInSchema
    ) {
      // console.log(
      //   `  [DEBUG - applyIncomingData] Skipping nested field '${fullPath}': Parent '${topLevelFieldName}' already handled.`
      // );
      continue;
    }

    // Get the value from incomingData, handling nested paths manually for comparison
    let incomingValue;
    if (fieldNameInSchema.includes(".")) {
      const parts = fieldNameInSchema.split(".");
      let tempValue = incomingData;
      for (let i = 0; i < parts.length; i++) {
        if (
          tempValue &&
          typeof tempValue === "object" &&
          !Array.isArray(tempValue) &&
          Object.prototype.hasOwnProperty.call(tempValue, parts[i])
        ) {
          tempValue = tempValue[parts[i]];
        } else {
          tempValue = undefined;
          break;
        }
      }
      incomingValue = tempValue;
    } else {
      incomingValue = incomingData[fieldNameInSchema];
    }

    // console.log(
    //   `  [DEBUG - applyIncomingData] Field: '${fullPath}' (Schema Type: ${
    //     schemaPath.instance
    //   }). Incoming Value Type: ${typeof incomingValue}.`
    // );

    // Handle cases where incomingValue is explicitly undefined (not just a missing nested path)
    if (incomingValue === undefined && !fieldNameInSchema.includes(".")) {
      // console.log(
      //   `    [DEBUG - applyIncomingData] Skipping '${fullPath}': Incoming value is undefined.`
      // );
      continue;
    }

    // --- SPECIAL HANDLING FOR INLINE NESTED OBJECTS like 'pharma', 'sofa', 'design' ---
    // This targets the top-level key in the incomingData and schema if it's an inline object
    if (
      ["pharma", "sofa", "design"].includes(fieldNameInSchema) &&
      typeof incomingData[fieldNameInSchema] === "object" &&
      !Array.isArray(incomingData[fieldNameInSchema])
    ) {
      // console.log(
      //   `  [DEBUG - applyIncomingData] HANDLING INLINE NESTED OBJECT: '${fullPath}'.`
      // );
      processedFields.add(fieldNameInSchema); // Mark this top-level object as processed

      let existingNestedObject = targetMongooseDoc.get(fieldNameInSchema) || {}; // Get existing, or an empty object
      let changed = false;

      // Iterate over the keys within the incoming nested object
      for (const nestedKey in incomingData[fieldNameInSchema]) {
        const incomingNestedValue = incomingData[fieldNameInSchema][nestedKey];
        const existingNestedValue = existingNestedObject[nestedKey];
        const nestedFullPath = `${fullPath}.${nestedKey}`;

        // console.log(
        //   `    [DEBUG - applyIncomingData]   Nested Field: '${nestedFullPath}'. Incoming Value: '${incomingNestedValue}'. Existing Value: '${existingNestedValue}'.`
        // );

        // Special handling for photo/public_id specific changes
        if (nestedKey.endsWith("photo") || nestedKey.endsWith("public_id")) {
          const newValue = incomingNestedValue || null;
          if (String(existingNestedValue) !== String(newValue)) {
            existingNestedObject[nestedKey] = newValue;
            changed = true;
            // console.log(
            //   `    [DEBUG - applyIncomingData]   SETTING NESTED SCALAR (Photo/Public ID) '${nestedFullPath}': '${existingNestedValue}' -> '${newValue}'.`
            // );
          } else {
            // console.log(
            //   `    [DEBUG - applyIncomingData]   NO CHANGE for NESTED SCALAR (Photo/Public ID) '${nestedFullPath}'.`
            // );
          }
        } else {
          // Compare other scalar values
          if (existingNestedValue !== incomingNestedValue) {
            existingNestedObject[nestedKey] = incomingNestedValue;
            changed = true;
            // console.log(
            //   `    [DEBUG - applyIncomingData]   SETTING NESTED SCALAR '${nestedFullPath}': '${existingNestedValue}' -> '${incomingNestedValue}'.`
            // );
          } else {
            // console.log(
            //   `    [DEBUG - applyIncomingData]   NO CHANGE for NESTED SCALAR '${nestedFullPath}'.`
            // );
          }
        }
      }

      if (changed) {
        targetMongooseDoc.set(fieldNameInSchema, existingNestedObject); // Set the updated nested object back
        targetMongooseDoc.markModified(fieldNameInSchema); // Mark the parent path as modified
        console.log(
          `    [DEBUG - applyIncomingData] Marked parent modified for '${fullPath}' due to internal changes.`
        );
      } else {
        // console.log(
        //   `    [DEBUG - applyIncomingData] No changes detected within '${fullPath}'.`
        // );
      }
    }
    // --- Handle Arrays of Subdocuments (e.g., 'fabrics', 'catalogs', 'misc_items', 'products') ---
    else if (
      schemaPath.instance === "Array" &&
      schemaPath.caster &&
      schemaPath.caster.schema
    ) {
      // console.log(
      //   `  [DEBUG - applyIncomingData] HANDLING ARRAY OF SUBDOCUMENTS: '${fullPath}'.`
      // );
      processedFields.add(fieldNameInSchema); // Mark the array as processed

      if (incomingValue === null || incomingValue === "") {
        if (
          targetMongooseDoc.get(fieldNameInSchema) &&
          targetMongooseDoc.get(fieldNameInSchema).length > 0
        ) {
          targetMongooseDoc.set(fieldNameInSchema, []); // Clear the array
          targetMongooseDoc.markModified(fieldNameInSchema);
          console.log(
            `    [DEBUG - applyIncomingData] CLEARING array '${fullPath}'. Marked parent modified.`
          );
        } else {
          // console.log(
          //   `    [DEBUG - applyIncomingData] Array '${fullPath}' already empty.`
          // );
        }
      } else if (Array.isArray(incomingValue)) {
        const newArrayForMongoose = [];
        const existingItemsMap = new Map();
        let changesDetectedInArrayStructure = false; // Tracks additions/removals/reordering
        let changesDetectedInArrayContent = false; // Tracks changes within items

        const existingArray = targetMongooseDoc.get(fieldNameInSchema);
        if (existingArray && Array.isArray(existingArray)) {
          existingArray.forEach((item) => {
            if (item._id) {
              existingItemsMap.set(item._id.toString(), item);
            }
          });
        }

        for (const itemData of incomingValue) {
          let currentArrayItem;
          // Check if the item has an _id and exists in the current document's array
          if (
            itemData._id &&
            itemData._id.toString() !== "" &&
            existingItemsMap.has(itemData._id.toString())
          ) {
            currentArrayItem = existingItemsMap.get(itemData._id.toString());
            existingItemsMap.delete(itemData._id.toString()); // Remove from map as it's being processed
            // console.log(
            //   `    [DEBUG - applyIncomingData] UPDATING EXISTING array item with _id: '${itemData._id}' at '${fullPath}'.`
            // );
            const initialIsModified = currentArrayItem.isModified(); // Check before recursive update
            await applyIncomingData(
              currentArrayItem,
              itemData,
              schemaPath.caster.schema,
              `${fullPath}[id:${itemData._id}]`
            );
            if (currentArrayItem.isModified() && !initialIsModified) {
              // If item itself became modified during recursive call
              changesDetectedInArrayContent = true;
            }
          } else {
            // For new items, _id will be generated by Mongoose's create method
            // If it's a new item, create it from the schema's caster type
            currentArrayItem = targetMongooseDoc[fieldNameInSchema].create({}); // This creates a new subdocument instance
            // console.log(
            //   `    [DEBUG - applyIncomingData] CREATING NEW array item at '${fullPath}'.`
            // );
            await applyIncomingData(
              currentArrayItem,
              itemData,
              schemaPath.caster.schema,
              `${fullPath}[NEW]`
            );
            changesDetectedInArrayStructure = true; // A new item means structure changed
            changesDetectedInArrayContent = true; // New item content is also a change
          }
          newArrayForMongoose.push(currentArrayItem);
        }

        // Any items remaining in existingItemsMap were not found in incomingValue, so they are removed
        if (existingItemsMap.size > 0) {
          // console.log(
          //   `    [DEBUG - applyIncomingData] Detected ${existingItemsMap.size} items REMOVED from array at '${fullPath}'.`
          // );
          changesDetectedInArrayStructure = true;
        }

        // Check for array length change or reordering (if structure didn't change due to add/remove)
        if (
          newArrayForMongoose.length !==
          (existingArray ? existingArray.length : 0)
        ) {
          changesDetectedInArrayStructure = true;
        } else if (
          !changesDetectedInArrayStructure &&
          newArrayForMongoose.length > 0
        ) {
          // Check if order changed for existing items
          const currentIds = newArrayForMongoose
            .map((item) => (item._id ? item._id.toString() : "NEW_ID_GEN"))
            .join(",");
          const originalIds = (existingArray || [])
            .map((item) => (item._id ? item._id.toString() : "OLD_ID_GEN"))
            .join(","); // Use distinct placeholders
          if (currentIds !== originalIds) {
            changesDetectedInArrayStructure = true;
          }
        }

        if (changesDetectedInArrayStructure || changesDetectedInArrayContent) {
          targetMongooseDoc.set(fieldNameInSchema, newArrayForMongoose);
          targetMongooseDoc.markModified(fieldNameInSchema);
          // console.log(
          //   `    [DEBUG - applyIncomingData] SETTING new array for '${fullPath}'. Marked parent modified. Structure Changed: ${changesDetectedInArrayStructure}, Content Changed: ${changesDetectedInArrayContent}`
          // );
        } else {
          // console.log(
          //   `    [DEBUG - applyIncomingData] NO CHANGES to array '${fullPath}' structure or content.`
          // );
        }
      } else {
        console.warn(
          `  [DEBUG - applyIncomingData] WARNING: Invalid incoming data type for array '${fullPath}'. Expected array, got ${typeof incomingValue}. Skipping.`
        );
      }
    }
    // --- Handle other Scalar Fields (String, Number, Boolean, Date, ObjectID etc.) ---
    else {
      // This is the core scalar field update logic.
      const oldValue = targetMongooseDoc.get(fieldNameInSchema);

      // Special handling for photo/public_id to ensure proper comparison of null/empty strings
      if (
        fieldNameInSchema.endsWith("photo") ||
        fieldNameInSchema.endsWith("public_id")
      ) {
        const newValue =
          incomingValue === null || incomingValue === "" ? null : incomingValue; // Treat empty string as null
        if (String(oldValue || "") !== String(newValue || "")) {
          // Compare as strings, treat null/undefined as empty string
          targetMongooseDoc.set(fieldNameInSchema, newValue);
          // console.log(
          //   `    [DEBUG - applyIncomingData] SETTING SCALAR (Photo/Public ID) '${fullPath}': '${oldValue}' -> '${newValue}'.`
          // );
        } else {
          // console.log(
          //   `    [DEBUG - applyIncomingData] NO CHANGE for SCALAR (Photo/Public ID) '${fullPath}'.`
          // );
        }
      } else if (oldValue !== incomingValue) {
        targetMongooseDoc.set(fieldNameInSchema, incomingValue);
        // console.log(
        //   `    [DEBUG - applyIncomingData] SETTING SCALAR '${fullPath}': '${oldValue}' -> '${incomingValue}'.`
        // );
      } else {
        // console.log(
        //   `    [DEBUG - applyIncomingData] NO CHANGE for SCALAR '${fullPath}'.`
        // );
      }
    }
  }
  // console.log(
  //   `[DEBUG - applyIncomingData] END PROCESSING: Path '${currentPath}'. Target Mongoose Doc isModified(): ${targetMongooseDoc.isModified()}`
  // );
};

export const updateQuotation = asyncHandler(async (req, res) => {
  const { quotation_id } = req.params;
  let {
    customer_id,
    reference_name,
    reference_phone,
    delivery_date,
    delivery_address,
    delivery_address_option,
    contact_person_name,
    contact_phone,
    timeZone,
    room_name,
    room_id,
    isNewRoom,
    category_id,
    category_data, // This is now directly the parsed JSON object if sent as JSON. If form-data, it will be a string.
    category_data_item_id,
  } = req.body;

  if (!quotation_id) {
    res.status(400);
    throw new Error("Missing quotation ID in parameters.");
  }

  const quotation = await QuotationModel.findOne({
    _id: quotation_id,
    isDeleted: false,
  });

  if (!quotation) {
    res.status(404);
    throw new Error("Quotation not found.");
  }

  // if (!quotation.isOpen) {
  //   res.status(400);
  //   throw new Error("Quotation is closed and cannot be modified.");
  // }

  // if (quotation.isInvoiced) {
  //   res.status(400);
  //   throw new Error("Quotation is already Invoiced and cannot be modified.");
  // }

  if (!customer_id) {
    res.status(400);
    throw new Error("Missing required field: customer_id in request body.");
  }

  // let reference_id = null;
  // let updated_reference_phone = null;
  // if (reference_name && reference_phone) {
  //   const customer = await CustomerModel.findOne({
  //     phone: reference_phone,
  //     isDeleted: false,
  //   });
  //   if (
  //     customer &&
  //     customer.full_name.trim().toLowerCase() !==
  //       reference_name.trim().toLowerCase()
  //   ) {
  //     res.status(400);
  //     throw new Error(
  //       "Reference name does not match the existing customer's name"
  //     );
  //   }
  //   if (!customer) {
  //     const newCustomer = await CustomerModel.create({
  //       full_name: reference_name,
  //       phone: reference_phone,
  //     });
  //     reference_id = newCustomer._id;
  //     updated_reference_phone = newCustomer.phone;
  //   } else {
  //     reference_id = customer._id;
  //     updated_reference_phone = customer.phone;
  //   }
  // }

  // let contact_person_id = null;
  // let updated_contact_phone = null;
  // if (contact_person_name && contact_phone) {
  //   const customer = await CustomerModel.findOne({
  //     phone: contact_phone,
  //     isDeleted: false,
  //   });
  //   if (
  //     customer &&
  //     customer.full_name.trim().toLowerCase() !==
  //       contact_person_name.trim().toLowerCase()
  //   ) {
  //     res.status(400);
  //     throw new Error(
  //       "Contact person name does not match the existing customer's name"
  //     );
  //   }
  //   if (!customer) {
  //     const newCustomer = await CustomerModel.create({
  //       full_name: contact_person_name,
  //       phone: contact_phone,
  //     });
  //     contact_person_id = newCustomer._id;
  //     updated_contact_phone = newCustomer.phone;
  //   } else {
  //     contact_person_id = customer._id;
  //     updated_contact_phone = customer.phone;
  //   }
  // }

  if (reference_name !== undefined)
    quotation.set("reference_name", reference_name);
  if (reference_phone !== undefined)
    quotation.set("reference_phone", reference_phone);
  if (delivery_date !== undefined)
    quotation.set("delivery_date", delivery_date);
  if (delivery_address !== undefined)
    quotation.set("delivery_address", delivery_address);

//  if (delivery_address !== undefined) {
//    let customer = await CustomerModel.findOne({
//      _id: customer_id,
//      isDeleted: false,
//    });

//    let baseType = delivery_address?.address_type;
//    let newType = baseType;

//    if (customer) {
//      // STEP 1: Check if exact same address already exists → reuse address_type
//      const existingAddress = customer.address.find(
//        (addr) =>
//          addr.street_address?.trim().toLowerCase() ===
//            delivery_address.street_address?.trim().toLowerCase() &&
//          addr.pinCode === delivery_address.pinCode &&
//          addr.city?.trim().toLowerCase() ===
//            delivery_address.city?.trim().toLowerCase() &&
//          addr.state?.trim().toLowerCase() ===
//            delivery_address.state?.trim().toLowerCase()
//      );

//      if (existingAddress) {
//        // Reuse the existing address_type
//        newType = existingAddress.address_type;
//      } else {
//        // STEP 2: Ensure unique address_type if this is a new address
//        let counter = 0;
//        while (
//          customer.address.some(
//            (addr) =>
//              addr.address_type?.trim().toLowerCase() ===
//              newType?.trim().toLowerCase()
//          )
//        ) {
//          counter++;
//          newType = `${baseType}-${counter}`; // <-- hyphen instead of space
//        }
//      }
//    }

//    delivery_address.address_type = newType;

//    // Format delivery address
//    let modified_delivery_address = {
//      address_type: delivery_address?.address_type,
//      street_address: delivery_address?.street_address,
//      map_location: delivery_address?.map_location,
//      city: delivery_address?.city,
//      state: delivery_address?.state,
//      pinCode: delivery_address?.pinCode,
//    };

//    quotation.set("delivery_address", modified_delivery_address);

//    // Save new address to customer if it's not a duplicate
//    if (customer) {
//      const isDuplicateAddress = customer.address.some(
//        (addr) =>
//          addr.street_address?.trim().toLowerCase() ===
//            modified_delivery_address.street_address?.trim().toLowerCase() &&
//          addr.pinCode === modified_delivery_address.pinCode &&
//          addr.city?.trim().toLowerCase() ===
//            modified_delivery_address.city?.trim().toLowerCase() &&
//          addr.state?.trim().toLowerCase() ===
//            modified_delivery_address.state?.trim().toLowerCase()
//      );

//      if (!isDuplicateAddress) {
//        customer.address.push(modified_delivery_address);
//        await customer.save();
//      }
//    }
//  }

  if (delivery_address_option !== undefined)
    quotation.set("delivery_address_option", delivery_address_option);
  if (contact_person_name !== undefined)
    quotation.set("contact_person_name", contact_person_name);
  if (contact_phone !== undefined)
    quotation.set("contact_phone", contact_phone);
  if (timeZone !== undefined) quotation.set("timeZone", timeZone);
  if (customer_id !== undefined) {
    quotation.set("customer_id", customer_id);
    let customer = await CustomerModel.findOne({
      _id: customer_id,
      isDeleted: false,
    }).select("+full_name");
    quotation.set("full_name", customer?.full_name);
  }

  // --- Special Case: Create a new empty room ---
  if (
    isNewRoom === "true" &&
    room_name &&
    !category_id &&
    category_data === undefined
  ) {
    const existingRoomByName = quotation.rooms.find(
      (r) => r.room_name === room_name
    );
    if (existingRoomByName) {
      res.status(400);
      throw new Error(
        `Room with name '${room_name}' already exists in this quotation.`
      );
    }

    // 1. Push the plain object data into the array
    quotation.rooms.push({
      room_name: room_name,
      category_data: [],
    });

    // 2. Get a direct reference to the newly added Mongoose subdocument
    // It's the last item in the array.
    const addedRoom = quotation.rooms[quotation.rooms.length - 1];

    // 3. Save the parent document
    await quotation.save();

    // 4. Use the reference 'addedRoom' to get the _id in the response
    return res.status(201).json({
      success: true,
      message: "New room added successfully to quotation.",
      quotation_id: quotation?._id,
      room_id: addedRoom?._id, //
      room_name: addedRoom?.room_name,
    });
  }

  let targetRoom = null;
  let targetCategoryItem = null;

  if (room_id) {
    targetRoom = quotation.rooms.id(room_id);
    if (!targetRoom) {
      res.status(404);
      throw new Error(`Room with ID '${room_id}' not found in this quotation.`);
    }
    // console.log(`Found existing room by ID: '${room_id}'.`);
  } else if (room_name) {
    targetRoom = quotation.rooms.find((r) => r.room_name === room_name);
    if (!targetRoom) {
      quotation.rooms.push({ room_name, category_data: [] });
      targetRoom = quotation.rooms[quotation.rooms.length - 1];
      // console.log(
      //   `Room '${room_name}' not found. Creating new room for category data.`
      // );
    } else {
      // console.log(`Found existing room by name: '${room_name}'.`);
    }
  } else {
    if (category_id || category_data !== undefined || category_data_item_id) {
      res.status(400);
      throw new Error(
        "Missing room_id or room_name to associate category data."
      );
    }
  }

  // Only proceed with category_data logic if a targetRoom is found/created AND relevant fields are provided
  // Ensure category_data is not just empty, but meaningful.
  if (targetRoom && category_id && category_data !== undefined) {
    let parsedCategoryData = null;
    try {
      // Check if category_data is already an object (e.g., if sent as application/json)
      // or if it's a string (e.g., if sent as multipart/form-data with a stringified JSON)
      parsedCategoryData =
        typeof category_data === "string"
          ? JSON.parse(category_data)
          : category_data;

      if (
        typeof parsedCategoryData !== "object" ||
        parsedCategoryData === null
      ) {
        res.status(400);
        throw new Error(
          "Invalid category_data format. Expected an object or JSON string."
        );
      }
      // console.log(
      //   "Parsed category_data for room/category item updates:",
      //   parsedCategoryData,"request body", req.body
      // );
      // parsedCategoryData.rate = 0;
      // console.log("after modify parsedCategoryData", parsedCategoryData);
    } catch (e) {
      res.status(400);
      throw new Error(
        "Invalid JSON format for 'category_data' in request body: " + e.message
      );
    }

    const categoryMaster = await CategoryModel.findById(category_id);
    if (!categoryMaster) {
      res.status(400);
      throw new Error(
        "Invalid category_id. Category not found in master list."
      );
    }

    const category_type = categoryMaster.name;
    // Add category_id and category_type to the parsed data for the subdocument before applying
    parsedCategoryData.category_id = category_id;
    parsedCategoryData.category_type = category_type;

    //--------------------save product if not present------------------------

    // fabrics
    if (parsedCategoryData.fabrics && parsedCategoryData.fabrics.length > 0) {
      parsedCategoryData.fabrics.forEach(async (fabric) => {
        if (fabric.code !== "") {
          const product = await ProductModel.findOne({
            category : parsedCategoryData.category_type,
            type: "fabrics",
            code: fabric.code,
            // name: fabric.name,
          });

          if (product) {
            if (product && product.name !== fabric.name) {
              product.category = parsedCategoryData.category_type;
              product.name = fabric.name;
              product.color = fabric.color;
              product.rate = fabric.rate || 0;

              await product.save();
            }
          } else {
            const newProduct = await ProductModel.create({
              category : parsedCategoryData.category_type,
              type: "fabrics",
              code: fabric.code,
              name: fabric.name,
              color: fabric.color,
              rate: fabric.rate || 0,
            });

            if (!newProduct) {
              res.status(400);
              throw new Error("Failed to save product");
            }
          }
        }
      });
    }

    //pharma
    if (parsedCategoryData.pharma) {
      if (parsedCategoryData.pharma.name !== "") {
        const product = await ProductModel.findOne({
          category: parsedCategoryData.category_type,
          type: "pharma",

          name: parsedCategoryData.pharma.name,
        });

        if (!product) {
          const newProduct = await ProductModel.create({
            category: parsedCategoryData.category_type,
            type: "pharma",

            name: parsedCategoryData.pharma.name,
          });
          // console.log("newProduct", newProduct);
          if (!newProduct) {
            res.status(400);
            throw new Error("Failed to save product");
          }
        }
      }
    }

    // products
    if (parsedCategoryData.products && parsedCategoryData.products.length > 0) {
      parsedCategoryData.products.forEach(async (product) => {
        if (product.code !== "") {
          const productData = await ProductModel.findOne({
            category: parsedCategoryData.category_type,
            type: "products",
            code: product.code,
            // name: product.name,
          });

          // sending error for same code but different name
          if (productData) {
            if (productData && productData.name !== product.name) {
              productData.category = parsedCategoryData.category_type;
              productData.name = product.name;
              productData.rate = product.rate || 0;
              await productData.save();
            }
          }
          if (!productData) {
            const newProduct = await ProductModel.create({
              category: parsedCategoryData.category_type,
              type: "products",
              code: product.code,
              name: product.name,
              rate: product.rate || 0,
            });

            if (!newProduct) {
              res.status(400);
              throw new Error("Failed to save product");
            }
          }
        }
      });
    }

    //catalogs
    if (parsedCategoryData.catalogs && parsedCategoryData.catalogs.length > 0) {
      parsedCategoryData.catalogs.forEach(async (catalog) => {
        if (catalog.code !== "") {
          const productData = await ProductModel.findOne({
            category: parsedCategoryData.category_type,
            type: "catalogs",
            code: catalog.code,
            // name: catalog.catalog,
          });

          // sending error for same code but different name
          if (productData) {
            if (productData && productData.name !== catalog.catalog) {
              productData.category = parsedCategoryData.category_type;
              productData.name = catalog.catalog;
              productData.rate = catalog.rate || 0;
              await productData.save();
            }
          }
          if (!productData) {
            const newProduct = await ProductModel.create({
              category: parsedCategoryData.category_type,
              type: "catalogs",
              code: catalog.code,
              name: catalog.catalog,
              rate: catalog.rate || 0,
            });
            if (!newProduct) {
              res.status(400);
              throw new Error("Failed to save product");
            }
          }
        }
      });
    }

    // ------------------------------calculations -------------------------------------------------------------------
    // if category is mattress , its calcutation is below
    // if (parsedCategoryData.category_type === "Mattress") {
    //   parsedCategoryData.fabrics.forEach((fabric) => {
    //     fabric.total_rate = parseFloat(fabric.rate) * Number(fabric.quantity);

    //     if (!fabric.isDiscount) {
    //       fabric.fabric_total_amount = fabric.total_rate;
    //     } else {
    //       if (fabric.fabric_discount_type === "flat") {
    //         fabric.fabric_discount_amount = parseFloat(
    //           fabric.fabric_discount_on_product
    //         );
    //         fabric.fabric_total_amount =
    //           fabric.total_rate - fabric.fabric_discount_amount;
    //       } else if (fabric.fabric_discount_type === "percentage") {
    //         fabric.fabric_discount_amount =
    //           (parseFloat(fabric.total_rate) *
    //             parseFloat(fabric.fabric_discount_on_product)) /
    //           100;
    //         fabric.fabric_total_amount =
    //           fabric.total_rate - fabric.fabric_discount_amount;
    //       }
    //     }
    //   });

    //   let all_fabric_total_amount = 0;

    //   parsedCategoryData.fabrics.forEach((fabric) => {
    //     all_fabric_total_amount =
    //       all_fabric_total_amount + fabric.fabric_total_amount;
    //   });

    //   parsedCategoryData.total_amount =
    //     all_fabric_total_amount +
    //     parseFloat(parsedCategoryData.delivery_charges);

    //   if (parsedCategoryData.include_gst) {
    //     parsedCategoryData.tax_amount =
    //       parsedCategoryData.total_amount * (parsedCategoryData.gst_rate / 100);
    //   } else {
    //     parsedCategoryData.tax_amount = 0;
    //   }

    //   parsedCategoryData.total_amount =
    //     parseFloat(parsedCategoryData.total_amount) +
    //     parseFloat(parsedCategoryData.tax_amount);

    //   if (parsedCategoryData.isOverallDiscount) {
    //     if (parsedCategoryData.discount_type === "flat") {
    //       parsedCategoryData.discount_amount = parseFloat(
    //         parsedCategoryData.discount_on_product
    //       );
    //       parsedCategoryData.total_amount =
    //         parseFloat(parsedCategoryData.total_amount) -
    //         parseFloat(parsedCategoryData.discount_amount);
    //     } else if (parsedCategoryData.discount_type === "percentage") {
    //       parsedCategoryData.discount_amount =
    //         (parseFloat(parsedCategoryData.total_amount) *
    //           parseFloat(parsedCategoryData.discount_on_product)) /
    //         100;
    //       parsedCategoryData.total_amount =
    //         parseFloat(parsedCategoryData.total_amount) -
    //         parseFloat(parsedCategoryData.discount_amount);
    //     }
    //   }
    // }

    // calculation for roman_blinds

    // if (parsedCategoryData.category_type === "Roman Blinds") {
    //   //labour cost calculation
    //   parsedCategoryData.sqft =
    //     (parseFloat(parsedCategoryData.height) *
    //       parseFloat(parsedCategoryData.width)) /
    //     144;
    //   parsedCategoryData.sqft =
    //     parseFloat(parsedCategoryData.sqft) *
    //     Number(parsedCategoryData.quantity);
    //   parsedCategoryData.labour_cost =
    //     parseFloat(parsedCategoryData.sqft) *
    //     parseFloat(parsedCategoryData.labour_rate);

    //   //channel calculation
    //   parsedCategoryData.channel_len =
    //     parseFloat(parsedCategoryData.width) / 12;

    //   parsedCategoryData.channel_len =
    //     (Math.floor(parsedCategoryData.channel_len * 10) + 1) / 10; //upper Round off

    //   parsedCategoryData.total_channel_cost =
    //     parseFloat(parsedCategoryData.channel_len) *
    //     parseFloat(parsedCategoryData.channel_cost);

    //   // fabric ,cloth,astor calculation
    //   parsedCategoryData.fabrics.forEach((fabric) => {
    //     //fabric calculation
    //     fabric.total_rate = parseFloat(fabric.rate) * Number(fabric.quantity);

    //     if (!fabric.isDiscount) {
    //       fabric.fabric_total_amount = fabric.total_rate;
    //     } else {
    //       if (fabric.fabric_discount_type === "flat") {
    //         fabric.fabric_discount_amount = parseFloat(
    //           fabric.fabric_discount_on_product
    //         );
    //         fabric.fabric_total_amount =
    //           fabric.total_rate - fabric.fabric_discount_amount;
    //       } else if (fabric.fabric_discount_type === "percentage") {
    //         fabric.fabric_discount_amount =
    //           (parseFloat(fabric.total_rate) *
    //             parseFloat(fabric.fabric_discount_on_product)) /
    //           100;
    //         fabric.fabric_total_amount =
    //           fabric.total_rate - fabric.fabric_discount_amount;
    //       }
    //     }

    //     //cloth calculation
    //     fabric.parts =
    //       parseFloat(parsedCategoryData.width) / (parseFloat(fabric.width) - 6);
    //     fabric.parts = (Math.floor(fabric.parts * 10) + 1) / 10;

    //     fabric.cloth = (parseFloat(parsedCategoryData.height) + 12) / 39.5;
    //     fabric.cloth = (Math.floor(fabric.cloth * 10) + 1) / 10;

    //     fabric.total_cloth = fabric.parts * fabric.cloth;
    //     fabric.total_cloth_cost = fabric.total_cloth * fabric.cloth_cost;

    //     //astor calculation
    //     fabric.astor = (parseFloat(parsedCategoryData.height) + 12) / 39.5;
    //     fabric.astor = (Math.floor(fabric.astor * 10) + 1) / 10;

    //     fabric.total_astor = fabric.parts * fabric.astor;
    //     fabric.total_astor_cost = fabric.total_astor * fabric.astor_cost;
    //   });

    //   let all_fabric_total_amount = 0;

    //   parsedCategoryData.fabrics.forEach((fabric) => {
    //     all_fabric_total_amount =
    //       all_fabric_total_amount +
    //       fabric.fabric_total_amount +
    //       fabric.total_cloth_cost +
    //       fabric.total_astor_cost;
    //   });

    //   parsedCategoryData.total_amount =
    //     all_fabric_total_amount +
    //     parseFloat(parsedCategoryData.total_channel_cost) +
    //     parseFloat(parsedCategoryData.labour_cost) +
    //     parseFloat(parsedCategoryData.delivery_charges) +
    //     parseFloat(parsedCategoryData.installation_charges);

    //   if (parsedCategoryData.include_gst) {
    //     parsedCategoryData.tax_amount =
    //       parsedCategoryData.total_amount * (parsedCategoryData.gst_rate / 100);
    //   } else {
    //     parsedCategoryData.tax_amount = 0;
    //   }

    //   parsedCategoryData.total_amount =
    //     parseFloat(parsedCategoryData.total_amount) +
    //     parseFloat(parsedCategoryData.tax_amount);

    //   if (parsedCategoryData.isOverallDiscount) {
    //     if (parsedCategoryData.discount_type === "flat") {
    //       parsedCategoryData.discount_amount = parseFloat(
    //         parsedCategoryData.discount_on_product
    //       );
    //       parsedCategoryData.total_amount =
    //         parseFloat(parsedCategoryData.total_amount) -
    //         parseFloat(parsedCategoryData.discount_amount);
    //     } else if (parsedCategoryData.discount_type === "percentage") {
    //       parsedCategoryData.discount_amount =
    //         (parseFloat(parsedCategoryData.total_amount) *
    //           parseFloat(parsedCategoryData.discount_on_product)) /
    //         100;
    //       parsedCategoryData.total_amount =
    //         parseFloat(parsedCategoryData.total_amount) -
    //         parseFloat(parsedCategoryData.discount_amount);
    //     }
    //   }
    // }

    // calculation for other_blinds
    // if (parsedCategoryData.category_type === "Other Blinds") {
    //   //labour cost calculation
    //   parsedCategoryData.sqft =
    //     (parseFloat(parsedCategoryData.height) *
    //       parseFloat(parsedCategoryData.width)) /
    //     144;

    //   parsedCategoryData.sqft =
    //     parseFloat(parsedCategoryData.sqft) *
    //     Number(parsedCategoryData.quantity);
    //   parsedCategoryData.labour_cost =
    //     parseFloat(parsedCategoryData.sqft) *
    //     parseFloat(parsedCategoryData.labour_rate);

    //   //fabric calculation
    //   parsedCategoryData.fabrics.forEach((fabric) => {
    //     fabric.total_rate = parseFloat(fabric.rate) * Number(fabric.quantity);

    //     if (!fabric.isDiscount) {
    //       fabric.fabric_total_amount = fabric.total_rate;
    //     } else {
    //       if (fabric.fabric_discount_type === "flat") {
    //         fabric.fabric_discount_amount = parseFloat(
    //           fabric.fabric_discount_on_product
    //         );
    //         fabric.fabric_total_amount =
    //           fabric.total_rate - fabric.fabric_discount_amount;
    //       } else if (fabric.fabric_discount_type === "percentage") {
    //         fabric.fabric_discount_amount =
    //           (parseFloat(fabric.total_rate) *
    //             parseFloat(fabric.fabric_discount_on_product)) /
    //           100;
    //         fabric.fabric_total_amount =
    //           fabric.total_rate - fabric.fabric_discount_amount;
    //       }
    //     }
    //   });

    //   let all_fabric_total_amount = 0;

    //   parsedCategoryData.fabrics.forEach((fabric) => {
    //     all_fabric_total_amount =
    //       all_fabric_total_amount + fabric.fabric_total_amount;
    //   });

    //   parsedCategoryData.total_amount =
    //     all_fabric_total_amount +
    //     parseFloat(parsedCategoryData.labour_cost) +
    //     parseFloat(parsedCategoryData.delivery_charges) +
    //     parseFloat(parsedCategoryData.installation_charges);

    //   if (parsedCategoryData.include_gst) {
    //     parsedCategoryData.tax_amount =
    //       parsedCategoryData.total_amount * (parsedCategoryData.gst_rate / 100);
    //   } else {
    //     parsedCategoryData.tax_amount = 0;
    //   }

    //   parsedCategoryData.total_amount =
    //     parseFloat(parsedCategoryData.total_amount) +
    //     parseFloat(parsedCategoryData.tax_amount);

    //   if (parsedCategoryData.isOverallDiscount) {
    //     if (parsedCategoryData.discount_type === "flat") {
    //       parsedCategoryData.discount_amount = parseFloat(
    //         parsedCategoryData.discount_on_product
    //       );
    //       parsedCategoryData.total_amount =
    //         parseFloat(parsedCategoryData.total_amount) -
    //         parseFloat(parsedCategoryData.discount_amount);
    //     } else if (parsedCategoryData.discount_type === "percentage") {
    //       parsedCategoryData.discount_amount =
    //         (parseFloat(parsedCategoryData.total_amount) *
    //           parseFloat(parsedCategoryData.discount_on_product)) /
    //         100;
    //       parsedCategoryData.total_amount =
    //         parseFloat(parsedCategoryData.total_amount) -
    //         parseFloat(parsedCategoryData.discount_amount);
    //     }
    //   }
    // }

    // calculation for flooring
    // if (parsedCategoryData.category_type === "Flooring") {
    //   parsedCategoryData.sqft =
    //     (parseFloat(parsedCategoryData.height) *
    //       parseFloat(parsedCategoryData.width)) /
    //     144;

    //   //catalog calculation
    //   parsedCategoryData.catalogs.forEach((catalog) => {
    //     catalog.rate =
    //       parseFloat(catalog.price) * parseFloat(parsedCategoryData.sqft);
    //   });

    //   let all_catalog_total_amount = 0;
    //   parsedCategoryData.catalogs.forEach((catalog) => {
    //     all_catalog_total_amount = all_catalog_total_amount + catalog.rate;
    //   });

    //   //misc calculation
    //   parsedCategoryData.misc_items.forEach((misc_item) => {
    //     misc_item.total_rate =
    //       parseFloat(misc_item.rate) * Number(misc_item.quantity);
    //   });

    //   let all_misc_total_amount = 0;
    //   parsedCategoryData.misc_items.forEach((misc_item) => {
    //     all_misc_total_amount = all_misc_total_amount + misc_item.total_rate;
    //   });

    //   parsedCategoryData.installation_charges =
    //     parseFloat(parsedCategoryData.installation_rate) *
    //     parseFloat(parsedCategoryData.sqft);

    //   parsedCategoryData.total_amount =
    //     all_catalog_total_amount +
    //     all_misc_total_amount +
    //     parseFloat(parsedCategoryData.installation_charges) +
    //     parseFloat(parsedCategoryData.delivery_charges);

    //   if (parsedCategoryData.include_gst) {
    //     parsedCategoryData.tax_amount =
    //       parsedCategoryData.total_amount * (parsedCategoryData.gst_rate / 100);
    //   } else {
    //     parsedCategoryData.tax_amount = 0;
    //   }

    //   parsedCategoryData.total_amount =
    //     parseFloat(parsedCategoryData.total_amount) +
    //     parseFloat(parsedCategoryData.tax_amount);

    //   if (parsedCategoryData.isOverallDiscount) {
    //     if (parsedCategoryData.discount_type === "flat") {
    //       parsedCategoryData.discount_amount = parseFloat(
    //         parsedCategoryData.discount_on_product
    //       );
    //       parsedCategoryData.total_amount =
    //         parseFloat(parsedCategoryData.total_amount) -
    //         parseFloat(parsedCategoryData.discount_amount);
    //     } else if (parsedCategoryData.discount_type === "percentage") {
    //       parsedCategoryData.discount_amount =
    //         (parseFloat(parsedCategoryData.total_amount) *
    //           parseFloat(parsedCategoryData.discount_on_product)) /
    //         100;
    //       parsedCategoryData.total_amount =
    //         parseFloat(parsedCategoryData.total_amount) -
    //         parseFloat(parsedCategoryData.discount_amount);
    //     }
    //   }
    // }

    //calculation for wallpaper
    // if (parsedCategoryData.category_type === "Wallpaper") {
    //   parsedCategoryData.description.forEach((description) => {
    //     description.sqft =
    //       (parseFloat(description.width) * parseFloat(description.height)) /
    //       144;

    //     description.number_of_rolls = parseFloat(description.sqft) / 55;
    //   });

    //   let all_number_of_rolls = 0;
    //   parsedCategoryData.description.forEach((description) => {
    //     all_number_of_rolls = all_number_of_rolls + description.number_of_rolls;
    //   });

    //   // upper round off all_number_of_rolls
    //   all_number_of_rolls = (Math.floor(all_number_of_rolls * 10) + 1) / 10;

    //   //product calculation
    //   parsedCategoryData.products.forEach((product) => {
    //     product.total_rate = parseFloat(product.rate) * Number(product.roll);
    //   });

    //   let all_product_total_rate = 0;
    //   parsedCategoryData.products.forEach((product) => {
    //     all_product_total_rate = all_product_total_rate + product.total_rate;
    //   });

    //   parsedCategoryData.installation_charges =
    //     parseFloat(parsedCategoryData.installation_rate_per_roll) *
    //     all_number_of_rolls;

    //   parsedCategoryData.total_amount =
    //     all_product_total_rate +
    //     parseFloat(parsedCategoryData.delivery_charges) +
    //     parseFloat(parsedCategoryData.installation_charges);

    //   if (parsedCategoryData.include_gst) {
    //     parsedCategoryData.tax_amount =
    //       parsedCategoryData.total_amount * (parsedCategoryData.gst_rate / 100);
    //   } else {
    //     parsedCategoryData.tax_amount = 0;
    //   }

    //   parsedCategoryData.total_amount =
    //     parseFloat(parsedCategoryData.total_amount) +
    //     parseFloat(parsedCategoryData.tax_amount);

    //   if (parsedCategoryData.isOverallDiscount) {
    //     if (parsedCategoryData.discount_type === "flat") {
    //       parsedCategoryData.discount_amount = parseFloat(
    //         parsedCategoryData.discount_on_product
    //       );
    //       parsedCategoryData.total_amount =
    //         parseFloat(parsedCategoryData.total_amount) -
    //         parseFloat(parsedCategoryData.discount_amount);
    //     } else if (parsedCategoryData.discount_type === "percentage") {
    //       parsedCategoryData.discount_amount =
    //         (parseFloat(parsedCategoryData.total_amount) *
    //           parseFloat(parsedCategoryData.discount_on_product)) /
    //         100;
    //       parsedCategoryData.total_amount =
    //         parseFloat(parsedCategoryData.total_amount) -
    //         parseFloat(parsedCategoryData.discount_amount);
    //     }
    //   }
    // }

    // calculation for curtains

    // if (parsedCategoryData.category_type === "Curtains") {
    //   parsedCategoryData.total_parts =
    //     parseFloat(parsedCategoryData.width) / 21;

    //   //channel
    //   parsedCategoryData.channel_len =
    //     parseFloat(parsedCategoryData.width) / 12;
    //   parsedCategoryData.total_channel_cost =
    //     parseFloat(parsedCategoryData.channel_len) *
    //     parseFloat(parsedCategoryData.channel_cost);

    //   //labour
    //   parsedCategoryData.labour_cost =
    //     parseFloat(parsedCategoryData.labour_rate) *
    //     parseFloat(parsedCategoryData.total_parts);

    //   //fabric
    //   parsedCategoryData.fabrics.forEach((fabric) => {
    //     fabric.total_rate = parseFloat(fabric.rate) * Number(fabric.quantity);

    //     if (!fabric.isDiscount) {
    //       fabric.total_amount = fabric.total_rate;
    //     } else {
    //       if (fabric.fabric_discount_type === "flat") {
    //         fabric.fabric_discount_amount = parseFloat(
    //           fabric.fabric_discount_on_product
    //         );
    //         fabric.total_amount =
    //           fabric.total_rate - fabric.fabric_discount_amount;
    //       } else if (fabric.fabric_discount_type === "percentage") {
    //         fabric.fabric_discount_amount =
    //           (fabric.total_rate * fabric.fabric_discount_on_product) / 100;
    //         fabric.total_amount =
    //           fabric.total_rate - fabric.fabric_discount_amount;
    //       }
    //     }

    //     fabric.cloth = (parseFloat(parsedCategoryData.height) + 12) / 39.5;
    //     fabric.cloth = (Math.floor(fabric.cloth * 10) + 1) / 10;

    //     fabric.total_cloth =
    //       parseFloat(parsedCategoryData.total_parts) * fabric.cloth;
    //     fabric.total_cloth_cost = fabric.total_cloth * fabric.cloth_cost;

    //     //astor calculation
    //     fabric.astor = (parseFloat(parsedCategoryData.height) + 12) / 39.5;
    //     fabric.astor = (Math.floor(fabric.astor * 10) + 1) / 10;

    //     fabric.total_astor =
    //       parseFloat(parsedCategoryData.total_parts) * fabric.astor;
    //     fabric.total_astor_cost = fabric.total_astor * fabric.astor_cost;
    //   });

    //   let all_fabric_total_amount = 0;
    //   parsedCategoryData.fabrics.forEach((fabric) => {
    //     all_fabric_total_amount =
    //       all_fabric_total_amount +
    //       fabric.total_amount +
    //       fabric.total_cloth_cost +
    //       fabric.total_astor_cost;
    //   });

    //   parsedCategoryData.total_amount =
    //     all_fabric_total_amount +
    //     parsedCategoryData.delivery_charges +
    //     parsedCategoryData.total_channel_cost +
    //     parsedCategoryData.labour_cost;

    //   if (parsedCategoryData.include_gst) {
    //     parsedCategoryData.tax_amount =
    //       parsedCategoryData.total_amount * (parsedCategoryData.gst_rate / 100);
    //   } else {
    //     parsedCategoryData.tax_amount = 0;
    //   }

    //   parsedCategoryData.total_amount =
    //     parseFloat(parsedCategoryData.total_amount) +
    //     parseFloat(parsedCategoryData.tax_amount);

    //   if (parsedCategoryData.isOverallDiscount) {
    //     if (parsedCategoryData.discount_type === "flat") {
    //       parsedCategoryData.discount_amount = parseFloat(
    //         parsedCategoryData.discount_on_product
    //       );
    //       parsedCategoryData.total_amount =
    //         parseFloat(parsedCategoryData.total_amount) -
    //         parseFloat(parsedCategoryData.discount_amount);
    //     } else if (parsedCategoryData.discount_type === "percentage") {
    //       parsedCategoryData.discount_amount =
    //         (parseFloat(parsedCategoryData.total_amount) *
    //           parseFloat(parsedCategoryData.discount_on_product)) /
    //         100;
    //       parsedCategoryData.total_amount =
    //         parseFloat(parsedCategoryData.total_amount) -
    //         parseFloat(parsedCategoryData.discount_amount);
    //     }
    //   }
    // }

    // calculations for sofa
    // if (parsedCategoryData.category_type === "Sofa") {
    //   //sofa rate
    //   parsedCategoryData.total_rate =
    //     parseFloat(parsedCategoryData.rate_per_seater) *
    //     parseFloat(parsedCategoryData.seater_count);

    //   // fabric rate
    //   parsedCategoryData.fabrics.forEach((fabric) => {
    //     fabric.total_rate = parseFloat(fabric.rate) * Number(fabric.quantity);

    //     if (!fabric.isDiscount) {
    //       fabric.total_amount = fabric.total_rate;
    //     } else {
    //       if (fabric.fabric_discount_type === "flat") {
    //         fabric.fabric_discount_amount = parseFloat(
    //           fabric.fabric_discount_on_product
    //         );
    //         fabric.total_amount =
    //           fabric.total_rate - fabric.fabric_discount_amount;
    //       } else if (fabric.fabric_discount_type === "percentage") {
    //         fabric.fabric_discount_amount =
    //           (fabric.total_rate * fabric.fabric_discount_on_product) / 100;
    //         fabric.total_amount =
    //           fabric.total_rate - fabric.fabric_discount_amount;
    //       }
    //     }
    //   });

    //   let all_fabric_total_amount = 0;
    //   parsedCategoryData.fabrics.forEach((fabric) => {
    //     all_fabric_total_amount = all_fabric_total_amount + fabric.total_amount;
    //   });

    //   //misc_items calculation

    //   parsedCategoryData.misc_items.forEach((misc_item) => {
    //     misc_item.total_rate =
    //       parseFloat(misc_item.rate) * Number(misc_item.quantity);
    //   });

    //   let all_misc_total_amount = 0;
    //   parsedCategoryData.misc_items.forEach((misc_item) => {
    //     all_misc_total_amount = all_misc_total_amount + misc_item.total_rate;
    //   });

    //   parsedCategoryData.total_amount =
    //     parsedCategoryData.total_rate +
    //     all_fabric_total_amount +
    //     all_misc_total_amount +
    //     parsedCategoryData.delivery_charges +
    //     parsedCategoryData.labour_charges;

    //   if (parsedCategoryData.include_gst) {
    //     parsedCategoryData.tax_amount =
    //       parsedCategoryData.total_amount * (parsedCategoryData.gst_rate / 100);
    //   } else {
    //     parsedCategoryData.tax_amount = 0;
    //   }

    //   parsedCategoryData.total_amount =
    //     parseFloat(parsedCategoryData.total_amount) +
    //     parseFloat(parsedCategoryData.tax_amount);

    //   if (parsedCategoryData.isOverallDiscount) {
    //     if (parsedCategoryData.discount_type === "flat") {
    //       parsedCategoryData.discount_amount = parseFloat(
    //         parsedCategoryData.discount_on_product
    //       );
    //       parsedCategoryData.total_amount =
    //         parseFloat(parsedCategoryData.total_amount) -
    //         parseFloat(parsedCategoryData.discount_amount);
    //     } else if (parsedCategoryData.discount_type === "percentage") {
    //       parsedCategoryData.discount_amount =
    //         (parseFloat(parsedCategoryData.total_amount) *
    //           parseFloat(parsedCategoryData.discount_on_product)) /
    //         100;
    //       parsedCategoryData.total_amount =
    //         parseFloat(parsedCategoryData.total_amount) -
    //         parseFloat(parsedCategoryData.discount_amount);
    //     }
    //   }
    // }

    // calculations for Head Boards
    // if (parsedCategoryData.category_type === "Head Boards") {
    //   parsedCategoryData.sqft =
    //     (parseFloat(parsedCategoryData.width) *
    //       parseFloat(parsedCategoryData.height)) /
    //     144;

    //   parsedCategoryData.total_rate =
    //     parseFloat(parsedCategoryData.rate_per_sqft) * parsedCategoryData.sqft;

    //   parsedCategoryData.fabrics.forEach((fabric) => {
    //     fabric.total_rate = parseFloat(fabric.rate) * Number(fabric.quantity);

    //     if (!fabric.isDiscount) {
    //       fabric.total_amount = fabric.total_rate;
    //     } else {
    //       if (fabric.fabric_discount_type === "flat") {
    //         fabric.fabric_discount_amount = parseFloat(
    //           fabric.fabric_discount_on_product
    //         );
    //         fabric.total_amount =
    //           fabric.total_rate - fabric.fabric_discount_amount;
    //       } else if (fabric.fabric_discount_type === "percentage") {
    //         fabric.fabric_discount_amount =
    //           (fabric.total_rate * fabric.fabric_discount_on_product) / 100;
    //         fabric.total_amount =
    //           fabric.total_rate - fabric.fabric_discount_amount;
    //       }
    //     }
    //   });

    //   let all_fabric_total_amount = 0;
    //   parsedCategoryData.fabrics.forEach((fabric) => {
    //     all_fabric_total_amount = all_fabric_total_amount + fabric.total_amount;
    //   });

    //   parsedCategoryData.misc_items.forEach((misc_item) => {
    //     misc_item.total_rate =
    //       parseFloat(misc_item.rate) * Number(misc_item.quantity);
    //   });

    //   let all_misc_total_amount = 0;

    //   parsedCategoryData.misc_items.forEach((misc_item) => {
    //     all_misc_total_amount = all_misc_total_amount + misc_item.total_rate;
    //   });

    //   parsedCategoryData.total_amount =
    //     parsedCategoryData.total_rate +
    //     all_fabric_total_amount +
    //     all_misc_total_amount +
    //     parsedCategoryData.delivery_charges +
    //     parsedCategoryData.other_charges;

    //   if (parsedCategoryData.include_gst) {
    //     parsedCategoryData.tax_amount =
    //       parsedCategoryData.total_amount * (parsedCategoryData.gst_rate / 100);
    //   } else {
    //     parsedCategoryData.tax_amount = 0;
    //   }

    //   parsedCategoryData.total_amount =
    //     parseFloat(parsedCategoryData.total_amount) +
    //     parseFloat(parsedCategoryData.tax_amount);

    //   if (parsedCategoryData.isOverallDiscount) {
    //     if (parsedCategoryData.discount_type === "flat") {
    //       parsedCategoryData.discount_amount = parseFloat(
    //         parsedCategoryData.discount_on_product
    //       );
    //       parsedCategoryData.total_amount =
    //         parseFloat(parsedCategoryData.total_amount) -
    //         parseFloat(parsedCategoryData.discount_amount);
    //     } else if (parsedCategoryData.discount_type === "percentage") {
    //       parsedCategoryData.discount_amount =
    //         (parseFloat(parsedCategoryData.total_amount) *
    //           parseFloat(parsedCategoryData.discount_on_product)) /
    //         100;
    //       parsedCategoryData.total_amount =
    //         parseFloat(parsedCategoryData.total_amount) -
    //         parseFloat(parsedCategoryData.discount_amount);
    //     }
    //   }
    // }

    // //calculations for chair
    // if (parsedCategoryData.category_type === "Chair") {
    //   parsedCategoryData.total_rate =
    //     parseFloat(parsedCategoryData.rate) *
    //     Number(parsedCategoryData.quantity);
    //   parsedCategoryData.fabrics.forEach((fabric) => {
    //     // Default to 0 if missing
    //     fabric.total_rate = parseFloat(fabric.rate) * Number(fabric.quantity);
    //     if (!fabric.isDiscount) {
    //       fabric.total_amount = fabric.total_rate || 0;
    //     } else {
    //       if (fabric.fabric_discount_type === "flat") {
    //         console.log("flat");
    //         fabric.fabric_discount_amount = parseFloat(
    //           fabric.fabric_discount_on_product || 0
    //         );
    //         fabric.total_amount =
    //           (fabric.total_rate || 0) - (fabric.fabric_discount_amount || 0);
    //       } else if (fabric.fabric_discount_type === "percentage") {
    //         fabric.fabric_discount_amount =
    //           ((fabric.total_rate || 0) *
    //             (fabric.fabric_discount_on_product || 0)) /
    //           100;
    //         fabric.total_amount =
    //           (fabric.total_rate || 0) - (fabric.fabric_discount_amount || 0);
    //       }
    //     }

    //     // Ensure no NaN sneaks in
    //     if (isNaN(fabric.total_amount)) {
    //       fabric.total_amount = 0;
    //     }
    //   });

    //   let all_fabric_total_amount = 0;
    //   parsedCategoryData.fabrics.forEach((fabric) => {
    //     all_fabric_total_amount = all_fabric_total_amount + fabric.total_amount;
    //   });
    //   console.log("parsedCategory.total_rate", parsedCategoryData.total_rate);
    //   console.log("all_fabric_total_amount", all_fabric_total_amount);
    //   console.log(
    //     "parsedCategoryData.delivery_charges",
    //     parsedCategoryData.delivery_charges
    //   );
    //   // console.log("parsedCategoryData.installation_charges", parsedCategoryData.installation_charges);

    //   parsedCategoryData.total_amount =
    //     parsedCategoryData.total_rate +
    //     all_fabric_total_amount +
    //     parsedCategoryData.delivery_charges +
    //     parsedCategoryData.other_charges;

    //   if (parsedCategoryData.include_gst) {
    //     parsedCategoryData.tax_amount =
    //       parsedCategoryData.total_amount * (parsedCategoryData.gst_rate / 100);
    //   } else {
    //     parsedCategoryData.tax_amount = 0;
    //   }

    //   parsedCategoryData.total_amount =
    //     parseFloat(parsedCategoryData.total_amount || 0) +
    //     parseFloat(parsedCategoryData.tax_amount || 0);

    //   if (parsedCategoryData.isOverallDiscount) {
    //     if (parsedCategoryData.discount_type === "flat") {
    //       parsedCategoryData.discount_amount = parseFloat(
    //         parsedCategoryData.discount_on_product || 0
    //       );
    //       parsedCategoryData.total_amount =
    //         parseFloat(parsedCategoryData.total_amount || 0) -
    //         parseFloat(parsedCategoryData.discount_amount || 0);
    //     } else if (parsedCategoryData.discount_type === "percentage") {
    //       parsedCategoryData.discount_amount =
    //         (parseFloat(parsedCategoryData.total_amount || 0) *
    //           parseFloat(parsedCategoryData.discount_on_product || 0)) /
    //         100;
    //       parsedCategoryData.total_amount =
    //         parseFloat(parsedCategoryData.total_amount || 0) -
    //         parseFloat(parsedCategoryData.discount_amount || 0);
    //     }
    //   }
    // }
    // console.log("parsedCategoryData", parsedCategoryData);

    //calculation for panels
    // if (parsedCategoryData.category_type === "Panels") {
    //   parsedCategoryData.total_rate =
    //     parseFloat(parsedCategoryData.rate) *
    //     Number(parsedCategoryData.quantity);

    //   parsedCategoryData.fabrics.forEach((fabric) => {
    //     fabric.total_rate = parseFloat(fabric.rate) * Number(fabric.quantity);

    //     if (!fabric.isDiscount) {
    //       fabric.total_amount = fabric.total_rate;
    //     } else {
    //       if (fabric.fabric_discount_type === "flat") {
    //         fabric.fabric_discount_amount = parseFloat(
    //           fabric.fabric_discount_on_product
    //         );
    //         fabric.total_amount =
    //           fabric.total_rate - fabric.fabric_discount_amount;
    //       } else if (fabric.fabric_discount_type === "percentage") {
    //         fabric.fabric_discount_amount =
    //           (fabric.total_rate * fabric.fabric_discount_on_product) / 100;
    //         fabric.total_amount =
    //           fabric.total_rate - fabric.fabric_discount_amount;
    //       }
    //     }
    //   });

    //   let all_fabric_total_amount = 0;
    //   parsedCategoryData.fabrics.forEach((fabric) => {
    //     all_fabric_total_amount = all_fabric_total_amount + fabric.total_amount;
    //   });

    //   parsedCategoryData.total_amount =
    //     parsedCategoryData.total_rate +
    //     all_fabric_total_amount +
    //     parsedCategoryData.delivery_charges +
    //     parsedCategoryData.installation_charges;

    //   if (parsedCategoryData.include_gst) {
    //     parsedCategoryData.tax_amount =
    //       parsedCategoryData.total_amount * (parsedCategoryData.gst_rate / 100);
    //   } else {
    //     parsedCategoryData.tax_amount = 0;
    //   }

    //   parsedCategoryData.total_amount =
    //     parseFloat(parsedCategoryData.total_amount) +
    //     parseFloat(parsedCategoryData.tax_amount);

    //   if (parsedCategoryData.isOverallDiscount) {
    //     if (parsedCategoryData.discount_type === "flat") {
    //       parsedCategoryData.discount_amount = parseFloat(
    //         parsedCategoryData.discount_on_product
    //       );
    //       parsedCategoryData.total_amount =
    //         parseFloat(parsedCategoryData.total_amount) -
    //         parseFloat(parsedCategoryData.discount_amount);
    //     } else if (parsedCategoryData.discount_type === "percentage") {
    //       parsedCategoryData.discount_amount =
    //         (parseFloat(parsedCategoryData.total_amount) *
    //           parseFloat(parsedCategoryData.discount_on_product)) /
    //         100;
    //       parsedCategoryData.total_amount =
    //         parseFloat(parsedCategoryData.total_amount) -
    //         parseFloat(parsedCategoryData.discount_amount);
    //     }
    //   }
    // }

    // Determine the correct discriminator schema for the category type
    // This is crucial for Mongoose to understand the structure of the subdocument
    const categoryDataPath = QuotationModel.schema
      .path("rooms")
      .schema.path("category_data");
    const discriminatorModel =
      categoryDataPath.caster.discriminators?.[category_type];

    if (!discriminatorModel) {
      res.status(400);
      throw new Error(
        `Discriminator schema not found for category_type: "${category_type}". Please check your model definitions.`
      );
    }

    if (category_data_item_id) {
      // Case A: Updating an existing category_data item
      targetCategoryItem = targetRoom.category_data.id(category_data_item_id);
      if (!targetCategoryItem) {
        res.status(404);
        throw new Error(
          `Category data item with ID '${category_data_item_id}' not found in room '${targetRoom.room_name}'.`
        );
      }
      // console.log(
      //   `Updating existing category data item with ID: ${category_data_item_id}`
      // );

      // Apply all incoming data (including nested objects/arrays/photos) to the existing Mongoose subdocument
      await applyIncomingData(
        targetCategoryItem,
        parsedCategoryData,
        discriminatorModel.schema
      );
    } else if (
      category_data_item_id === "" ||
      category_data_item_id === null ||
      category_data_item_id === undefined
    ) {
      // Case B: Adding a new category_data item to the room
      // Create a new instance of the discriminator model
      targetCategoryItem = new discriminatorModel({}); // Create an empty instance first
      targetRoom.category_data.push(targetCategoryItem); // Push it to the array

      // Then apply all incoming data to the newly created subdocument
      await applyIncomingData(
        targetCategoryItem,
        parsedCategoryData,
        discriminatorModel.schema
      );

      // console.log(
      //   `Adding new category data item to room: ${targetRoom.room_name}`
      // );
    }
  } else {
    // console.log(
    //   "No room-specific category_id or category_data provided. Skipping category item updates."
    // );
  }

  // 4. Save the quotation document (this will save all remaining changes)
  await quotation.save();

  //if invoice created of the quotation then update the invoice
  if (quotation.isInvoiced) {
    let total = quotation.rooms.reduce((acc, room) => {
      return (
        acc +
        room.category_data.reduce(
          (catAcc, category) => catAcc + (category.total_amount || 0),
          0
        )
      );
    }, 0);

    quotation.final_total_amount = total;
    await quotation.save();

    const invoice = await InvoiceModel.findOne({
      quotation_id: quotation._id,
      isDeleted: false,
    });
    if (invoice) {
      invoice.payment_history.push({
        date: Date.now(),
        subject: "Quotation Updated",
        amount:
          total > invoice.total_amount
            ? total - invoice.total_amount
            : invoice.total_amount - total,
      });
      invoice.total_amount = total;
      await invoice.save();
    }
  }
  const responseData = {
    success: true,
    message: "Quotation updated successfully.", // Default message
    quotation_id: quotation._id,
  };

  // Check if a category item was the primary subject of the update
  if (targetCategoryItem) {
    // 1. Get the category_id from the item that was just updated.
    const targetCategoryId = targetCategoryItem.category_id.toString();

    const roomItemsOfCategory = targetRoom.category_data
      .filter(
        (item) =>
          item.category_id && item.category_id.toString() === targetCategoryId
      )
      .map((item) => item.toObject()); // Convert each found item to a clean object

    // 3. Build the specific response with the filtered list for that room
    responseData.message = `Data for category ${targetCategoryId} in room '${targetRoom.room_name}' updated successfully.`;
    responseData.room_id = targetRoom._id;
    responseData.category_id = targetCategoryId;
    responseData.category_items = roomItemsOfCategory; // The array of matching items from this room only
    responseData.reference_name = reference_name;
    responseData.reference_phone = reference_phone;
    responseData.contact_person_name = contact_person_name;
    responseData.contact_phone = contact_phone;
    responseData.delivery_date = delivery_date;
    responseData.delivery_address = delivery_address;
    responseData.delivery_address_option = delivery_address_option;
    responseData.timeZone = timeZone;
  } else if (targetRoom) {
    // If only a room was targeted but not a specific item
    responseData.room_id = targetRoom._id;
  }

  res.status(200).json(responseData);
});

/**
 * @desc change room name
 * @route PUT /api/v1/quotation/change-room-name/:quotationid/:roomid
 * @access Private
 */

export const changeRoomName = asyncHandler(async (req, res) => {
  const { quotation_id, room_id } = req.params;
  const { room_name } = req.body;

  const quotation = await QuotationModel.findOne({
    _id: quotation_id,
    isDeleted: false,
  });
  if (!quotation) {
    res.status(400);
    throw new Error("Quotation not found");
  }

  if (quotation.isOpen === false) {
    res.status(400);
    throw new Error("Quotation is closed. You cannot change the room name");
  }

  if (quotation.isInvoiced) {
    res.status(400);
    throw new Error("Quotation is invoiced. You cannot change the room name");
  }

  const room = quotation.rooms.id(room_id);
  if (!room) {
    res.status(400);
    throw new Error("Room not found");
  }

  room.room_name = room_name;
  await quotation.save();
  res.status(200).json({
    success: true,
    message: "Room name updated successfully",
    quotation_id: quotation?._id,
    room_id: room_id,
    updatedQuotation: quotation, // Send the full updated quotation back
  });
});

/**
 * @desc quotation overview
 * @route GET /api/v1/overview/:quotation_id
 * @access Private
 */

// export const getQuotationOverview = asyncHandler(async (req, res) => {
//   const { quotation_id } = req.params;

//   const quotation = await QuotationModel.findOne({
//     _id: quotation_id,
//     isDeleted: false,
//   });

//   if (!quotation) {
//     res.status(404);
//     throw new Error("Quotation not found.");
//   }

//   // const data = await QuotationModel.aggregate([
//   //   // 1. Match the specific quotation document.
//   //   {
//   //     $match: {
//   //       _id: new mongoose.Types.ObjectId(quotation_id),
//   //       isDeleted: false,
//   //     },
//   //   },

//   //   // 2. Use $facet to run two independent aggregation pipelines in parallel.
//   //   {
//   //     $facet: {
//   //       // Pipeline 1: Generate the category-wise overview.
//   //       overview: [
//   //         { $unwind: "$rooms" },
//   //         { $unwind: "$rooms.category_data" },
//   //         {
//   //           $group: {
//   //             _id: "$rooms.category_data.category_type",
//   //             rooms_present_in: { $addToSet: "$rooms._id" },
//   //             total_quantity: { $sum: 1 },
//   //             total_installation_charge: {
//   //               $sum: "$rooms.category_data.installation_charges",
//   //             },
//   //             total_delivery_charge: {
//   //               $sum: "$rooms.category_data.delivery_charges",
//   //             },
//   //             total_amount: { $sum: "$rooms.category_data.total_amount" },
//   //           },
//   //         },
//   //         {
//   //           $project: {
//   //             _id: 0,
//   //             category: "$_id",
//   //             total_rooms: { $size: "$rooms_present_in" },
//   //             total_quantity: 1,
//   //             total_installation_charge: 1,
//   //             total_delivery_charge: 1,
//   //             total_amount: 1,
//   //           },
//   //         },
//   //       ],

//   //       // Pipeline 2: Fetch the top-level quotation and customer details.
//   //       details: [
//   //         {
//   //           $lookup: {
//   //             from: "customers",
//   //             localField: "customer_id",
//   //             foreignField: "_id",
//   //             as: "customer_doc", // Use a different name to avoid confusion
//   //           },
//   //         },
//   //         {
//   //           $lookup: {
//   //             from: "customers",
//   //             localField: "reference_name",
//   //             foreignField: "_id",
//   //             as: "reference_doc",
//   //           },
//   //         },
//   //         {
//   //           $lookup: {
//   //             from: "customers",
//   //             localField: "contact_person_name",
//   //             foreignField: "_id",
//   //             as: "contact_person_doc",
//   //           },
//   //         },
//   //         // Deconstruct the lookup arrays into objects
//   //         {
//   //           $unwind: {
//   //             path: "$customer_doc",
//   //             preserveNullAndEmptyArrays: true,
//   //           },
//   //         },
//   //         {
//   //           $unwind: {
//   //             path: "$reference_doc",
//   //             preserveNullAndEmptyArrays: true,
//   //           },
//   //         },
//   //         {
//   //           $unwind: {
//   //             path: "$contact_person_doc",
//   //             preserveNullAndEmptyArrays: true,
//   //           },
//   //         },
//   //         {
//   //           $lookup: {
//   //             from: "invoices",
//   //             localField: "_id", // quotation _id
//   //             foreignField: "quotation_id", // invoice.quotation_id
//   //             as: "invoice_doc",
//   //           },
//   //         },
//   //         {
//   //           $unwind: {
//   //             path: "$invoice_doc",
//   //             preserveNullAndEmptyArrays: true,
//   //           },
//   //         },

//   //         {
//   //           $project: {
//   //             _id: 0,
//   //             quotationId: 1,
//   //             delivery_address: 1,
//   //             isOpen: 1,
//   //             customer: {
//   //               // Create the customer object
//   //               name: "$customer_doc.full_name",
//   //               email: "$customer_doc.email",
//   //               phone: "$customer_doc.phone",
//   //             },
//   //             reference: {
//   //               // Create the reference object
//   //               name: "$reference_doc.full_name",
//   //               phone: "$reference_doc.phone",
//   //             },
//   //             contact_person: {
//   //               // Create the contact_person object
//   //               name: "$contact_person_doc.full_name",
//   //               phone: "$contact_person_doc.phone",
//   //             },
//   //             // ✅ Include invoice id only if quotation has invoice
//   //           },
//   //         },
//   //       ],
//   //       // Pipeline 3: Fetch the invoice details
//   //       invoice: [
//   //         {
//   //           $lookup: {
//   //             from: "invoices",
//   //             localField: "_id", // quotation _id
//   //             foreignField: "quotation_id", // invoice.quotation_id
//   //             as: "invoice_doc",
//   //           },
//   //         },
//   //         {
//   //           $unwind: {
//   //             path: "$invoice_doc",
//   //             preserveNullAndEmptyArrays: true,
//   //           },
//   //         },
//   //         {
//   //           $project: {
//   //             _id: 0,
//   //             invoice_no: {
//   //               $cond: [
//   //                 { $eq: ["$isInvoiced", true] }, // check quotation.invoice == true
//   //                 "$invoice_doc.invoice_no",
//   //                 null,
//   //               ],
//   //             },
//   //           },
//   //         },
//   //       ],
//   //     },
//   //   },

//   //   // 3. Combine the results.
//   //   {
//   //     $project: {
//   //       overview: "$overview",

//   //       details: "$details",
//   //       invoice: { $arrayElemAt: ["$invoice.invoice_no", 0] }, //
//   //     },
//   //   },
//   // ]);

//   const data = await QuotationModel.aggregate([
//     // 1. Match the specific quotation document.
//     {
//       $match: {
//         _id: new mongoose.Types.ObjectId(quotation_id),
//         isDeleted: false,
//       },
//     },

//     // 2. Run parallel pipelines
//     {
//       $facet: {
//         // Pipeline 1: Category-wise overview
//         overview: [
//           { $unwind: "$rooms" },
//           { $unwind: "$rooms.category_data" },
//           {
//             $group: {
//               _id: "$rooms.category_data.category_type",
//               rooms_present_in: { $addToSet: "$rooms._id" },
//               total_quantity: { $sum: 1 },
//               total_installation_charge: {
//                 $sum: "$rooms.category_data.installation_charges",
//               },
//               total_delivery_charge: {
//                 $sum: "$rooms.category_data.delivery_charges",
//               },
//               total_amount: { $sum: "$rooms.category_data.total_amount" },
//             },
//           },
//           {
//             $project: {
//               _id: 0,
//               category: "$_id",
//               total_rooms: { $size: "$rooms_present_in" },
//               total_quantity: 1,
//               total_installation_charge: 1,
//               total_delivery_charge: 1,
//               total_amount: 1,
//             },
//           },
//         ],

//         // Pipeline 2: Quotation + Customer + Reference + Contact Person
//         details: [
//           {
//             $lookup: {
//               from: "customers",
//               localField: "customer_id",
//               foreignField: "_id",
//               as: "customer_doc",
//             },
//           },
//           {
//             $lookup: {
//               from: "customers",
//               localField: "reference_name",
//               foreignField: "_id",
//               as: "reference_doc",
//             },
//           },
//           {
//             $lookup: {
//               from: "customers",
//               localField: "contact_person_name",
//               foreignField: "_id",
//               as: "contact_person_doc",
//             },
//           },
//           {
//             $unwind: {
//               path: "$customer_doc",
//               preserveNullAndEmptyArrays: true,
//             },
//           },
//           {
//             $unwind: {
//               path: "$reference_doc",
//               preserveNullAndEmptyArrays: true,
//             },
//           },
//           {
//             $unwind: {
//               path: "$contact_person_doc",
//               preserveNullAndEmptyArrays: true,
//             },
//           },
//           {
//             $project: {
//               _id: 0,
//               quotationId: "$quotationId",
//               delivery_address: 1,
//               isOpen: 1,
//               isInvoiced: 1,
//               customer: {
//                 name: "$customer_doc.full_name",
//                 email: "$customer_doc.email",
//                 phone: "$customer_doc.phone",
//               },
//               reference: {
//                 name: "$reference_doc.full_name",
//                 phone: "$reference_doc.phone",
//               },
//               contact_person: {
//                 name: "$contact_person_doc.full_name",
//                 phone: "$contact_person_doc.phone",
//               },
//             },
//           },
//         ],

//         // Pipeline 3: Invoice details (return full object)
//         invoice: [
//           {
//             $lookup: {
//               from: "invoices",
//               localField: "_id", // quotation _id
//               foreignField: "quotation_id",
//               as: "invoice_doc",
//             },
//           },
//           {
//             $unwind: { path: "$invoice_doc", preserveNullAndEmptyArrays: true },
//           },
//           {
//             $project: {
//               _id: 0,
//               invoice: {
//                 $cond: [
//                   { $eq: ["$isInvoiced", true] },
//                   {
//                     _id: "$invoice_doc._id",
//                     invoice_no: "$invoice_doc.invoice_no",
//                     due_date: "$invoice_doc.due_date",
//                     invoice_date: "$invoice_doc.invoice_date",
//                   },
//                   null,
//                 ],
//               },
//             },
//           },
//         ],
//       },
//     },

//     // 3. Flatten invoice array to single object
//     {
//       $project: {
//         overview: 1,
//         details: 1,
//         invoice: { $arrayElemAt: ["$invoice.invoice", 0] },
//       },
//     },
//   ]);

//   if (!data || data.length === 0) {
//     res.status(404);
//     throw new Error("No data found for this quotation.");
//   }

//   let responseData = {
//     overview: data[0].overview,
//     details: data[0].details[0],
//     invoice: data[0].invoice,
//   };
//   res.status(200).json({
//     success: true,
//     data: responseData,
//   });
// });

//--------------------------------------------------------------------------------

// export const getQuotationOverview = asyncHandler(async (req, res) => {
//   const { quotation_id } = req.params;

//   const quotation = await QuotationModel.findOne({
//     _id: quotation_id,
//     isDeleted: false,
//   }).lean();

//   if (!quotation) {
//     res.status(404);
//     throw new Error("Quotation not found");
//   }

//   const groupedData = {};

//   quotation.rooms?.forEach((room) => {
//     const roomName = room.room_name;

//     room.category_data?.forEach((cat) => {
//       const category = cat.category_type;

//       if (!groupedData[category]) {
//         groupedData[category] = [];
//       }

//       let roomGroup = groupedData[category].find(
//         (r) => r.room_name === roomName
//       );

//       if (!roomGroup) {
//         roomGroup = {
//           room_name: roomName,
//           items: [],
//           // initialize totals at room level
//           sub_total: 0,
//           total_channel_cost: 0,
//           discount_amount: 0,
//           delivery_charges: 0,
//           installation_charges: 0,
//           labour_cost: 0,
//           total_amount: 0,
//           tax_amount: 0,

//         };
//         groupedData[category].push(roomGroup);
//       }

//       //excluding fields
//       const {
//         _id,
//         createdAt,
//         updatedAt,
//         category_type,
//         unit,
//         brand,
//         type,
//         width,
//         height,
//         notes,
//         category_id,
//         ...restCat
//       } = cat;

//       const labour_cost = cat.labour_cost ?? cat.labour_charges ?? 0;

//       roomGroup.items.push({ ...restCat, labour_cost });

//       // update room totals
//       roomGroup.sub_total += restCat.sub_total ?? 0;
//       roomGroup.total_channel_cost += restCat.total_channel_cost ?? 0;
//       roomGroup.discount_amount += restCat.discount_amount ?? 0;
//       roomGroup.delivery_charges += restCat.delivery_charges ?? 0;
//       roomGroup.installation_charges += restCat.installation_charges ?? 0;
//       roomGroup.labour_cost += labour_cost;
//       roomGroup.total_amount += restCat.total_amount ?? 0;
//       roomGroup.tax_amount += restCat.tax_amount ?? 0;

//     });
//   });

//   // Convert groupedData object → array
//   const formattedData = Object.keys(groupedData).map((category) => {
//     const rooms = groupedData[category];

//     // calculate category totals
//     const categoryTotals = rooms.reduce(
//       (acc, room) => {
//         acc.sub_total += room.sub_total;
//         acc.total_channel_cost += room.total_channel_cost;
//         acc.discount_amount += room.discount_amount;
//         acc.delivery_charges += room.delivery_charges;
//         acc.installation_charges += room.installation_charges;
//         acc.labour_cost += room.labour_cost;
//         acc.total_amount += room.total_amount;
//         acc.tax_amount += room.tax_amount;
//         acc.category_count += room.items.length;
//         return acc;
//       },
//       {
//         sub_total: 0,
//         total_channel_cost: 0,
//         discount_amount: 0,
//         delivery_charges: 0,
//         installation_charges: 0,
//         labour_cost: 0,
//         total_amount: 0,
//         tax_amount: 0,
//         category_count: 0,
//       }
//     );

//     return {
//       category,
//       category_count: categoryTotals.category_count,
//       tax_amount: categoryTotals.tax_amount,

//       ...categoryTotals,
//       rooms,
//     };
//   });

//   const details = await QuotationModel.aggregate([
//     {
//       $match: {
//         _id: new mongoose.Types.ObjectId(quotation_id),
//       },
//     },
//     {
//       $lookup: {
//         from: "customers",
//         localField: "customer_id",
//         foreignField: "_id",
//         as: "customer_doc",
//       },
//     },
//     {
//       $unwind: {
//         path: "$customer_doc",
//         preserveNullAndEmptyArrays: true,
//       },
//     },
//     {
//       $project: {
//         _id: 0,
//         quotationId: "$quotationId",
//         delivery_address: 1,
//         isOpen: 1,
//         isInvoiced: 1,
//         customer: {
//           name: "$customer_doc.full_name",
//           email: "$customer_doc.email",
//           phone: "$customer_doc.phone",
//         },
//         reference: {
//           name: "$reference_name",
//           phone: "$reference_phone",
//         },
//         contact_person: {
//           name: "$contact_person_name",
//           phone: "$contact_phone",
//         },
//       },
//     },
//   ]);

//   const invoice = await QuotationModel.aggregate([
//     {
//       $match: {
//         _id: new mongoose.Types.ObjectId(quotation_id),
//         isDeleted: false,
//       },
//     },
//     {
//       $lookup: {
//         from: "invoices",
//         localField: "_id",
//         foreignField: "quotation_id",
//         as: "invoice_doc",
//       },
//     },
//     {
//       $unwind: {
//         path: "$invoice_doc",
//         preserveNullAndEmptyArrays: true,
//       },
//     },
//     {
//       $project: {
//         _id: 0,
//         invoice: {
//           $cond: [
//             { $eq: ["$isInvoiced", true] },
//             {
//               _id: "$invoice_doc._id",
//               invoice_no: "$invoice_doc.invoice_no",
//               due_date: "$invoice_doc.due_date",
//               invoice_date: "$invoice_doc.invoice_date",
//             },
//             null,
//           ],
//         },
//       },
//     },
//   ]);

//   const responseData = {
//     overview: formattedData,
//     details: details[0],
//     invoice: invoice[0].invoice,
//   };

//   res.status(200).json({
//     success: true,
//     data: responseData,
//   });
// });

//-------------------------------------------------------------------------

export const getQuotationOverview = asyncHandler(async (req, res) => {
  const { quotation_id } = req.params;

  const quotation = await QuotationModel.findOne({
    _id: quotation_id,
    isDeleted: false,
  }).lean();

  if (!quotation) {
    res.status(404);
    throw new Error("Quotation not found");
  }

  const groupedData = {};

  quotation.rooms?.forEach((room) => {
    const roomName = room.room_name;

    room.category_data?.forEach((cat) => {
      const category = cat.category_type;

      if (!groupedData[category]) {
        groupedData[category] = [];
      }

      let roomGroup = groupedData[category].find(
        (r) => r.room_name === roomName
      );

      if (!roomGroup) {
        roomGroup = {
          room_name: roomName,
          items: [],
          total_rate: 0,
          sub_total: 0,
          total_channel_cost: 0,
          discount_amount: 0,
          delivery_charges: 0,
          installation_charges: 0,
          labour_cost: 0,
          total_amount: 0,
          tax_amount: 0,
          other_charges: 0,
        };
        groupedData[category].push(roomGroup);
      }

      // excluding unwanted fields
      const {
        _id,
        createdAt,
        updatedAt,
        category_type,
        unit,
        brand,
        type,
        width,
        height,
        notes,
        category_id,
        ...restCat
      } = cat;

      const labour_cost = cat.labour_cost ?? cat.labour_charges ?? 0;

      roomGroup.items.push({ ...restCat, labour_cost });

      // update room totals
      roomGroup.total_rate += restCat.total_rate ?? 0;
      roomGroup.sub_total += restCat.sub_total ?? 0;
      roomGroup.total_channel_cost += restCat.total_channel_cost ?? 0;
      roomGroup.discount_amount += restCat.discount_amount ?? 0;
      roomGroup.delivery_charges += restCat.delivery_charges ?? 0;
      roomGroup.installation_charges += restCat.installation_charges ?? 0;
      roomGroup.labour_cost += labour_cost;
      roomGroup.total_amount += restCat.total_amount ?? 0;
      roomGroup.tax_amount += restCat.tax_amount ?? 0;
      roomGroup.other_charges += restCat.other_charges ?? 0;
    });
  });

  // Convert groupedData object → array
  const formattedData = Object.keys(groupedData).map((category) => {
    const rooms = groupedData[category];

    // calculate category totals
    const categoryTotals = rooms.reduce(
      (acc, room) => {
        acc.total_rate += room.total_rate;
        acc.sub_total += room.sub_total;
        acc.total_channel_cost += room.total_channel_cost;
        acc.discount_amount += room.discount_amount;
        acc.delivery_charges += room.delivery_charges;
        acc.installation_charges += room.installation_charges;
        acc.labour_cost += room.labour_cost;
        acc.total_amount += room.total_amount;
        acc.tax_amount += room.tax_amount;
        acc.other_charges += room.other_charges;
        acc.category_count += room.items.length;
        return acc;
      },
      {
        total_rate: 0,
        sub_total: 0,
        total_channel_cost: 0,
        discount_amount: 0,
        delivery_charges: 0,
        installation_charges: 0,
        labour_cost: 0,
        total_amount: 0,
        tax_amount: 0,
        other_charges: 0,
        category_count: 0,
      }
    );

    return {
      category,
      ...categoryTotals,
      rooms,
    };
  });

  // 🔹 Apply your formatter here
  const overview = quotationAndInvoiceFormatData(formattedData);

  // fetch details
  const details = await QuotationModel.aggregate([
    {
      $match: {
        _id: new mongoose.Types.ObjectId(quotation_id),
      },
    },
    {
      $lookup: {
        from: "customers",
        localField: "customer_id",
        foreignField: "_id",
        as: "customer_doc",
      },
    },
    { $unwind: { path: "$customer_doc", preserveNullAndEmptyArrays: true } },
    {
      $project: {
        _id: 0,
        quotationId: "$quotationId",
        delivery_address: 1,
        isOpen: 1,
        isInvoiced: 1,
        customer: {
          name: "$customer_doc.full_name",
          email: "$customer_doc.email",
          phone: "$customer_doc.phone",
        },
        reference: {
          name: "$reference_name",
          phone: "$reference_phone",
        },
        contact_person: {
          name: "$contact_person_name",
          phone: "$contact_phone",
        },
      },
    },
  ]);

  // fetch invoice if exists
  const invoice = await QuotationModel.aggregate([
    {
      $match: {
        _id: new mongoose.Types.ObjectId(quotation_id),
        isDeleted: false,
      },
    },
    {
      $lookup: {
        from: "invoices",
        localField: "_id",
        foreignField: "quotation_id",
        as: "invoice_doc",
      },
    },
    { $unwind: { path: "$invoice_doc", preserveNullAndEmptyArrays: true } },
    {
      $project: {
        _id: 0,
        invoice: {
          $cond: [
            { $eq: ["$isInvoiced", true] },
            {
              _id: "$invoice_doc._id",
              invoice_no: "$invoice_doc.invoice_no",
              due_date: "$invoice_doc.due_date",
              invoice_date: "$invoice_doc.invoice_date",
            },
            null,
          ],
        },
      },
    },
  ]);

  res.status(200).json({
    success: true,
    data: {
      overview, // 👈 this is now in your nested structured format
      details: details[0],
      invoice: invoice[0]?.invoice || null,
    },
  });
});
