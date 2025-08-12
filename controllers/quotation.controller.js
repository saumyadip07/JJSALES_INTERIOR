//----------------------------------------------------------------------------------------------
// Full working code
import asyncHandler from "express-async-handler";
import QuotationModel from "../models/quotation.model.js";
import CategoryModel from "../models/category.model.js";
import CustomerModel from "../models/customer.model.js";
import {
  uploadToCloudinary,
  deleteFromCloudinary,
} from "../utils/uploadToCloudinary.js";

import mongoose from "mongoose";
import filesModel from "../models/file.model.js";
import { generateQuotationId } from "../helper/randomNumberGenerator.js";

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
      : "Quotation creation started ",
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
//   const { name, page, limit } = req.query;
//   const query = {
//     isDeleted: false,
//   };

//   if (name) {
//     query.$or = [
//       {
//         full_name: {
//           $regex: name,
//           $options: "i",
//         },
//       },
//       { quotationId: name },
//     ];
//   }

//   const pageNum = parseInt(page) || 1;
//   const pageLimit = parseInt(limit) || 10;
//   const skip = (pageNum - 1) * pageLimit;
//   const total = await QuotationModel.countDocuments();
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
//   ]; // your known types


//   const quotations = await QuotationModel.aggregate([
//     { $match: query },
//     { $unwind: { path: "$rooms", preserveNullAndEmptyArrays: true } },
//     {
//       $unwind: {
//         path: "$rooms.category_data",
//         preserveNullAndEmptyArrays: true,
//       },
//     },
//     {
//       $group: {
//         _id: {
//           quotationId: "$quotationId",
//           full_name: "$full_name",
//           createdAt: "$createdAt",
//           delivery_date: "$delivery_date",
//         },
//         categories: {
//           $push: {
//             k: {
//               $toLower: {
//                 $ifNull: ["$rooms.category_data.category_type", null],
//               },
//             },
//             v: {
//               $cond: [
//                 { $ifNull: ["$rooms.category_data.category_type", false] },
//                 1,
//                 0,
//               ],
//             },
//           },
//         },
//       },
//     },
//     {
//       $project: {
//         _id: 0,
//         quotationId: "$_id.quotationId",
//         full_name: "$_id.full_name",
//         createdAt: {
//           $dateToString: { format: "%Y-%m-%d", date: "$_id.createdAt" },
//         },
//         delivery_date: {
//           $dateToString: { format: "%Y-%m-%d", date: "$_id.delivery_date" },
//         },
//         items: {
//           $mergeObjects: [
//             // Default zero values for all known categories
//             allCategories.reduce((acc, cat) => ({ ...acc, [cat]: 0 }), {}),
//             // Actual counts from DB
//             { $arrayToObject: "$categories" },
//           ],
//         },
//       },
//     },
//     { $skip: skip },
//     { $limit: pageLimit },
//   ]);

//   res.status(200).json({
//     success: true,
//     message: "Quotations fetched successfully",
//     data: quotations,
//     total: total,
//     count: count,
//     page: page,
//     limit: limit,
//     totalPages: Math.ceil(total / limit),
//   });
// });


export const getAllQuotations = asyncHandler(async (req, res) => {
  const { name, page, limit } = req.query;
  const query = { isDeleted: false };

  if (name) {
    query.$or = [
      { full_name: { $regex: name, $options: "i" } },
      { quotationId: name },
    ];
  }

  const pageNum = parseInt(page) || 1;
  const pageLimit = parseInt(limit) || 10;
  const skip = (pageNum - 1) * pageLimit;
  const total = await QuotationModel.countDocuments();
  const count = await QuotationModel.countDocuments(query);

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

 const quotations = await QuotationModel.aggregate([
   { $match: query },

   { $unwind: { path: "$rooms", preserveNullAndEmptyArrays: true } },
   {
     $unwind: {
       path: "$rooms.category_data",
       preserveNullAndEmptyArrays: true,
     },
   },

   // Group by quotationId + category
   {
     $group: {
       _id: {
         quotationId: "$quotationId",
         full_name: "$full_name",
         createdAt: "$createdAt",
         delivery_date: "$delivery_date",
         category: {
           $ifNull: ["$rooms.category_data.category_type", null],
         },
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
     },
   },

   // Group back to quotation level
   {
     $group: {
       _id: {
         quotationId: "$_id.quotationId",
         full_name: "$_id.full_name",
         createdAt: "$_id.createdAt",
         delivery_date: "$_id.delivery_date",
       },
       categories: {
         $push: {
           k: { $ifNull: ["$_id.category", "Unknown"] },
           v: "$count",
         },
       },
     },
   },

   // Ensure only valid k/v pairs are sent to $arrayToObject
   {
     $project: {
       _id: 0,
       quotationId: "$_id.quotationId",
       full_name: "$_id.full_name",
       createdAt: {
         $dateToString: { format: "%Y-%m-%d", date: "$_id.createdAt" },
       },
       delivery_date: {
         $dateToString: { format: "%Y-%m-%d", date: "$_id.delivery_date" },
       },
       items: {
         $mergeObjects: [
           // Default 0 for all categories
           allCategories.reduce((acc, cat) => ({ ...acc, [cat]: 0 }), {}),
           // Convert categories array to object, but only valid ones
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
     },
   },

   { $skip: skip },
   { $limit: pageLimit },
 ]);


  res.status(200).json({
    success: true,
    message: "Quotations fetched successfully",
    data: quotations,
    total,
    count,
    page: pageNum,
    limit: pageLimit,
    totalPages: Math.ceil(total / pageLimit),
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
@route   GET /quotation/:quotation_id/:room_id
@access  Private
*/

// export const getCategoryData = asyncHandler(async (req, res) => {
//   const { quotation_id, room_id } = req.params;
//   const { category_id } = req.query;

//   const quotation = await QuotationModel.findOne({
//     _id: quotation_id,
//     isDeleted: false,
//   }).lean();

//   if (!quotation) {
//     res.status(404);
//     throw new Error("Quotation not found");
//   }

//   const room = quotation.rooms.find((room) => room._id.toString() === room_id);

//   if (!room) {
//     res.status(404);
//     throw new Error("Room not found");
//   }

//   let categoryDataList;
//   if (!category_id) {
//     categoryDataList = room.category_data;

//     //line added to remove category_id and category_type
//     categoryDataList = categoryDataList.map(
//       ({ category_id, category_type, ...rest }) => {
//         return rest;
//       }
//     );
//     if (!categoryDataList || categoryDataList.length === 0) {
//       categoryDataList = [];
//     }
//   }

//   if (category_id) {
//     categoryDataList = room.category_data.filter(
//       (categoryData) => categoryData.category_id.toString() === category_id
//     );

//     //line added to remove category_id and category_type
//     categoryDataList = categoryDataList.map(
//       ({ category_id, category_type, ...rest }) => {
//         return rest;
//       }
//     );

//     if (!categoryDataList || categoryDataList.length === 0) {
//       categoryDataList = [];
//     }
//   }

//   res.status(200).json({
//     success: true,
//     message: "Category data fetched successfully",
//     data: [{ room_id: room_id, room_name: room.room_name, categoryDataList }],
//   });
// });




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

  const customer = await CustomerModel.findById(customer_id).select(
    "+full_name"
  );

  const quotationId = await generateQuotationId();
  // 1. Create the base quotation document
  const newQuotation = await QuotationModel.create({
    customer_id,
    full_name: customer?.full_name,
    reference_no,
    delivery_address,
    delivery_date,
    contact_person_name,
    contact_phone,
    timeZone,
    quotationId,
  });

  if (!newQuotation) {
    res.status(400);
    throw new Error("Failed to create quotation");
  }

  // 2. Generate a new ObjectId for the default room
  const defaultRoomId = new mongoose.Types.ObjectId();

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
// const _findPublicIdsInObject = (obj, subSchema, publicIdsToCollect) => {
//   if (!obj || !subSchema || !subSchema.paths) {
//     return;
//   }

//   for (const subKey in subSchema.paths) {
//     const subSchemaPath = subSchema.paths[subKey];
//     if (
//       subSchemaPath.instance === "String" &&
//       subSchemaPath.path.endsWith("photo")
//     ) {
//       const publicIdField = `${subSchemaPath.path}_public_id`;
//       const pathParts = subSchemaPath.path.split(".");
//       let currentPhotoObj = obj;
//       let publicIdValue = null;

//       if (pathParts.length > 1) {
//         let tempObj = obj;
//         for (let k = 0; k < pathParts.length - 1; k++) {
//           tempObj = tempObj?.[pathParts[k]];
//           if (!tempObj) break;
//         }
//         if (tempObj) {
//           publicIdValue = tempObj[publicIdField.split(".").pop()];
//         }
//       } else {
//         publicIdValue = obj[publicIdField];
//       }

//       if (publicIdValue) {
//         publicIdsToCollect.push(publicIdValue);
//       }
//     } else if (
//       subSchemaPath.instance === "Embedded" &&
//       subSchemaPath.schema &&
//       obj?.[subSchemaPath.path]
//     ) {
//       _findPublicIdsInObject(
//         obj[subSchemaPath.path],
//         subSchemaPath.schema,
//         publicIdsToCollect
//       );
//     } else if (
//       subSchemaPath.instance === "Array" &&
//       subSchemaPath.caster &&
//       subSchemaPath.caster.schema &&
//       obj?.[subSchemaPath.path] &&
//       Array.isArray(obj[subSchemaPath.path])
//     ) {
//       obj[subSchemaPath.path].forEach((item) =>
//         _findPublicIdsInObject(
//           item,
//           subSchemaPath.caster.schema,
//           publicIdsToCollect
//         )
//       );
//     }
//   }
// };

// const processPhotos = async (
//   targetObj,
//   schema,
//   currentPathPrefix = "",
//   uploadedFiles,
//   incomingDataForCurrentLevel = null
// ) => {
//   console.log(
//     `[processPhotos] START Processing Level: currentPathPrefix = "${currentPathPrefix}"`
//   );
//   if (!targetObj) {
//     console.warn(
//       `[processPhotos] Target object is null/undefined at prefix: ${currentPathPrefix}. Skipping processing for this path.`
//     );
//     return;
//   }

//   for (const key in schema.paths) {
//     const schemaPath = schema.paths[key];
//     const fieldNameInSchema = schemaPath.path;
//     const fullLoggingPath = currentPathPrefix
//       ? `${currentPathPrefix}.${fieldNameInSchema}`
//       : fieldNameInSchema;

//     console.log(
//       `[processPhotos] Checking field (Schema Path: "${fullLoggingPath}") (Mongoose Instance: ${schemaPath.instance})`
//     );

//     // --- Handle 'photo' fields directly ---
//     if (
//       schemaPath.instance === "String" &&
//       fieldNameInSchema.endsWith("photo")
//     ) {
//       let multerFileKey;
//       if (currentPathPrefix) {
//         multerFileKey = `${currentPathPrefix.replace(
//           /\./g,
//           "_"
//         )}_${fieldNameInSchema.replace(/\./g, "_")}`;
//       } else {
//         multerFileKey = fieldNameInSchema.replace(/\./g, "_");
//       }

//       console.log(
//         `[processPhotos] Potential photo field found: "${fullLoggingPath}". Calculated Multer Key: "${multerFileKey}"`
//       );

//       const newFile = uploadedFiles?.[multerFileKey]?.[0];
//       const oldPublicId = targetObj.get(`${fieldNameInSchema}_public_id`);

//       console.log(
//         `[processPhotos] New file for Multer Key '${multerFileKey}': ${
//           newFile ? "FOUND" : "NOT FOUND"
//         }. Existing Public ID: ${oldPublicId}`
//       );

//       // Get the value of this photo field from the incoming JSON data
//       // This needs to correctly traverse nested incomingDataForCurrentLevel
//       let incomingPhotoValue = undefined;
//       if (
//         incomingDataForCurrentLevel &&
//         typeof incomingDataForCurrentLevel === "object"
//       ) {
//         const parts = fieldNameInSchema.split(".");
//         let currentIncomingCheck = incomingDataForCurrentLevel;
//         for (let i = 0; i < parts.length; i++) {
//           if (
//             currentIncomingCheck &&
//             typeof currentIncomingCheck === "object" &&
//             parts[i] in currentIncomingCheck
//           ) {
//             currentIncomingCheck = currentIncomingCheck[parts[i]];
//           } else {
//             currentIncomingCheck = undefined;
//             break;
//           }
//         }
//         incomingPhotoValue = currentIncomingCheck;
//       }

//       if (newFile) {
//         // Case 1: New file uploaded (replace existing or add new)
//         try {
//           const photoUploadResult = await handlePhotoUploadToUpdate(
//             newFile,
//             `quotation/${
//               targetObj.category_type
//                 ? targetObj.category_type.toLowerCase()
//                 : "general"
//             }/${currentPathPrefix || "root"}_photos`,
//             oldPublicId
//           );

//           if (photoUploadResult) {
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
//           throw error;
//         }
//       } else {
//         // Case 2: No new file. Check incoming JSON data for removal signal.
//         // The photo should be deleted if `incomingPhotoValue` is missing or explicitly null/empty string.
//         const shouldRemove =
//           incomingPhotoValue === undefined ||
//           incomingPhotoValue === null ||
//           incomingPhotoValue === "";

//         if (shouldRemove && oldPublicId) {
//           console.log(
//             `[processPhotos] Deletion requested (no file, no URL in JSON) for ${fullLoggingPath}. Deleting old photo.`
//           );
//           try {
//             await deleteFromCloudinary(oldPublicId);
//             targetObj.set(fieldNameInSchema, null);
//             targetObj.set(`${fieldNameInSchema}_public_id`, null);
//             console.log(
//               `[processPhotos] Successfully removed photo for ${fullLoggingPath}.`
//             );
//           } catch (error) {
//             console.error(
//               `[processPhotos] Error deleting photo for ${fullLoggingPath}: ${error.message}`
//             );
//           }
//         } else if (!shouldRemove) {
//           // This means incomingPhotoValue was present and not null/empty,
//           // so the client wants to keep the existing URL.
//           // No new file, no explicit removal signal, so keep existing.
//           console.log(
//             `[processPhotos] No new file and URL present in JSON for ${fullLoggingPath}. Retaining existing.`
//           );
//           // No action needed here; the values in targetObj are already correct from DB load
//           // or prior processing.
//         } else {
//           // This handles cases where oldPublicId was null but shouldRemove was true (nothing to delete)
//           // or if newFile was null, no explicit remove, and no existing public ID.
//           console.log(
//             `[processPhotos] No action needed for ${fullLoggingPath} (no file, no explicit removal, or no existing photo).`
//           );
//         }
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
//       const existingArrayData = targetObj[fieldNameInSchema];

//       let incomingArrayData = null;
//       if (
//         incomingDataForCurrentLevel &&
//         incomingDataForCurrentLevel[fieldNameInSchema]
//       ) {
//         incomingArrayData = incomingDataForCurrentLevel[fieldNameInSchema];
//       }

//       if (incomingArrayData && Array.isArray(incomingArrayData)) {
//         const existingItemsMap = new Map();
//         if (existingArrayData && Array.isArray(existingArrayData)) {
//           existingArrayData.forEach((item) => {
//             if (item._id) {
//               existingItemsMap.set(item._id.toString(), item);
//             }
//           });
//         }

//         const newArrayForMongoose = [];

//         for (let i = 0; i < incomingArrayData.length; i++) {
//           const incomingItem = incomingArrayData[i];
//           let currentArrayItem;

//           if (
//             incomingItem._id &&
//             existingItemsMap.has(incomingItem._id.toString())
//           ) {
//             currentArrayItem = existingItemsMap.get(
//               incomingItem._id.toString()
//             );
//             Object.assign(currentArrayItem, incomingItem); // Shallow merge for scalar fields
//             existingItemsMap.delete(incomingItem._id.toString());
//             console.log(
//               `[processPhotos] Updating existing array item ${fullLoggingPath}[${i}] with ID: ${incomingItem._id}`
//             );
//           } else {
//             // Create a new Mongoose subdocument instance
//             currentArrayItem =
//               targetObj[fieldNameInSchema].create(incomingItem);
//             console.log(
//               `[processPhotos] Adding new array item ${fullLoggingPath}[${i}]`
//             );
//           }

//           // Recursively process photos for the current array item
//           await processPhotos(
//             currentArrayItem,
//             arraySubSchema,
//             `${
//               currentPathPrefix ? `${currentPathPrefix}_` : ""
//             }${fieldNameInSchema}_${i}`,
//             uploadedFiles,
//             incomingItem // Pass the specific incoming item's data
//           );
//           newArrayForMongoose.push(currentArrayItem);
//         }

//         for (const [id, itemToDelete] of existingItemsMap.entries()) {
//           console.log(
//             `[processPhotos] Deleting array item from DB: ${fullLoggingPath} with ID: ${id}`
//           );
//           const photosToDeleteFromRemovedItem = [];
//           _findPublicIdsInObject(
//             itemToDelete,
//             arraySubSchema,
//             photosToDeleteFromRemovedItem
//           );

//           if (photosToDeleteFromRemovedItem.length > 0) {
//             try {
//               console.log(
//                 `[processPhotos] Deleting ${photosToDeleteFromRemovedItem.length} photos for removed array item ${id}`
//               );
//               await Promise.all(
//                 photosToDeleteFromRemovedItem.map((publicId) =>
//                   deleteFromCloudinary(publicId)
//                 )
//               );
//             } catch (error) {
//               console.error(
//                 `[processPhotos] Error deleting photos for removed array item ${id}: ${error.message}`
//               );
//             }
//           }
//         }

//         targetObj.set(fieldNameInSchema, newArrayForMongoose);
//         console.log(
//           `[processPhotos] Updated array field "${fullLoggingPath}" with ${newArrayForMongoose.length} items.`
//         );
//       } else if (incomingArrayData === null || incomingArrayData === "") {
//         // Client explicitly sent null/empty for the entire array
//         if (existingArrayData && Array.isArray(existingArrayData)) {
//           console.log(
//             `[processPhotos] Clearing array field ${fullLoggingPath} and deleting associated photos.`
//           );
//           const allArrayPhotosToDelete = [];
//           existingArrayData.forEach((item) =>
//             _findPublicIdsInObject(item, arraySubSchema, allArrayPhotosToDelete)
//           );

//           if (allArrayPhotosToDelete.length > 0) {
//             try {
//               await Promise.all(
//                 allArrayPhotosToDelete.map((publicId) =>
//                   deleteFromCloudinary(publicId)
//                 )
//               );
//             } catch (error) {
//               console.error(
//                 `[processPhotos] Error deleting all photos for cleared array ${fullLoggingPath}: ${error.message}`
//               );
//             }
//           }
//         }
//         targetObj.set(fieldNameInSchema, []);
//         console.log(
//           `[processPhotos] Array field "${fullLoggingPath}" cleared.`
//         );
//       } else {
//         // If incomingArrayData is undefined/not provided, but not explicitly null/empty
//         // This implies the array itself should be retained as is.
//         console.log(
//           `[processPhotos] Array data for ${fullLoggingPath} is missing or not an array in incoming data. Retaining existing (if any).`
//         );
//       }
//     }
//     // --- Handle Nested Objects (Embedded documents - recursive call) ---
//     else if (schemaPath.instance === "Embedded" && schemaPath.schema) {
//       console.log(
//         `[processPhotos] Found Embedded Object field: "${fullLoggingPath}"`
//       );
//       let nestedTargetObj = targetObj[fieldNameInSchema];
//       const incomingNestedData =
//         incomingDataForCurrentLevel?.[fieldNameInSchema];

//       // If incoming data specifically sets this nested object to null/empty string, handle deletion of its photos
//       // OR if incomingNestedData is undefined, it also signals removal based on the new logic.
//       const shouldRemoveNestedObj =
//         incomingNestedData === undefined ||
//         incomingNestedData === null ||
//         incomingNestedData === "";

//       if (shouldRemoveNestedObj && nestedTargetObj) {
//         console.log(
//           `[processPhotos] Explicit removal or omission requested for embedded object ${fullLoggingPath}. Deleting its photos.`
//         );
//         const photosToDeleteInNestedObj = [];
//         _findPublicIdsInObject(
//           nestedTargetObj,
//           schemaPath.schema,
//           photosToDeleteInNestedObj
//         );

//         if (photosToDeleteInNestedObj.length > 0) {
//           try {
//             await Promise.all(
//               photosToDeleteInNestedObj.map((publicId) =>
//                 deleteFromCloudinary(publicId)
//               )
//             );
//           } catch (error) {
//             console.error(
//               `[processPhotos] Error deleting photos for cleared embedded object ${fullLoggingPath}: ${error.message}`
//             );
//           }
//         }
//         targetObj.set(fieldNameInSchema, undefined); // Set to undefined to effectively remove the subdocument
//         console.log(
//           `[processPhotos] Embedded object "${fullLoggingPath}" cleared from document.`
//         );
//       } else if (
//         incomingNestedData &&
//         typeof incomingNestedData === "object" &&
//         !Array.isArray(incomingNestedData)
//       ) {
//         // If incoming data for this nested object exists and is a valid object
//         if (!nestedTargetObj) {
//           targetObj.set(fieldNameInSchema, {});
//           nestedTargetObj = targetObj[fieldNameInSchema];
//         }
//         for (const k in incomingNestedData) {
//           const nestedSchemaPath = schemaPath.schema.paths[k];
//           if (
//             nestedSchemaPath &&
//             nestedSchemaPath.instance !== "Array" &&
//             nestedSchemaPath.instance !== "Embedded" &&
//             !nestedSchemaPath.path.endsWith("photo") &&
//             !nestedSchemaPath.path.endsWith("public_id")
//           ) {
//             nestedTargetObj.set(k, incomingNestedData[k]);
//           }
//         }
//         await processPhotos(
//           nestedTargetObj,
//           schemaPath.schema,
//           `${
//             currentPathPrefix ? `${currentPathPrefix}_` : ""
//           }${fieldNameInSchema}`,
//           uploadedFiles,
//           incomingNestedData
//         );
//       } else {
//         // If incomingNestedData is invalid (e.g., an array, or not an object when it should be),
//         // but not explicitly undefined/null/empty, retain existing.
//         console.log(
//           `[processPhotos] Embedded object data for ${fullLoggingPath} is invalid in incoming data. Retaining existing (if any).`
//         );
//       }
//     }
//   }
//   console.log(
//     `[processPhotos] END Processing Level: currentPathPrefix = "${currentPathPrefix}"`
//   );
// };

//update quotation
// export const updateQuotation = asyncHandler(async (req, res) => {
//   const { quotation_id } = req.params;
//   let {
//     customer_id,
//     reference_no,
//     delivery_date,
//     delivery_address,
//     contact_person_name,
//     contact_phone,
//     timeZone,
//     room_name,
//     room_id,
//     isNewRoom,
//     category_id,
//     category_data, // This will be the JSON string from frontend
//     category_data_item_id,
//     // No need to deconstruct individual photo fields like sofa_photo, fabrics_0_photo here
//   } = req.body;

//   // You no longer need req.files if frontend sends URLs directly.
//   // However, if you have other file uploads that are NOT photos of quotation items,
//   // you might still need req.files for those. For now, assuming only quotation item photos.
//   const uploadedFiles = req.files; // Keep this if other files are still uploaded via Multer

//   console.log(`--- START updateQuotation Controller ---`);
//   console.log(`Quotation ID from params: ${quotation_id}`);
//   console.log("Incoming Request Body (excluding files):", req.body);
//   console.log("Incoming Files (from Multer):", uploadedFiles); // Still log if Multer is used for other things

//   if (!quotation_id) {
//     res.status(400);
//     throw new Error("Missing quotation ID in parameters.");
//   }
//   if (!customer_id) {
//     res.status(400);
//     throw new Error("Missing required field: customer_id in request body.");
//   }

//   const quotation = await QuotationModel.findOne({
//     _id: quotation_id,
//     isDeleted: false,
//   });

//   if (!quotation) {
//     res.status(404);
//     throw new Error("Quotation not found.");
//   }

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
//   if (customer_id !== undefined) quotation.set("customer_id", customer_id);

//   if (
//     isNewRoom === "true" &&
//     room_name &&
//     !category_id &&
//     category_data === undefined
//   ) {
//     const existingRoomByName = quotation.rooms.find(
//       (r) => r.room_name === room_name
//     );
//     if (existingRoomByName) {
//       res.status(400);
//       throw new Error(
//         `Room with name '${room_name}' already exists in this quotation.`
//       );
//     }

//     const newRoom = {
//       room_name: room_name,
//       category_data: [],
//     };
//     quotation.rooms.push(newRoom);

//     await quotation.save();

//     return res.status(201).json({
//       success: true,
//       message: "New room added successfully to quotation.",
//       quotation_id: quotation?._id,
//       room_id: newRoom?._id,
//       room_name: newRoom?.room_name,
//     });
//   }

//   let targetRoom = null;
//   let targetCategoryItem = null;

//   if (room_id) {
//     targetRoom = quotation.rooms.id(room_id);
//     if (!targetRoom) {
//       res.status(404);
//       throw new Error(`Room with ID '${room_id}' not found in this quotation.`);
//     }
//     console.log(`Found existing room by ID: '${room_id}'.`);
//   } else if (room_name) {
//     targetRoom = quotation.rooms.find((r) => r.room_name === room_name);
//     if (!targetRoom) {
//       quotation.rooms.push({ room_name, category_data: [] });
//       targetRoom = quotation.rooms[quotation.rooms.length - 1];
//       console.log(
//         `Room '${room_name}' not found. Creating new room for category data.`
//       );
//     } else {
//       console.log(`Found existing room by name: '${room_name}'.`);
//     }
//   } else {
//     if (category_id || category_data !== undefined || category_data_item_id) {
//       res.status(400);
//       throw new Error(
//         "Missing room_id or room_name to associate category data."
//       );
//     }
//   }

//   if (targetRoom && category_id && category_data !== undefined) {
//     let parsedCategoryData = null;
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
//     parsedCategoryData.category_id = category_id;
//     parsedCategoryData.category_type = category_type;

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

//     if (category_data_item_id) {
//       targetCategoryItem = targetRoom.category_data.id(category_data_item_id);
//       if (!targetCategoryItem) {
//         res.status(404);
//         throw new Error(
//           `Category data item with ID '${category_data_item_id}' not found in room '${targetRoom.room_name}'.`
//         );
//       }
//       console.log(
//         `Updating existing category data item with ID: ${category_data_item_id}`
//       );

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
//           const isPublicIdField =
//             schemaPathForField?.instance === "String" &&
//             schemaPathForField.path.endsWith("_public_id");

//           // Only set scalar fields directly if they are NOT photos or public_ids.
//           // Photos and public_ids will be handled by processPhotos based on incomingDataForCurrentLevel.
//           if (
//             !isEmbeddedDocument &&
//             !isArrayField &&
//             !isPhotoField &&
//             !isPublicIdField
//           ) {
//             targetCategoryItem.set(key, newValue);
//             console.log(
//               `Set scalar field '${key}' on existing item to:`,
//               newValue
//             );
//           }
//         }
//       }
//     } else if (
//       category_data_item_id === "" ||
//       category_data_item_id === null ||
//       category_data_item_id === undefined
//     ) {
//       const newItemDataWithoutPhotos = {};
//       // Filter out photo fields when creating new subdocument initially
//       const currentCategorySchema = discriminatorModel.schema;
//       for (const key in parsedCategoryData) {
//         const schemaPathForField = currentCategorySchema.paths[key];
//         const isPhotoField =
//           schemaPathForField?.instance === "String" &&
//           schemaPathForField.path.endsWith("photo");
//         const isPublicIdField =
//           schemaPathForField?.instance === "String" &&
//           schemaPathForField.path.endsWith("_public_id");

//         if (!isPhotoField && !isPublicIdField) {
//           newItemDataWithoutPhotos[key] = parsedCategoryData[key];
//         }
//       }
//       targetCategoryItem = new discriminatorModel(newItemDataWithoutPhotos);
//       targetRoom.category_data.push(targetCategoryItem);
//       console.log(
//         `Adding new category data item to room: ${targetRoom.room_name}`
//       );
//     }

//     // console.log("Initiating file processing for category data item...");
//     // await processPhotos(
//     //   targetCategoryItem,
//     //   discriminatorModel.schema,
//     //   "",
//     //   parsedCategoryData // Pass the parsed category_data which now contains all photo URLs and public IDs
//     // );
//   } else {
//     console.log(
//       "No room-specific category_id or category_data provided. Skipping category item updates."
//     );
//   }

//   await quotation.save();

//   const data = {
//     success: true,
//     message: "Quotation updated successfully",
//     quotation_id: quotation?._id,
//     room_id: targetRoom?._id,
//     updatedQuotation: quotation,
//   };

//   if (targetRoom) {
//     data.room_id = targetRoom._id;
//   }

//   if (targetCategoryItem) {
//     data.category_data_item_id = targetCategoryItem._id;
//   }

//   res.status(200).json({
//     data,
//   });
// });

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
    reference_no,
    delivery_date,
    delivery_address,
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

  // console.log(`--- START updateQuotation Controller ---`);
  // console.log(`Quotation ID from params: ${quotation_id}`);
  // console.log("Incoming Request Body:", req.body); // Check if category_data is already an object or string

  if (!quotation_id) {
    res.status(400);
    throw new Error("Missing quotation ID in parameters.");
  }
  if (!customer_id) {
    res.status(400);
    throw new Error("Missing required field: customer_id in request body.");
  }

  const quotation = await QuotationModel.findOne({
    _id: quotation_id,
    isDeleted: false,
  });

  if (!quotation) {
    res.status(404);
    throw new Error("Quotation not found.");
  }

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
      room_id: addedRoom?._id, // ✅ Correctly sends the new room's ID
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
      //   parsedCategoryData
      // );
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

  //   const data = {
  //     success: true,
  //     message: "Quotation updated successfully",
  //     quotation_id: quotation?._id,
  //     room_id: targetRoom?._id,
  //     // updatedQuotation: quotation, // Send the full updated quotation back

  //   };

  //   if (targetRoom) {
  //     data.room_id = targetRoom._id;
  //   }
  //   if (targetCategoryItem) {
  //     data.category_data_item_id = targetCategoryItem._id;
  //   }

  //   res.status(200).json({
  //     data,
  //   });
  // });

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

  const quotation = await QuotationModel.findById(quotation_id);
  if (!quotation) {
    res.status(400);
    throw new Error("Quotation not found");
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
