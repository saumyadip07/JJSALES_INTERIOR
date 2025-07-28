//----------------------------------------------------------------------------------------------
// Full working code
import asyncHandler from "express-async-handler";
import QuotationModel from "../models/quotation.model.js";
import CategoryModel from "../models/category.model.js";
import {
  uploadToCloudinary,
  deleteFromCloudinary,
} from "../utils/uploadToCloudinary.js";

import mongoose from "mongoose";

// Helper function for photo upload (keep this as is from your original code)
async function handlePhotoUpload(file, folderName) {
  // console.log("handlePhotoUpload: Processing file for folder:", folderName);
  // console.log("handlePhotoUpload File buffer size:", file.buffer?.length);
  if (file && file.buffer) {
    try {
      // console.log("handlePhotoUpload: Attempting Cloudinary upload...");
      const uploadResult = await uploadToCloudinary(file.buffer, folderName);
      // console.log("handlePhotoUpload: Cloudinary upload result:", uploadResult);
      if (!uploadResult || !uploadResult.secure_url) {
        console.error(
          "handlePhotoUpload: Cloudinary upload failed: Missing secure_url or result is null.",
          uploadResult
        );
        throw new Error("Cloudinary upload failed: Missing secure_url.");
      }

      return {
        url: uploadResult.secure_url,
        public_id: uploadResult.public_id,
      };
    } catch (uploadError) {
      console.error(
        "handlePhotoUpload: Error uploading to Cloudinary:",
        uploadError.message,
        uploadError.stack
      );
      throw new Error(
        `Failed to upload image to Cloudinary: ${uploadError.message}`
      );
    }
  }

  return null;
}

export const createOrUpdateQuotation = asyncHandler(async (req, res) => {
  let {
    quotation_id,
    customer_id,
    reference_no,
    delivery_date,
    delivery_address,
    contact_person_name,
    contact_phone,
    room_name,
    category_id,
    category_data, // This will be a string if sent via form-data
  } = req.body;

  // 1. Basic validation: customer_id is the absolute minimum for creating a new quotation
  if (!customer_id) {
    res.status(400);
    throw new Error("Missing required field: customer_id.");
  }

  // Ensure category_data is parsed JSON ONLY IF IT EXISTS
  if (category_data && typeof category_data === "string") {
    try {
      category_data = JSON.parse(category_data);
    } catch (e) {
      res.status(400);
      throw new Error(
        "Invalid category_data JSON format. Please ensure it's a valid JSON string."
      );
    }
  }

  let quotation;
  if (quotation_id) {
    quotation = await QuotationModel.findOne({
      _id: quotation_id,
      isDeleted: false,
    });
    if (!quotation) {
      res.status(404);
      throw new Error("Quotation not found.");
    }
    // If updating, ensure the customer_id matches to prevent accidental overwrites
    if (quotation.customer_id.toString() !== customer_id) {
      res.status(403); // Forbidden
      throw new Error("Customer ID mismatch for existing quotation.");
    }
  } else {
    // Create a new quotation if no quotation_id is provided
    quotation = new QuotationModel({
      customer_id,
      reference_no,
      delivery_date,
      delivery_address,
      contact_person_name,
      contact_phone,
      rooms: [], // Initialize rooms as an empty array
    });
  }

  // --- Handle Room and Category Data ONLY if provided ---
  // If `room_name` or `category_id` are not provided, we just save the quotation
  // with only the customer_id and other top-level fields.
  if (room_name && category_id && category_data) {
    if (!room_name) {
      res.status(400);
      throw new Error("Missing required field: room_name.");
    }
    const categoryMaster = await CategoryModel.findById(category_id);
    if (!categoryMaster) {
      res.status(400);
      throw new Error("Invalid category_id. Category not found.");
    }

    const category_type = categoryMaster.name;

    // Ensure category_data is an object before adding properties
    if (typeof category_data !== "object" || category_data === null) {
      res.status(400);
      throw new Error("Invalid category_data format. Expected an object.");
    }

    category_data.category_id = category_id;
    category_data.category_type = category_type;

    let room = quotation.rooms.find((r) => r.room_name === room_name);
    if (!room) {
      quotation.rooms.push({
        room_name,
        category_data: [],
      });
      room = quotation.rooms[quotation.rooms.length - 1];
    }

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

    // --- DYNAMIC FILE UPLOAD HANDLING ---
    const uploadedFiles = req.files; // All files uploaded by Multer

    // Get the actual schema definition for the current category type
    const currentCategorySchema = discriminatorModel.schema;

    // Recursive function to process photo fields
    const processPhotoFields = async (
      targetObject,
      schema,
      currentPathPrefix = ""
    ) => {
      // console.log(
      //   `--- Processing Level: currentPathPrefix = "${currentPathPrefix}" ---`
      // ); // New log
      for (const key in schema.paths) {
        const schemaPath = schema.paths[key];
        const fieldNameInSchema = schemaPath.path; // e.g., "pharma.name", "pharma.photo", "fabrics", "code", "photo"

        // Construct the full path for logging purposes
        const fullLoggingPath = currentPathPrefix
          ? `${currentPathPrefix}.${fieldNameInSchema}`
          : fieldNameInSchema;

        // --- MODIFIED LOGIC FOR HANDLING PHOTO FIELDS ---
        // This condition checks if the current schemaPath points to a 'String' field that is meant to store a photo URL.
        // It specifically looks for fields named 'photo' or paths ending with '.photo'.
        if (
          schemaPath.instance === "String" &&
          fieldNameInSchema.endsWith("photo")
        ) {
          let multerFileKey;

          if (fieldNameInSchema === "photo") {
            // This handles cases like `fabrics_0.photo` where the fieldNameInSchema is just "photo"
            // and currentPathPrefix already contains the parent's full path (e.g., "fabrics_0")
            multerFileKey = currentPathPrefix
              ? `${currentPathPrefix}_photo`
              : "photo";
          } else {
            // This handles cases like `pharma.photo` where fieldNameInSchema is the full path
            // (e.g., "pharma.photo") and currentPathPrefix is empty at the top level for 'pharma'.
            // It converts "pharma.photo" to "pharma_photo"
            multerFileKey = fieldNameInSchema.replace(/\./g, "_");
          }

          if (
            uploadedFiles?.[multerFileKey] &&
            uploadedFiles[multerFileKey].length > 0
          ) {
            // console.log(` File EXISTS for Multer Key: ${multerFileKey}`); // New log
            try {
              const photoUploadResult = await handlePhotoUpload(
                uploadedFiles[multerFileKey][0],
                `quotation/${category_type.toLowerCase()}/${
                  // Determine the Cloudinary folder based on the processed Multer key's prefix
                  multerFileKey.replace(/_photo$/, "") || "root" // Remove '_photo' suffix for the folder name
                }_photos`
              );
              if (photoUploadResult) {
                // Dynamically set the URL and public_id on the targetObject
                // This handles nested paths like "pharma.photo"
                const parts = fieldNameInSchema.split(".");
                let currentTarget = targetObject;
                for (let i = 0; i < parts.length - 1; i++) {
                  // Ensure the intermediate nested objects exist
                  currentTarget = currentTarget[parts[i]] =
                    currentTarget[parts[i]] || {};
                }
                currentTarget[parts[parts.length - 1]] = photoUploadResult.url;
                currentTarget[`${parts[parts.length - 1]}_public_id`] =
                  photoUploadResult.public_id;

                console.log(` UPLOAD SUCCESS! URL: ${photoUploadResult.url}`); // New log
              } else {
                console.log(
                  ` UPLOAD FAILED for ${multerFileKey}: photoUploadResult is null.`
                ); // New log
              }
            } catch (error) {
              console.error(
                ` ERROR during handlePhotoUpload for ${multerFileKey}:`,
                error
              ); // New log
              // Decide how to handle this error: rethrow, log and continue, etc.
            }
          } else {
            console.log(
              ` No file found in req.files for key: ${multerFileKey}`
            ); // New log
          }
        }
        // --- END MODIFIED LOGIC ---

        // Original logic for Array fields
        else if (
          schemaPath.instance === "Array" &&
          schemaPath.caster &&
          schemaPath.caster.schema
        ) {
          console.log(`Found Array field: "${fieldNameInSchema}"`); // New log
          const arraySubSchema = schemaPath.caster.schema; // Schema of items within the array
          const arrayData = targetObject[fieldNameInSchema]; // The actual array from category_data (e.g., category_data.fabrics)

          if (arrayData && Array.isArray(arrayData)) {
            for (let i = 0; i < arrayData.length; i++) {
              // Recursively call for each item in the array.
              // The new prefix for Multer keys will be something like 'fabrics_0', 'fabrics_1'.
              // Pass the item itself (arrayData[i]) and its schema (arraySubSchema).
              console.log(
                ` Recursing into array item: ${fieldNameInSchema}[${i}]`
              ); // New log
              await processPhotoFields(
                arrayData[i],
                arraySubSchema,
                `${fieldNameInSchema}_${i}`
              );
            }
          } else {
            console.log(
              ` Array data for ${fieldNameInSchema} is missing or not an array.`
            ); // New log
          }
        }
        // Original logic for Nested Objects (Mongoose Embedded Documents)
        else if (schemaPath.instance === "Embedded" && schemaPath.schema) {
          // Ensure the nested object exists in category_data before trying to process it
          console.log(`  Found Embedded Object field: "${fieldNameInSchema}"`); // New log
          targetObject[fieldNameInSchema] =
            targetObject[fieldNameInSchema] || {};
          // Recursively call for the nested object.
          // The new prefix for Multer keys will be something like 'pharma'.
          await processPhotoFields(
            targetObject[fieldNameInSchema],
            schemaPath.schema,
            fieldNameInSchema
          );
        }
      }
    };

    // Initiate the recursive processing for the main category_data
    await processPhotoFields(category_data, currentCategorySchema);

    // --- End Dynamic File Upload Handling ---

    const categoryInstance = new discriminatorModel(category_data);
    room.category_data.push(categoryInstance);
  } // End of conditional block for room_name, category_id, category_data

  await quotation.save();

  res.status(200).json({
    success: true,
    quotation_id: quotation._id,
    message: quotation_id
      ? "Quotation updated successfully"
      : "Quotation created successfully",
    quotation,
  });
});

/*
@desc update each object of category_data
@route PUT /quotation/update/:quotationid/:roomname/:categorydataid
@access Private
*/

//--------------------------------------------------------------

// // Helper function to handle photo uploads and deletions
// async function handlePhotoUploadToUpdate(file, folderName, oldPublicId = null) {
//   if (file && file.buffer) {
//     if (oldPublicId) {
//       console.log(
//         `[handlePhotoUpload] Attempting to delete old file: ${oldPublicId}`
//       );
//       try {
//         // deleteFromCloudinary is expected to throw on error, so we just catch it here
//         await deleteFromCloudinary(oldPublicId);
//         console.log(
//           `[handlePhotoUpload] Old file ${oldPublicId} deleted successfully.`
//         );
//       } catch (deleteError) {
//         // The error was: "Cannot read properties of undefined (reading 'success')"
//         // This fix prevents trying to read 'success' when deleteFromCloudinary throws an error.
//         console.warn(
//           `[handlePhotoUpload] Failed to delete old photo: ${oldPublicId}. Error: ${deleteError.message}. Proceeding with new upload.`
//         );
//       }
//     }

//     console.log(
//       `[handlePhotoUpload] Uploading new file to Cloudinary folder: ${folderName}`
//     );
//     const uploadResult = await uploadToCloudinary(file.buffer, folderName);

//     if (!uploadResult || !uploadResult.secure_url) {
//       console.error(
//         `[handlePhotoUpload] Cloudinary upload failed: Missing secure_url for file ${file.originalname}`
//       );
//       throw new Error(`Cloudinary upload failed for ${file.originalname}.`);
//     }
//     console.log(
//       `[handlePhotoUpload] New file uploaded: URL=${uploadResult.secure_url}, PublicID=${uploadResult.public_id}`
//     );
//     return {
//       url: uploadResult.secure_url,
//       public_id: uploadResult.public_id,
//     };
//   }
//   console.log("[handlePhotoUpload] No new file or buffer provided for upload.");
//   return null; // No new file to upload
// }

// Recursive function to process photo fields within the schema structure
// Recursive function to process photo fields within the schema structure
// const processPhotos = async (
//   targetObj, // The Mongoose subdocument (e.g., categoryItem, categoryItem.pharma, categoryItem.fabrics[0])
//   schema, // The Mongoose schema for the targetObj
//   currentPathPrefix = "", // The string prefix for Multer field names (e.g., "pharma", "fabrics_0")
//   uploadedFiles // The req.files object from Multer
// ) => {
//   console.log(
//     `[processPhotos] START Processing Level: currentPathPrefix = "${currentPathPrefix}"`
//   );
//   // Ensure targetObj is not null/undefined to prevent errors when recursing into non-existent paths
//   if (!targetObj) {
//     console.warn(
//       `[processPhotos] Target object is null/undefined at prefix: ${currentPathPrefix}. Skipping processing for this path.`
//     );
//     return;
//   }
//   // console.log(`[processPhotos] Target Object Keys: ${Object.keys(targetObj)}`); // Removed for brevity, use for deeper debug if needed

//   for (const key in schema.paths) {
//     const schemaPath = schema.paths[key];
//     const fieldNameInSchema = schemaPath.path; // The actual field name in the Mongoose schema (e.g., 'photo', 'pharma', 'pharma.photo')
//     const fullLoggingPath = currentPathPrefix
//       ? `${currentPathPrefix}.${fieldNameInSchema}`
//       : fieldNameInSchema;

//     console.log(
//       `[processPhotos] Checking field (Schema Path: "${fullLoggingPath}") (Mongoose Instance: ${schemaPath.instance})`
//     );

//     // --- Handle 'photo' fields directly ---
//     // We look for any string field in the schema that ends with 'photo'
//     if (
//       schemaPath.instance === "String" &&
//       fieldNameInSchema.endsWith("photo")
//     ) {
//       // *** IMPORTANT FIX: REVERTED multerFileKey LOGIC ***
//       // This logic correctly combines currentPathPrefix with fieldNameInSchema
//       // to match Multer's flattened naming convention (e.g., fabrics_0_photo).
//       let multerFileKey;
//       if (currentPathPrefix) {
//         // If there's a prefix (meaning we are in a nested object or array item),
//         // combine it with the fieldNameInSchema. Both parts should have dots replaced by underscores.
//         // Example: currentPathPrefix="fabrics_0", fieldNameInSchema="photo" => "fabrics_0_photo"
//         // Example: currentPathPrefix="pharma", fieldNameInSchema="photo" => "pharma_photo"
//         multerFileKey = `${currentPathPrefix.replace(
//           /\./g,
//           "_"
//         )}_${fieldNameInSchema.replace(/\./g, "_")}`;
//       } else {
//         // If there's no prefix (top-level field), just use the fieldNameInSchema,
//         // converting any dots to underscores.
//         // Example: fieldNameInSchema="design_photo" => "design_photo"
//         // (Note: In your mattress schema, pharma.photo is nested, so this 'else' block
//         // might not be hit for pharma.photo if it's always reached via recursion.)
//         multerFileKey = fieldNameInSchema.replace(/\./g, "_");
//       }
//       // *** END IMPORTANT FIX ***

//       console.log(
//         `[processPhotos] Potential photo field found: "${fullLoggingPath}". Calculated Multer Key: "${multerFileKey}"`
//       );

//       // Check if a new file for this specific key exists in req.files
//       const newFile = uploadedFiles?.[multerFileKey]?.[0];
//       console.log(
//         `[processPhotos] New file for Multer Key '${multerFileKey}': ${
//           newFile ? "FOUND" : "NOT FOUND"
//         }`
//       );

//       if (newFile) {
//         // console.log("targetObj", targetObj);
//         // Correctly access the nested property for 'pharma.photo_public_id'
//         let oldPublicId = undefined; // Initialize it
//         if (
//           fullLoggingPath === "pharma.photo" ||
//           fullLoggingPath === "design.photo" ||
//           fullLoggingPath === "sofa.photo"
//         ) {
//           // Special handling for pharma.photo
//           // Assuming targetObj is the categoryItem itself
//           if (targetObj.pharma && targetObj.pharma.photo_public_id) {
//             oldPublicId = targetObj.pharma.photo_public_id;
//           }
//           if (targetObj.design && targetObj.design.photo_public_id) {
//             oldPublicId = targetObj.design.photo_public_id;
//           }
//           if (targetObj.sofa && targetObj.sofa.photo_public_id) {
//             oldPublicId = targetObj.sofa.photo_public_id;
//           }
//         } else {
//           // Keep your existing logic for other photo fields like fabrics array items
//           // where currentPathPrefix already handles the correct nesting
//           oldPublicId = targetObj[`${fieldNameInSchema}_public_id`];
//         } // Get existing public_id from the subdocument

//         try {
//           const photoUploadResult = await handlePhotoUploadToUpdate(
//             newFile,
//             // Determine folder dynamically based on the document's category_type
//             // And include the path prefix for better organization
//             `quotation/${
//               targetObj.category_type
//                 ? targetObj.category_type.toLowerCase()
//                 : "general"
//             }/${currentPathPrefix || "root"}_photos`,
//             oldPublicId // Pass oldPublicId for deletion before new upload
//           );

//           if (photoUploadResult) {
//             // Use .set() for proper Mongoose change tracking on subdocuments
//             targetObj.set(fieldNameInSchema, photoUploadResult.url);
//             targetObj.set(
//               `${fieldNameInSchema}_public_id`,
//               photoUploadResult.public_id
//             );
//             console.log(
//               `[processPhotos] UPLOAD SUCCESS! Updated ${fullLoggingPath}. New URL: ${photoUploadResult.url}`
//             );
//           } else {
//             console.log(
//               `[processPhotos] UPLOAD FAILED for ${fullLoggingPath}: photoUploadResult is null.`
//             );
//           }
//         } catch (error) {
//           console.error(
//             `[processPhotos] ERROR during handlePhotoUpload for ${fullLoggingPath}:`,
//             error.message
//           );
//           throw error; // Re-throw to stop the transaction if an upload fails critically
//         }
//       } else {
//         console.log(
//           `[processPhotos] No new file found in req.files for key: ${multerFileKey}. Keeping existing photo or leaving null for ${fullLoggingPath}.`
//         );
//       }
//     }
//     // --- Handle Array fields (recursive call for each item) ---
//     else if (
//       schemaPath.instance === "Array" &&
//       schemaPath.caster &&
//       schemaPath.caster.schema
//     ) {
//       console.log(`[processPhotos] Found Array field: "${fullLoggingPath}"`);
//       const arraySubSchema = schemaPath.caster.schema;
//       const arrayData = targetObj[fieldNameInSchema]; // The actual array instance from the document

//       if (arrayData && Array.isArray(arrayData)) {
//         for (let i = 0; i < arrayData.length; i++) {
//           console.log(
//             `[processPhotos] Recursing into array item: ${fullLoggingPath}[${i}]`
//           );
//           await processPhotos(
//             arrayData[i], // The individual item in the array
//             arraySubSchema,
//             `${
//               currentPathPrefix ? `${currentPathPrefix}_` : ""
//             }${fieldNameInSchema}_${i}`, // e.g., "fabrics_0", "fabrics_1"
//             uploadedFiles
//           );
//         }
//       } else {
//         console.log(
//           `[processPhotos] Array data for ${fullLoggingPath} is missing or not an array.`
//         );
//       }
//     }
//     // --- Handle Nested Objects (Embedded documents - recursive call) ---
//     else if (schemaPath.instance === "Embedded" && schemaPath.schema) {
//       console.log(
//         `[processPhotos] Found Embedded Object field: "${fullLoggingPath}"`
//       );
//       // Ensure the nested object exists in targetObj before trying to process it.
//       // For updates, it should exist if there was an old file or data.
//       targetObj[fieldNameInSchema] = targetObj[fieldNameInSchema] || {};
//       await processPhotos(
//         targetObj[fieldNameInSchema],
//         schemaPath.schema,
//         `${
//           currentPathPrefix ? `${currentPathPrefix}_` : ""
//         }${fieldNameInSchema}`, // e.g., "pharma"
//         uploadedFiles
//       );
//     }
//   }
//   console.log(
//     `[processPhotos] END Processing Level: currentPathPrefix = "${currentPathPrefix}"`
//   );
// };

// export const updateCategoryDataInQuotation = asyncHandler(async (req, res) => {
//   const { quotation_id, room_id, category_data_id } = req.params;
//   const { category_data } = req.body;
//   const uploadedFiles = req.files;

//   console.log(`--- START updateCategoryDataInQuotation Controller ---`);
//   console.log(`Updating category data for:
//       Quotation ID: ${quotation_id}
//       Room ID: ${room_id}
//       Category Data ID /Object ID: ${category_data_id}`);
//   console.log("Incoming Request Body (excluding files):", req.body);
//   console.log("Incoming Files (from Multer):", uploadedFiles);

//   if (!quotation_id || !room_id || !category_data_id) {
//     res.status(400);
//     throw new Error("Missing required parameters.");
//   }

//   const quotation = await QuotationModel.findOne({
//     _id: quotation_id,
//     isDeleted: false,
//   });
//   if (!quotation) {
//     res.status(404);
//     throw new Error("Quotation not found.");
//   }

//   // if (quotation.customer_id.toString() !== customer_id.toString()) {
//   //     res.status(403);
//   //     throw new Error("Customer ID mismatch: Not authorized to update this quotation.");
//   // }

//   // const room = quotation.rooms.find((r) => r.room_name === room_name);
//   const room = quotation.rooms.find((r) => r._id.toString() === room_id);
//   if (!room) {
//     res.status(404);
//     throw new Error(`Room '${room_id}' not found in this quotation.`);
//   }

//   const categoryItem = room.category_data.id(category_data_id);
//   if (!categoryItem) {
//     res.status(404);
//     throw new Error(
//       `Category data object with ID '${category_data_id}' not found in room '${room_id}'.`
//     );
//   }

//   const category_type = categoryItem.category_type;
//   if (!category_type) {
//     res.status(500);
//     throw new Error(
//       "Category type not found on the category data subdocument. Cannot determine schema."
//     );
//   }

//   const categoryMaster = await CategoryModel.findOne({ name: category_type });
//   if (!categoryMaster) {
//     res.status(400);
//     throw new Error(
//       `Invalid category_type '${category_type}'. Category not recognized in master list.`
//     );
//   }

//   const categoryDataPath = QuotationModel.schema
//     .path("rooms")
//     .schema.path("category_data");
//   const discriminatorModel =
//     categoryDataPath.caster.discriminators?.[category_type];

//   if (!discriminatorModel) {
//     res.status(400);
//     throw new Error(
//       `Discriminator schema not found for category_type: "${category_type}". Please check your model definitions.`
//     );
//   }

//   const currentCategorySchema = discriminatorModel.schema;

//   if (category_data) {
//     let parsedData;
//     try {
//       parsedData =
//         typeof category_data === "string"
//           ? JSON.parse(category_data)
//           : category_data;
//       console.log("Parsed category_data for text updates:", parsedData);
//     } catch (e) {
//       res.status(400);
//       throw new Error(
//         "Invalid JSON format for 'category_data' in request body."
//       );
//     }

//     const immutableOrFileFields = [
//       "_id",
//       "category_id",
//       "category_type",
//       "photo",
//       "photo_public_id", // General photo fields
//       "design_photo",
//       "design_photo_public_id",
//       "sofa_photo",
//       "sofa_photo_public_id",
//       // Add other direct photo fields here if they exist at the root of a category discriminator
//     ];

//     for (const key in parsedData) {
//       if (parsedData.hasOwnProperty(key)) {
//         if (immutableOrFileFields.includes(key)) {
//           console.log(
//             `Skipping update for protected/file-related field: '${key}'.`
//           );
//           continue;
//         }

//         const newValue = parsedData[key];
//         const schemaPathForField = currentCategorySchema.paths[key];
//         const isEmbeddedDocument =
//           schemaPathForField?.instance === "Embedded" &&
//           schemaPathForField?.schema;

//         if (
//           isEmbeddedDocument &&
//           typeof newValue === "object" &&
//           newValue !== null &&
//           !Array.isArray(newValue)
//         ) {
//           if (
//             categoryItem[key] &&
//             typeof categoryItem[key].set === "function"
//           ) {
//             categoryItem[key].set(newValue);
//             console.log(
//               `Updated nested embedded document '${key}' with:`,
//               newValue
//             );
//           } else {
//             console.warn(
//               `Cannot use .set() on '${key}'. Assigning directly. This might replace the subdocument.`
//             );
//             categoryItem[key] = newValue;
//           }
//         } else {
//           categoryItem.set(key, newValue);
//           console.log(`Updated simple field '${key}' to:`, newValue);
//         }
//       }
//     }
//   } else {
//     console.log(
//       "No 'category_data' provided in request body for text updates."
//     );
//   }

//   console.log("Initiating file processing for updates...");
//   await processPhotos(categoryItem, currentCategorySchema, "", uploadedFiles);

//   await quotation.save();

//   res.status(200).json({
//     success: true,
//     message: "Category data and associated files updated successfully.",
//     updatedCategoryData: categoryItem,
//   });
// });

/*
@desc delete each object of category_data or delete the room
@route delete /quotation/delete/:quotationid
@access Private
*/

export const deleteCategoryObjectOrRoom = asyncHandler(async (req, res) => {
  const { quotation_id } = req.params;
  const { room_name, category_data_id } = req.query;

  const quotation = await QuotationModel.findOne({
    _id: quotation_id,
    isDeleted: false,
  });
  if (!quotation) {
    res.status(404);
    throw new Error("Quotation not found.");
  }

  const room = quotation.rooms.find((r) => r.room_name === room_name);
  if (!room) {
    res.status(404);
    throw new Error(`Room '${room_name}' not found in this quotation.`);
  }

  room.category_data.forEach((item, index) => {
    console.log(
      `  Category Item ${index}: _id = ${item._id}, type = ${
        item.category_type || "N/A"
      }`
    );
  });

  // --- Logic to delete a specific category_data object ---
  if (category_data_id) {
    const categoryItem = new mongoose.Types.ObjectId(category_data_id);

    if (!categoryItem) {
      res.status(404);
      throw new Error(
        `Category data object with ID '${category_data_id}' not found in room '${room_name}'.`
      );
    }

    // --- Delete associated photos from Cloudinary for the categoryItem ---
    const photosToDelete = [];

    // 1. Check pharma photo
    if (categoryItem.pharma && categoryItem.pharma.photo_public_id) {
      photosToDelete.push(categoryItem.pharma.photo_public_id);
    }

    if (categoryItem.design && categoryItem.design.photo_public_id) {
      photosToDelete.push(categoryItem.design.photo_public_id);
    }

    if (categoryItem.sofa && categoryItem.sofa.photo_public_id) {
      photosToDelete.push(categoryItem.sofa.photo_public_id);
    }

    // 2. Check fabrics photos (if it's an array of objects with photos)
    if (categoryItem.fabrics && Array.isArray(categoryItem.fabrics)) {
      categoryItem.fabrics.forEach((fabric) => {
        if (fabric.photo_public_id) {
          photosToDelete.push(fabric.photo_public_id);
        }
      });
    }

    if (categoryItem.products && Array.isArray(categoryItem.products)) {
      categoryItem.products.forEach((product) => {
        if (product.photo_public_id) {
          photosToDelete.push(product.photo_public_id);
        }
      });
    }

    if (categoryItem.catalogs && Array.isArray(categoryItem.catalogs)) {
      categoryItem.catalogs.forEach((catalog) => {
        if (catalog.photo_public_id) {
          photosToDelete.push(catalog.photo_public_id);
        }
      });
    }
    // Add more checks for other nested photo fields if your schema has them
    // Example: if (categoryItem.otherSection && categoryItem.otherSection.somePhoto_public_id) { ... }

    // Execute deletions from Cloudinary
    if (photosToDelete.length > 0) {
      try {
        // deleteFromCloudinary should be able to handle an array of public_ids or loop internally
        await Promise.all(
          photosToDelete.map((publicId) => deleteFromCloudinary(publicId))
        );
      } catch (error) {
        console.error(
          `Error deleting associated photos from Cloudinary: ${error.message}`
        );
        // Decide how to handle this error:
        // - Throw to stop the whole operation?
        // - Log and continue with document deletion?
        // For deletion, it's often safer to delete the DB record even if Cloudinary fails,
        // and then manually clean up Cloudinary later. For now, we'll just log.
      }
    }

    // Remove the category_data object from the array
    room.category_data.pull(categoryItem._id); // Mongoose 6+ way to remove subdocument
    // For older Mongoose: room.category_data.pull(category_data_id);

    await quotation.save();

    res.status(200).json({
      success: true,
      message: `Category data object with ID '${category_data_id}' successfully deleted from room '${room_name}'.`,
    });
  }
  // --- Logic to delete the entire room ---
  else {
    // --- Delete all photos associated with all category_data items in this room ---
    const roomPhotosToDelete = [];

    room.category_data.forEach((item) => {
      // Check pharma photo for each category item in the room
      if (item.pharma && item.pharma.photo_public_id) {
        roomPhotosToDelete.push(item.pharma.photo_public_id);
      }

      if (item.design && item.design.photo_public_id) {
        roomPhotosToDelete.push(item.design.photo_public_id);
      }

      if (item.sofa && item.sofa.photo_public_id) {
        roomPhotosToDelete.push(item.sofa.photo_public_id);
      }
      // Check fabrics photos for each category item in the room
      if (item.fabrics && Array.isArray(item.fabrics)) {
        item.fabrics.forEach((fabric) => {
          if (fabric.photo_public_id) {
            roomPhotosToDelete.push(fabric.photo_public_id);
          }
        });
      }

      if (item.products && Array.isArray(item.products)) {
        item.products.forEach((product) => {
          if (product.photo_public_id) {
            roomPhotosToDelete.push(product.photo_public_id);
          }
        });
      }

      if (item.catalogs && Array.isArray(item.catalogs)) {
        item.catalogs.forEach((catalog) => {
          if (catalog.photo_public_id) {
            roomPhotosToDelete.push(catalog.photo_public_id);
          }
        });
      }
      // Add more checks for other nested photo fields if your schema has them
    });

    if (roomPhotosToDelete.length > 0) {
      try {
        console.log(
          `Attempting to delete ${roomPhotosToDelete.length} associated photos for room '${room_name}' from Cloudinary.`
        );
        await Promise.all(
          roomPhotosToDelete.map((publicId) => deleteFromCloudinary(publicId))
        );
        console.log(
          `Associated photos for room '${room_name}' deleted from Cloudinary successfully.`
        );
      } catch (error) {
        console.error(
          `Error deleting associated photos for room '${room_name}' from Cloudinary: ${error.message}`
        );
      }
    }

    // Remove the room from the quotation's rooms array
    room.deleteOne(); // Mongoose 6+ way to remove subdocument
    // For older Mongoose: quotation.rooms.pull(room._id);

    await quotation.save();
    res.status(200).json({
      success: true,
      message: `Room '${room_name}' and all its category data successfully deleted from quotation.`,
    });
  }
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
export const getAllQuotations = asyncHandler(async (req, res) => {
  const query = {
    isDeleted: false,
  };

  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 10;
  const skip = (page - 1) * limit;
  const total = await QuotationModel.countDocuments();
  const count = await QuotationModel.countDocuments(query);

  const quotations = await QuotationModel.aggregate([
    {
      $match: {
        isDeleted: false,
      },
    },
    {
      $skip: skip,
    },
    {
      $limit: limit,
    },
  ]);

  if (!quotations || quotations.length === 0) {
    res.status(404);
    throw new Error("Quotation not found");
  }

  res.status(200).json({
    success: true,
    message: "Quotations fetched successfully",
    data: quotations,
    total: total,
    count: count,
    page: page,
    limit: limit,
    totalPages: Math.ceil(total / limit),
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

  const roomCategoryData = quotation.rooms.map((room) => ({
    room_id: room._id,
    room_name: room.room_name,
    category: room.category_data.map((categoryData) => {
      return {
        category_name: categoryData.category_type,
        category_id: categoryData._id,
      };
    }),
  }));

  res.status(200).json({
    success: true,
    message: "Quotation fetched successfully",
    data: roomCategoryData,
  });
});

/*
@desc    get category data of a quotation (BY quotation id)
@route   GET /quotation/:quotation_id/:room_id/:category_id
@access  Private
*/

export const getCategoryData = asyncHandler(async (req, res) => {
  const { quotation_id, room_id, category_id } = req.params;
  const { object_id } = req.query;

  const quotation = await QuotationModel.findOne({
    _id: quotation_id,
    isDeleted: false,
  }).lean();

  if (!quotation) {
    res.status(404);
    throw new Error("Quotation not found");
  }

  const room = quotation.rooms.find((room) => room._id.toString() === room_id);

  if (!room) {
    res.status(404);
    throw new Error("Room not found");
  }

  let categoryDataList = room.category_data.filter(
    (categoryData) => categoryData.category_id.toString() === category_id
  );

  if (!categoryDataList || categoryDataList.length === 0) {
    res.status(404);
    throw new Error("Category data not found");
  }

  if (object_id) {
    categoryDataList = categoryDataList.find(
      (objectData) => objectData._id.toString() === object_id
    );

    //convert object data to array
    categoryDataList = [categoryDataList];

    if (!categoryDataList) {
      res.status(404);
      throw new Error("Object data not found");
    }

    res.status(200).json({
      success: true,
      message: "Object data fetched successfully",
      data: [{ room_id: room_id, room_name: room.room_name, categoryDataList }],
    });
  } else {
    res.status(200).json({
      success: true,
      message: "Category data fetched successfully",
      data: [{ room_id: room_id, room_name: room.room_name, categoryDataList }],
    });
  }
});

/**
 * @desc  update customer for quotation
 * @route  PUT /api/v1/quotation/update-customer/:quotation_id
 * @access  Private
 */


export const updateDetailsForQuotation = asyncHandler(async (req, res) => {
  const { quotation_id } = req.params;

  const { customer_id ,reference_no,delivery_address,delivery_date,contact_person_name,contact_phone,timeZone} = req.query
  
  const quotation= await QuotationModel.findOne({
    _id: quotation_id,
    isDeleted: false,
  });

  if (!quotation) {
    res.status(404);
    throw new Error("Quotation not found");
  }

  const updatedQuotation=await QuotationModel.findByIdAndUpdate(quotation_id,{customer_id,reference_no,delivery_address,delivery_date,contact_person_name,contact_phone,timeZone},{new:true})
  if(!updatedQuotation) {
    res.status(400);
    throw new Error("Failed to update quotation");
  }
  res.status(200).json({
    success: true,
    message: "Quotation updated successfully",
    data: updatedQuotation,
  });

})


// quotation create 
export const createQuotation = asyncHandler(async (req, res) => {
  const {
    customer_id,
    reference_no,
    delivery_address,
    delivery_date,
    contact_person_name,
    contact_phone,
    timeZone,
  } = req.body;

  // 1. Create the base quotation document
  const newQuotation = await QuotationModel.create({
    customer_id,
    reference_no,
    delivery_address,
    delivery_date,
    contact_person_name,
    contact_phone,
    timeZone,
  });

  if (!newQuotation) {
    res.status(400);
    throw new Error("Failed to create quotation");
  }

  // 2. Generate a new ObjectId for the default room
  const defaultRoomId = new mongoose.Types.ObjectId();

  // 3. Add the default room to the newQuotation's rooms array
  // Note: Mongoose subdocuments automatically get an _id, but explicitly setting it
  // can be useful if you need to reference it immediately before save, or for clarity.
  // If you just push { room_name: "Room 1", category_data: [] }, Mongoose will assign an _id on save.
  // However, for returning it immediately, it's safer to grab the Mongoose-assigned _id *after* push,
  // or instantiate a subdocument. Let's use the simplest and most Mongoose-idiomatic way:
  // Pushing an object and then grabbing the _id.

  // Pushing the object directly will cause Mongoose to instantiate a subdocument with an _id
  newQuotation.rooms.push({
    room_name: "Room 1",
    category_data: [],
    // Mongoose will assign an _id here automatically when pushed.
    // We'll then retrieve it for the response.
  });


  const createdDefaultRoom = newQuotation.rooms[newQuotation.rooms.length - 1];

  // 4. Save the quotation to persist the default room
  // Note: If you don't save here, the room won't be in the database.
  await newQuotation.save();

  // 5. Send response
  res.status(200).json({
 
    success: true,
    message: "Quotation created successfully with a default room.",
    quotation_id: newQuotation._id, // The ID of the main quotation
    default_room_id: createdDefaultRoom._id, // The ID of the newly created default room
    data: newQuotation, // Send the full quotation object which now includes the room
  });
});


async function handlePhotoUploadToUpdate(file, folderName, oldPublicId = null) {
  if (file && file.buffer) {
    if (oldPublicId) {
      console.log(
        `[handlePhotoUploadToUpdate] Attempting to delete old file: ${oldPublicId}`
      );
      try {
        await deleteFromCloudinary(oldPublicId);
        console.log(
          `[handlePhotoUploadToUpdate] Old file ${oldPublicId} deleted successfully.`
        );
      } catch (deleteError) {
        console.warn(
          `[handlePhotoUploadToUpdate] Failed to delete old photo: ${oldPublicId}. Error: ${deleteError.message}. Proceeding with new upload.`
        );
      }
    }

    console.log(
      `[handlePhotoUploadToUpdate] Uploading new file to Cloudinary folder: ${folderName}`
    );
    const uploadResult = await uploadToCloudinary(file.buffer, folderName);

    if (!uploadResult || !uploadResult.secure_url) {
      console.error(
        `[handlePhotoUploadToUpdate] Cloudinary upload failed: Missing secure_url for file ${file.originalname}`
      );
      throw new Error(`Cloudinary upload failed for ${file.originalname}.`);
    }
    console.log(
      `[handlePhotoUploadToUpdate] New file uploaded: URL=${uploadResult.secure_url}, PublicID=${uploadResult.public_id}`
    );
    return {
      url: uploadResult.secure_url,
      public_id: uploadResult.public_id,
    };
  }
  console.log(
    "[handlePhotoUploadToUpdate] No new file or buffer provided for upload."
  );
  return null; // No new file to upload
}

// Recursive function to process photo fields within the schema structure
// It manages uploads, replacements, and explicit deletions based on incoming data.
const processPhotos = async (
    targetObj, // The Mongoose subdocument instance (e.g., categoryItem, categoryItem.pharma, categoryItem.fabrics[0])
    schema, // The Mongoose schema for the targetObj
    currentPathPrefix = "", // The string prefix for Multer field names (e.g., "pharma", "fabrics_0")
    uploadedFiles, // The req.files object from Multer
    incomingDataForCurrentLevel = null // The relevant subset of parsed req.body.category_data
) => {
    console.log(
        `[processPhotos] START Processing Level: currentPathPrefix = "${currentPathPrefix}"`
    );
    if (!targetObj) {
        console.warn(
            `[processPhotos] Target object is null/undefined at prefix: ${currentPathPrefix}. Skipping processing for this path.`
        );
        return;
    }

    for (const key in schema.paths) {
        const schemaPath = schema.paths[key];
        const fieldNameInSchema = schemaPath.path; // The actual field name in the Mongoose schema (e.g., 'photo', 'pharma.name', 'fabrics')
        const fullLoggingPath = currentPathPrefix
            ? `${currentPathPrefix}.${fieldNameInSchema}`
            : fieldNameInSchema;

        console.log(
            `[processPhotos] Checking field (Schema Path: "${fullLoggingPath}") (Mongoose Instance: ${schemaPath.instance})`
        );

        // --- Handle 'photo' fields directly ---
        // We look for any string field in the schema that ends with 'photo'
        if (
            schemaPath.instance === "String" &&
            fieldNameInSchema.endsWith("photo")
        ) {
            let multerFileKey;
            // Correctly form multerFileKey for nested structures like fabrics_0_photo or pharma_photo
            if (currentPathPrefix) {
                // Example: currentPathPrefix="fabrics_0", fieldNameInSchema="photo" => "fabrics_0_photo"
                // Example: currentPathPrefix="pharma", fieldNameInSchema="photo" => "pharma_photo"
                multerFileKey = `${currentPathPrefix.replace(/\./g, "_")}_${fieldNameInSchema.replace(/\./g, "_")}`;
            } else {
                // Top-level photo fields directly in the category schema (e.g., "design_photo")
                multerFileKey = fieldNameInSchema.replace(/\./g, "_");
            }

            console.log(
                `[processPhotos] Potential photo field found: "${fullLoggingPath}". Calculated Multer Key: "${multerFileKey}"`
            );

            const newFile = uploadedFiles?.[multerFileKey]?.[0];
            // Get existing public_id from the Mongoose subdocument (targetObj)
            const oldPublicId = targetObj.get(`${fieldNameInSchema}_public_id`);

            console.log(
                `[processPhotos] New file for Multer Key '${multerFileKey}': ${newFile ? "FOUND" : "NOT FOUND"}. Existing Public ID: ${oldPublicId}`
            );

            if (newFile) {
                // Case 1: New file uploaded (replace existing or add new)
                try {
                    const photoUploadResult = await handlePhotoUploadToUpdate(
                        newFile,
                        `quotation/${
                            targetObj.category_type
                                ? targetObj.category_type.toLowerCase()
                                : "general" // Fallback folder if category_type is missing
                        }/${currentPathPrefix || "root"}_photos`, // Folder path based on structure
                        oldPublicId // Pass oldPublicId to the helper for deletion
                    );

                    if (photoUploadResult) {
                        targetObj.set(fieldNameInSchema, photoUploadResult.url);
                        targetObj.set(`${fieldNameInSchema}_public_id`, photoUploadResult.public_id);
                        console.log(
                            `[processPhotos] UPLOAD SUCCESS! Updated ${fullLoggingPath}. New URL: ${photoUploadResult.url}`
                        );
                    } else {
                        console.log(
                            `[processPhotos] UPLOAD FAILED for ${fullLoggingPath}: photoUploadResult is null.`
                        );
                    }
                } catch (error) {
                    console.error(
                        `[processPhotos] ERROR during handlePhotoUpload for ${fullLoggingPath}:`,
                        error.message
                    );
                    throw error; // Re-throw to stop the transaction if an upload fails critically
                }
            } else {
                // Case 2: No new file. Check if photo should be explicitly removed based on incoming JSON data.
                let shouldRemoveExplicitly = false;
                if (incomingDataForCurrentLevel && typeof incomingDataForCurrentLevel === 'object') {
                    // Traverse `incomingDataForCurrentLevel` to find the value corresponding to `fieldNameInSchema`
                    const parts = fieldNameInSchema.split('.');
                    let currentIncomingValue = incomingDataForCurrentLevel;
                    let lastPart = '';
                    for (let i = 0; i < parts.length; i++) {
                        lastPart = parts[i];
                        if (currentIncomingValue && typeof currentIncomingValue === 'object' && lastPart in currentIncomingValue) {
                            currentIncomingValue = currentIncomingValue[lastPart];
                        } else {
                            currentIncomingValue = undefined; // Path does not exist in incoming data
                            break;
                        }
                    }
                    if (currentIncomingValue === null || currentIncomingValue === '') {
                        shouldRemoveExplicitly = true;
                    }
                }

                if (shouldRemoveExplicitly && oldPublicId) {
                    console.log(`[processPhotos] Explicit removal requested for ${fullLoggingPath}. Deleting old photo.`);
                    try {
                        await deleteFromCloudinary(oldPublicId);
                        targetObj.set(fieldNameInSchema, null); // Clear URL in DB
                        targetObj.set(`${fieldNameInSchema}_public_id`, null); // Clear public_id in DB
                        console.log(`[processPhotos] Successfully removed photo for ${fullLoggingPath}.`);
                    } catch (error) {
                        console.error(`[processPhotos] Error deleting photo for explicit removal of ${fullLoggingPath}: ${error.message}`);
                        // Log but don't rethrow, as DB update (nulling fields) can still proceed.
                    }
                } else {
                    console.log(`[processPhotos] No new file or explicit removal for ${fullLoggingPath}. Retaining existing (if any).`);
                    // If no new file and no explicit removal, the `targetObj` (Mongoose subdocument)
                    // will already hold the existing photo URL and public_id (if they were present).
                    // No action needed here; the values were either kept from existing or already set via `categoryItem.set()`
                    // in the main controller before this `processPhotos` call.
                }
            }
        }
        // --- Handle Array fields (recursive call for each item) ---
        else if (
            schemaPath.instance === "Array" &&
            schemaPath.caster && // Ensure it's an array of subdocuments with a schema
            schemaPath.caster.schema
        ) {
            console.log(`[processPhotos] Found Array field: "${fullLoggingPath}"`);
            const arraySubSchema = schemaPath.caster.schema;
            const existingArrayData = targetObj[fieldNameInSchema]; // The actual array instance from the Mongoose document

            // Get the incoming array data from the request body JSON
            let incomingArrayData = null;
            if (incomingDataForCurrentLevel && incomingDataForCurrentLevel[fieldNameInSchema]) {
                incomingArrayData = incomingDataForCurrentLevel[fieldNameInSchema];
            }

            if (incomingArrayData && Array.isArray(incomingArrayData)) {
                const existingItemsMap = new Map();
                if (existingArrayData && Array.isArray(existingArrayData)) {
                    existingArrayData.forEach(item => {
                        if (item._id) {
                            existingItemsMap.set(item._id.toString(), item);
                        }
                    });
                }

                const newArrayForMongoose = []; // This will hold the updated/new subdocuments for Mongoose .set()

                for (let i = 0; i < incomingArrayData.length; i++) {
                    const incomingItem = incomingArrayData[i];
                    let currentArrayItem; // This will be the Mongoose subdocument instance for processing

                    if (incomingItem._id && existingItemsMap.has(incomingItem._id.toString())) {
                        // Update existing item in the array
                        currentArrayItem = existingItemsMap.get(incomingItem._id.toString());
                        // Merge incoming data into the existing item.
                        Object.assign(currentArrayItem, incomingItem); // Shallow merge for scalar fields
                        existingItemsMap.delete(incomingItem._id.toString()); // Mark as processed
                        console.log(`[processPhotos] Updating existing array item ${fullLoggingPath}[${i}] with ID: ${incomingItem._id}`);
                    } else {
                        // Add new item to the array
                        // Create a new Mongoose subdocument instance using the discriminator schema
                     currentArrayItem =
                       targetObj[fieldNameInSchema].create(incomingItem);
                        console.log(`[processPhotos] Adding new array item ${fullLoggingPath}[${i}]`);
                    }

                    // Recursively process photos for the current array item
                    await processPhotos(
                        currentArrayItem, // Pass the specific array item's Mongoose instance
                        arraySubSchema, // Pass the schema for items within this array
                        `${currentPathPrefix ? `${currentPathPrefix}_` : ""}${fieldNameInSchema}_${i}`, // e.g., "fabrics_0"
                        uploadedFiles,
                        incomingItem // Pass the specific incoming item's data for photo removal checks
                    );
                    newArrayForMongoose.push(currentArrayItem); // Add to the array that will update the Mongoose document
                }

                // Handle deletions: Any items remaining in existingItemsMap were not present in the incoming data
                for (const [id, itemToDelete] of existingItemsMap.entries()) {
                    console.log(`[processPhotos] Deleting array item from DB: ${fullLoggingPath} with ID: ${id}`);
                    // Logic to delete associated Cloudinary photos for the removed item
                    const photosToDeleteFromRemovedItem = [];
                    // Helper function to find all public_ids within a given object based on its schema
                    const findPublicIdsInObject = (obj, subSchema) => {
                        for (const subKey in subSchema.paths) {
                            const subSchemaPath = subSchema.paths[subKey];
                            if (subSchemaPath.instance === "String" && subSchemaPath.path.endsWith("photo")) {
                                const publicIdField = `${subSchemaPath.path}_public_id`;
                                // Adjusting for nested photo fields like 'nested.photo_public_id'
                                const nestedParts = subSchemaPath.path.split('.');
                                let currentPhotoObj = obj;
                                for (let k = 0; k < nestedParts.length - 1; k++) {
                                    currentPhotoObj = currentPhotoObj?.[nestedParts[k]];
                                    if (!currentPhotoObj) break;
                                }
                                if (currentPhotoObj && currentPhotoObj[publicIdField.split('.').pop()]) {
                                    photosToDeleteFromRemovedItem.push(currentPhotoObj[publicIdField.split('.').pop()]);
                                }
                            } else if (subSchemaPath.instance === "Embedded" && subSchemaPath.schema && obj?.[subSchemaPath.path]) {
                                findPublicIdsInObject(obj[subSchemaPath.path], subSchemaPath.schema);
                            }
                            // Note: We don't recurse into arrays here as we're deleting the parent array item itself
                        }
                    };
                    findPublicIdsInObject(itemToDelete, arraySubSchema); // Find photos in the item being deleted

                    if (photosToDeleteFromRemovedItem.length > 0) {
                        try {
                            console.log(`[processPhotos] Deleting ${photosToDeleteFromRemovedItem.length} photos for removed array item ${id}`);
                            await Promise.all(photosToDeleteFromRemovedItem.map(publicId => deleteFromCloudinary(publicId)));
                        } catch (error) {
                            console.error(`[processPhotos] Error deleting photos for removed array item ${id}: ${error.message}`);
                        }
                    }
                }

                // Replace the entire Mongoose array for the current fieldNameInSchema
                // Mongoose's .set() on an array path triggers replacement and proper change tracking.
                targetObj.set(fieldNameInSchema, newArrayForMongoose);
                console.log(`[processPhotos] Updated array field "${fullLoggingPath}" with ${newArrayForMongoose.length} items.`);

            } else if (incomingArrayData === null || incomingArrayData === '') {
                // Client explicitly sent null/empty for the entire array, meaning clear it and delete its photos
                if (existingArrayData && Array.isArray(existingArrayData)) {
                    console.log(`[processPhotos] Clearing array field ${fullLoggingPath} and deleting associated photos.`);
                    const allArrayPhotosToDelete = [];
                    const findPublicIdsInObject = (obj, subSchema) => {
                        for (const subKey in subSchema.paths) {
                            const subSchemaPath = subSchema.paths[subKey];
                            if (subSchemaPath.instance === "String" && subSchemaPath.path.endsWith("photo")) {
                                const publicIdField = `${subSchemaPath.path}_public_id`;
                                const nestedParts = subSchemaPath.path.split('.');
                                let currentPhotoObj = obj;
                                for (let k = 0; k < nestedParts.length - 1; k++) {
                                    currentPhotoObj = currentPhotoObj?.[nestedParts[k]];
                                    if (!currentPhotoObj) break;
                                }
                                if (currentPhotoObj && currentPhotoObj[publicIdField.split('.').pop()]) {
                                    allArrayPhotosToDelete.push(currentPhotoObj[publicIdField.split('.').pop()]);
                                }
                            } else if (subSchemaPath.instance === "Embedded" && subSchemaPath.schema && obj?.[subSchemaPath.path]) {
                                findPublicIdsInObject(obj[subSchemaPath.path], subSchemaPath.schema);
                            }
                            // Note: We don't recurse into arrays here as we're deleting the parent array itself
                        }
                    };
                    existingArrayData.forEach(item => findPublicIdsInObject(item, arraySubSchema));

                    if (allArrayPhotosToDelete.length > 0) {
                        try {
                            await Promise.all(allArrayPhotosToDelete.map(publicId => deleteFromCloudinary(publicId)));
                        } catch (error) {
                            console.error(`[processPhotos] Error deleting all photos for cleared array ${fullLoggingPath}: ${error.message}`);
                        }
                    }
                }
                targetObj.set(fieldNameInSchema, []); // Clear the array in the Mongoose document
                console.log(`[processPhotos] Array field "${fullLoggingPath}" cleared.`);
            } else {
                console.log(`[processPhotos] Array data for ${fullLoggingPath} is missing or not an array in incoming data. Retaining existing (if any).`);
                // If incomingArrayData is neither an array nor explicit null/empty,
                // and there's an existing array, we should retain it.
                // Mongoose's .set() won't do anything if `newValue` is undefined,
                // so the existing value will be kept.
            }
        }
        // --- Handle Nested Objects (Embedded documents - recursive call) ---
        else if (schemaPath.instance === "Embedded" && schemaPath.schema) {
            console.log(`[processPhotos] Found Embedded Object field: "${fullLoggingPath}"`);
            let nestedTargetObj = targetObj[fieldNameInSchema]; // The Mongoose subdocument for the nested object
            const incomingNestedData = incomingDataForCurrentLevel?.[fieldNameInSchema];

            // If incoming data specifically sets this nested object to null/empty string, handle deletion of its photos
            if ((incomingNestedData === null || incomingNestedData === '') && nestedTargetObj) {
                console.log(`[processPhotos] Explicit removal requested for embedded object ${fullLoggingPath}. Deleting its photos.`);
                const photosToDeleteInNestedObj = [];
                const findPublicIdsInObject = (obj, subSchema) => {
                    for (const subKey in subSchema.paths) {
                        const subSchemaPath = subSchema.paths[subKey];
                        if (subSchemaPath.instance === "String" && subSchemaPath.path.endsWith("photo")) {
                            const publicIdField = `${subSchemaPath.path}_public_id`;
                            const nestedParts = subSchemaPath.path.split('.');
                            let currentPhotoObj = obj;
                            for (let k = 0; k < nestedParts.length - 1; k++) {
                                currentPhotoObj = currentPhotoObj?.[nestedParts[k]];
                                if (!currentPhotoObj) break;
                            }
                            if (currentPhotoObj && currentPhotoObj[publicIdField.split('.').pop()]) {
                                photosToDeleteInNestedObj.push(currentPhotoObj[publicIdField.split('.').pop()]);
                            }
                        } else if (subSchemaPath.instance === "Embedded" && subSchemaPath.schema && obj?.[subSchemaPath.path]) {
                            findPublicIdsInObject(obj[subSchemaPath.path], subSchemaPath.schema);
                        } else if (subSchemaPath.instance === "Array" && subSchemaPath.caster && subSchemaPath.caster.schema && obj?.[subSchemaPath.path]) {
                            obj[subSchemaPath.path].forEach(item => findPublicIdsInObject(item, subSchemaPath.caster.schema));
                        }
                    }
                };
                findPublicIdsInObject(nestedTargetObj, schemaPath.schema); // Find photos in the nested object being cleared

                if (photosToDeleteInNestedObj.length > 0) {
                    try {
                        await Promise.all(photosToDeleteInNestedObj.map(publicId => deleteFromCloudinary(publicId)));
                    } catch (error) {
                        console.error(`[processPhotos] Error deleting photos for cleared embedded object ${fullLoggingPath}: ${error.message}`);
                    }
                }
                targetObj.set(fieldNameInSchema, undefined); // Set to undefined to effectively remove the subdocument
                console.log(`[processPhotos] Embedded object "${fullLoggingPath}" cleared from document.`);
            } else if (incomingNestedData && typeof incomingNestedData === 'object' && !Array.isArray(incomingNestedData)) {
                 // If incoming data for this nested object exists and is a valid object
                if (!nestedTargetObj) {
                    // If the subdocument doesn't exist yet in Mongoose document, create it
                    nestedTargetObj = targetObj[fieldNameInSchema] = {};
                }
                // Merge incoming scalar/primitive text data into the nested Mongoose object.
                // Fields that are photos or deeper nested structures will be handled by further recursion.
                for (const k in incomingNestedData) {
                    const nestedSchemaPath = schemaPath.schema.paths[k];
                    if (nestedSchemaPath && nestedSchemaPath.instance !== "Array" && nestedSchemaPath.instance !== "Embedded" && !nestedSchemaPath.path.endsWith("photo") && !nestedSchemaPath.path.endsWith("public_id")) {
                        nestedTargetObj.set(k, incomingNestedData[k]);
                    }
                }
                // Recursively call for the nested object.
                await processPhotos(
                    nestedTargetObj,
                    schemaPath.schema,
                    `${currentPathPrefix ? `${currentPathPrefix}_` : ""}${fieldNameInSchema}`,
                    uploadedFiles,
                    incomingNestedData // Pass the specific incoming data for this nested level
                );
            } else {
                console.log(`[processPhotos] Embedded object data for ${fullLoggingPath} is missing or invalid in incoming data. Retaining existing (if any).`);
                // If client didn't send this nested object's data, or sent it invalid,
                // and an existing one exists, retain it. No action needed here.
            }
        }
        // Scalar fields that are not photos or arrays/embedded documents are handled
        // in the main controller using `quotation.set()` or `categoryItem.set()`.
    }
    console.log(
        `[processPhotos] END Processing Level: currentPathPrefix = "${currentPathPrefix}"`
    );
};





// //update quotation
// export const updateQuotation = asyncHandler(async (req, res) => {
//   const { quotation_id } = req.params; // quotation_id is now always from params
//   let {
//     customer_id,
//     reference_no,
//     delivery_date,
//     delivery_address,
//     contact_person_name,
//     contact_phone,
//     timeZone,
//     room_name,
//     isNewRoom, // Optional: if provided, we're dealing with room/category data
//     category_id, // Optional: if provided, we're dealing with category data
//     category_data, // Optional: if provided, actual category data payload (JSON string)
//     category_data_item_id, // Optional: if provided, means we're updating an existing category_data item
//   } = req.body; // All other fields from body

//   const uploadedFiles = req.files; // All files uploaded by Multer

//   console.log(`--- START updateQuotation Controller ---`);
//   console.log(`Quotation ID from params: ${quotation_id}`);
//   console.log("Incoming Request Body (excluding files):", req.body);
//   console.log("Incoming Files (from Multer):", uploadedFiles);

//   if (!quotation_id) {
//     res.status(400);
//     throw new Error("Missing quotation ID in parameters.");
//   }
//   if (!customer_id) {
//     res.status(400);
//     throw new Error("Missing required field: customer_id in request body.");
//   }

//   // 1. Find the quotation
//   const quotation = await QuotationModel.findOne({
//     _id: quotation_id,
//     isDeleted: false,
//   });

//   if (!quotation) {
//     res.status(404);
//     throw new Error("Quotation not found.");
//   }

//   // Optional: Authorization check - ensure the customer_id matches for existing quotation
//   // if (quotation.customer_id.toString() !== customer_id) {
//   //     res.status(403); // Forbidden
//   //     throw new Error("Customer ID mismatch for existing quotation. Not authorized to update.");
//   // }

//   // 2. Update top-level quotation fields (if provided in the body)
//   // Only update if the field is present in req.body
//   if (reference_no !== undefined) quotation.set("reference_no", reference_no);
//   if (delivery_date !== undefined)
//     quotation.set("delivery_date", delivery_date);
//   if (delivery_address !== undefined)
//     quotation.set("delivery_address", delivery_address);
//   if (contact_person_name !== undefined)
//     quotation.set("contact_person_name", contact_person_name);
//   if (contact_phone !== undefined)
//     quotation.set("contact_phone", contact_phone);
//   if (timeZone !== undefined) quotation.set("timeZone", timeZone);
//   // Also allow customer_id to be updated at the top level if needed
//   if (customer_id !== undefined) quotation.set("customer_id", customer_id);

//   // 3. Handle Room and Category Data (ONLY if relevant fields are provided)
//   if(room_name && isNewRoom === true){
    
//     rooms.push({
//       room_name: room_name,
//       category_data: []
//     })
//    res.status(200).json({
//     success: true,
//     message: "Room added successfully",
//     data: rooms
//    })
//   }
//   let parsedCategoryData = null;
//   if (room_name && category_id && category_data !== undefined) {
//     // Parse category_data JSON string
//     try {
//       parsedCategoryData =
//         typeof category_data === "string"
//           ? JSON.parse(category_data)
//           : category_data;
//       if (
//         typeof parsedCategoryData !== "object" ||
//         parsedCategoryData === null
//       ) {
//         res.status(400);
//         throw new Error(
//           "Invalid category_data format. Expected an object or JSON string."
//         );
//       }
//       console.log(
//         "Parsed category_data for room/category item updates:",
//         parsedCategoryData
//       );
//     } catch (e) {
//       res.status(400);
//       throw new Error(
//         "Invalid JSON format for 'category_data' in request body: " + e.message
//       );
//     }

//     const categoryMaster = await CategoryModel.findById(category_id);
//     if (!categoryMaster) {
//       res.status(400);
//       throw new Error(
//         "Invalid category_id. Category not found in master list."
//       );
//     }

//     const category_type = categoryMaster.name;
//     // Add category_id and category_type to the parsed data for the subdocument
//     parsedCategoryData.category_id = category_id;
//     parsedCategoryData.category_type = category_type;

//     // Find or create the room
//     let room = quotation.rooms.find((r) => r.room_name === room_name);
//     if (!room) {
//       quotation.rooms.push({ room_name, category_data: [] });
//       room = quotation.rooms[quotation.rooms.length - 1];
//       console.log(`Room '${room_name}' not found. Created new room.`);
//     } else {
//       console.log(`Found existing room: '${room_name}'.`);
//     }

//     // Determine the correct discriminator schema for the category type
//     const categoryDataPath = QuotationModel.schema
//       .path("rooms")
//       .schema.path("category_data");
//     const discriminatorModel =
//       categoryDataPath.caster.discriminators?.[category_type];

//     if (!discriminatorModel) {
//       res.status(400);
//       throw new Error(
//         `Discriminator schema not found for category_type: "${category_type}". Please check your model definitions.`
//       );
//     }

//     let targetCategoryItem; // This will be the Mongoose subdocument instance to work with

//     if (category_data_item_id) {
//       // Case A: Updating an existing category_data item
//       targetCategoryItem = room.category_data.id(category_data_item_id);
//       if (!targetCategoryItem) {
//         res.status(404);
//         throw new Error(
//           `Category data item with ID '${category_data_item_id}' not found in room '${room_name}'.`
//         );
//       }
//       console.log(
//         `Updating existing category data item with ID: ${category_data_item_id}`
//       );

//       // Apply non-file related data from parsedCategoryData to the existing Mongoose subdocument
//       const currentCategorySchema = discriminatorModel.schema;
//       for (const key in parsedCategoryData) {
//         if (parsedCategoryData.hasOwnProperty(key)) {
//           const newValue = parsedCategoryData[key];
//           const schemaPathForField = currentCategorySchema.paths[key];
//           const isEmbeddedDocument =
//             schemaPathForField?.instance === "Embedded" &&
//             schemaPathForField?.schema;
//           const isArrayField =
//             schemaPathForField?.instance === "Array" &&
//             schemaPathForField?.caster?.schema;
//           const isPhotoField =
//             schemaPathForField?.instance === "String" &&
//             schemaPathForField.path.endsWith("photo");

//           // Only set scalar fields directly. Nested objects/arrays/photos are handled by `processPhotos`.
//           if (
//             !isEmbeddedDocument &&
//             !isArrayField &&
//             !isPhotoField &&
//             !schemaPathForField?.path.endsWith("_public_id")
//           ) {
//             targetCategoryItem.set(key, newValue);
//             console.log(
//               `Set scalar field '${key}' on existing item to:`,
//               newValue
//             );
//           }
//           // For embedded documents, let processPhotos manage creation/updates including their internal scalars
//           // For arrays, processPhotos completely manages the array content (add/update/delete items)
//           // For photo fields, processPhotos handles setting URL/public_id and old photo deletion
//         }
//       }
//     } else {
//       // Case B: Adding a new category_data item to the room
//       targetCategoryItem = new discriminatorModel(parsedCategoryData);
//       room.category_data.push(targetCategoryItem);
//       console.log(`Adding new category data item to room: ${room_name}`);
//     }

//     // Now, process all photo fields within the targetCategoryItem (whether new or updated)
//     // This function will handle uploads, deletions, and setting URL/public_id.
//     console.log("Initiating file processing for category data item...");
//     await processPhotos(
//       targetCategoryItem,
//       discriminatorModel.schema,
//       "",
//       uploadedFiles,
//       parsedCategoryData
//     );
//   } else {
//     console.log(
//       "No room, category_id, or category_data provided. Skipping room/category item updates."
//     );
//   }

//   // 4. Save the quotation document
//   await quotation.save();

//   // 5. Send response
//   res.status(200).json({
//     success: true,
//     message: "Quotation updated successfully",
//     quotation_id: quotation._id,

//     category_data_item_id: category_data_item_id,
//     quotation,
//   });
// });

//update quotation
export const updateQuotation = asyncHandler(async (req, res) => {
  const { quotation_id } = req.params; // quotation_id is now always from params
  let {
    customer_id,
    reference_no,
    delivery_date,
    delivery_address,
    contact_person_name,
    contact_phone,
    timeZone,
    room_name, // Only used for initial room creation
    room_id, // Used for finding existing rooms for category data updates
    isNewRoom, // Optional: if true and room_name, only create new room and return its _id
    category_id, // Optional: if provided, we're dealing with category data
    category_data, // Optional: if provided, actual category data payload (JSON string)
    category_data_item_id, // Optional: if provided, means we're updating an existing category_data item
  } = req.body; // All other fields from body

  const uploadedFiles = req.files; // All files uploaded by Multer

  console.log(`--- START updateQuotation Controller ---`);
  console.log(`Quotation ID from params: ${quotation_id}`);
  console.log("Incoming Request Body (excluding files):", req.body);
  console.log("Incoming Files (from Multer):", uploadedFiles);

  if (!quotation_id) {
    res.status(400);
    throw new Error("Missing quotation ID in parameters.");
  }
  if (!customer_id) {
    res.status(400);
    throw new Error("Missing required field: customer_id in request body.");
  }

  // 1. Find the quotation
  const quotation = await QuotationModel.findOne({
    _id: quotation_id,
    isDeleted: false,
  });

  if (!quotation) {
    res.status(404);
    throw new Error("Quotation not found.");
  }

  // Optional: Authorization check - ensure the customer_id matches for existing quotation
  // if (quotation.customer_id.toString() !== customer_id) {
  //     res.status(403); // Forbidden
  //     throw new Error("Customer ID mismatch for existing quotation. Not authorized to update.");
  // }

  // 2. Update top-level quotation fields (if provided in the body)
  if (reference_no !== undefined) quotation.set("reference_no", reference_no);
  if (delivery_date !== undefined)
    quotation.set("delivery_date", delivery_date);
  if (delivery_address !== undefined)
    quotation.set("delivery_address", delivery_address);
  if (contact_person_name !== undefined)
    quotation.set("contact_person_name", contact_person_name);
  if (contact_phone !== undefined)
    quotation.set("contact_phone", contact_phone);
  if (timeZone !== undefined) quotation.set("timeZone", timeZone);
  // Allow customer_id to be updated at the top level if needed
  if (customer_id !== undefined) quotation.set("customer_id", customer_id);

  // --- Special Case: Create a new empty room ---
  // This happens if isNewRoom is true, room_name is provided, but no category_id/category_data
  if (
    isNewRoom === "true" &&
    room_name &&
    !category_id &&
    category_data === undefined
  ) {
    // Check if a room with this name already exists to prevent duplicates if trying to add new
    const existingRoomByName = quotation.rooms.find(
      (r) => r.room_name === room_name
    );
    if (existingRoomByName) {
      res.status(400); // Conflict
      throw new Error(
        `Room with name '${room_name}' already exists in this quotation.`
      );
    }

    const newRoom = {
      room_name: room_name,
      category_data: [],
    };
    quotation.rooms.push(newRoom);

    await quotation.save(); // Save the quotation with the new room

    // Send response specifically for new room creation
    return res.status(201).json({
      // 201 Created is appropriate for new resource
      success: true,
      message: "New room added successfully to quotation.",
      quotation_id: quotation?._id,
      room_id: newRoom?._id, // Send back the ID of the newly created room
      room_name: newRoom?.room_name,
      // updatedQuotation: quotation, // Optional: send full quotation too
    });
  }

  // --- Handle Room and Category Data (for existing rooms or combined new room + category data) ---
  let targetRoom = null;
  let targetCategoryItem = null;

  if (room_id) {
    // If room_id is provided, find the room by its ID
    targetRoom = quotation.rooms.id(room_id);
    if (!targetRoom) {
      res.status(404);
      throw new Error(`Room with ID '${room_id}' not found in this quotation.`);
    }
    console.log(`Found existing room by ID: '${room_id}'.`);
  } else if (room_name) {
    // Fallback to room_name if room_id is not provided (e.g., if a new room + category item are created together)
    targetRoom = quotation.rooms.find((r) => r.room_name === room_name);
    if (!targetRoom) {
      // If room_name is provided but no room_id, and room doesn't exist, create it.
      // This caters to the "create room AND add first category item" scenario.
      quotation.rooms.push({ room_name, category_data: [] });
      targetRoom = quotation.rooms[quotation.rooms.length - 1]; // Get the newly added room instance
      console.log(
        `Room '${room_name}' not found. Creating new room for category data.`
      );
    } else {
      console.log(`Found existing room by name: '${room_name}'.`);
    }
  } else {
    // If neither room_id nor room_name is provided, and we are expecting to handle category data, this is an error.
    // Or it means only top-level quotation fields are being updated (which is handled above).
    if (category_id || category_data !== undefined || category_data_item_id) {
      res.status(400);
      throw new Error(
        "Missing room_id or room_name to associate category data."
      );
    }
  }

  // Only proceed with category_data logic if a targetRoom is found/created AND relevant fields are provided
  if (targetRoom && category_id && category_data !== undefined) {
    // Parse category_data JSON string
    let parsedCategoryData = null;
    try {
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
      console.log(
        "Parsed category_data for room/category item updates:",
        parsedCategoryData
      );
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
    // Add category_id and category_type to the parsed data for the subdocument
    parsedCategoryData.category_id = category_id;
    parsedCategoryData.category_type = category_type;

    // Determine the correct discriminator schema for the category type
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
      console.log(
        `Updating existing category data item with ID: ${category_data_item_id}`
      );

      // Apply non-file related data from parsedCategoryData to the existing Mongoose subdocument
      const currentCategorySchema = discriminatorModel.schema;
      for (const key in parsedCategoryData) {
        if (parsedCategoryData.hasOwnProperty(key)) {
          const newValue = parsedCategoryData[key];
          const schemaPathForField = currentCategorySchema.paths[key];
          const isEmbeddedDocument =
            schemaPathForField?.instance === "Embedded" &&
            schemaPathForField?.schema;
          const isArrayField =
            schemaPathForField?.instance === "Array" &&
            schemaPathForField?.caster?.schema;
          const isPhotoField =
            schemaPathForField?.instance === "String" &&
            schemaPathForField.path.endsWith("photo");

          // Only set scalar fields directly. Nested objects/arrays/photos are handled by `processPhotos`.
          if (
            !isEmbeddedDocument &&
            !isArrayField &&
            !isPhotoField &&
            !schemaPathForField?.path.endsWith("_public_id")
          ) {
            targetCategoryItem.set(key, newValue);
            console.log(
              `Set scalar field '${key}' on existing item to:`,
              newValue
            );
          }
        }
      }
    } else if (
      category_data_item_id === "" ||
      category_data_item_id === null ||
      category_data_item_id === undefined
    ) {
      // Case B: Adding a new category_data item to the room
      targetCategoryItem = new discriminatorModel(parsedCategoryData); // Correct way to create a new subdocument with its type
      targetRoom.category_data.push(targetCategoryItem);
      console.log(
        `Adding new category data item to room: ${targetRoom.room_name}`
      );
    }

    // Now, process all photo fields within the targetCategoryItem (whether new or updated)
    console.log("Initiating file processing for category data item...");
    await processPhotos(
      targetCategoryItem,
      discriminatorModel.schema,
      "",
      uploadedFiles,
      parsedCategoryData
    );
  } else {
    // This block is for cases where no category_id or category_data was provided,
    // which means only top-level quotation updates are occurring.
    console.log(
      "No room-specific category_id or category_data provided. Skipping category item updates."
    );
  }

  // 4. Save the quotation document (this will save all remaining changes)
  await quotation.save();

  const data = {
    success: true,
    message: "Quotation updated successfully",
    quotation_id: quotation?._id,
    room_id: targetRoom?._id,

    updatedQuotation: quotation, // Send the full updated quotation back
  };

  // Conditionally include room_id if a room was targeted/created
  if (targetRoom) {
    data.room_id = targetRoom._id;
  }

  // Conditionally include category_data_item_id if a category item was involved in this operation
  if (targetCategoryItem) {
    data.category_data_item_id = targetCategoryItem._id; // This is the ID of the item that was just created/updated
  }

  // 5. Send response for general updates or category data operations
  res.status(200).json({
    
    data, // Send the full updated quotation back
  });
});