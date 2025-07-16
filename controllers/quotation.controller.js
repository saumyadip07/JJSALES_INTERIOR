//----------------------------------------------------------------------------------------------
// working code for only custtomer id quotation create but pharma_phot not working

// import asyncHandler from "express-async-handler"; // Assuming you have this middleware
// import QuotationModel from "../models/quotation.model.js"; // Adjust path as needed
// import CategoryModel from "../models/category.model.js"; // Adjust path as needed
// import { uploadToCloudinary } from "../utils/uploadToCloudinary.js"; // Adjust path as needed

// // Helper function for photo upload
// async function handlePhotoUpload(file, folderName) {
//   console.log("handlePhotoUpload: Processing file for folder:", folderName);
//   console.log("handlePhotoUpload File buffer size:", file.buffer?.length);
//   if (file && file.buffer) {
//     try {
//       console.log("handlePhotoUpload: Attempting Cloudinary upload...");
//       const uploadResult = await uploadToCloudinary(file.buffer, folderName);
//       console.log("handlePhotoUpload: Cloudinary upload result:", uploadResult);
//       if (!uploadResult || !uploadResult.secure_url) {
//         console.error(
//           "handlePhotoUpload: Cloudinary upload failed: Missing secure_url or result is null.",
//           uploadResult
//         );
//         throw new Error("Cloudinary upload failed: Missing secure_url.");
//       }
//       console.log(
//         "handlePhotoUpload: Upload successful. URL:",
//         uploadResult.secure_url
//       );
//       return {
//         url: uploadResult.secure_url,
//         public_id: uploadResult.public_id,
//       };
//     } catch (uploadError) {
//       console.error(
//         "handlePhotoUpload: Error uploading to Cloudinary:",
//         uploadError.message,
//         uploadError.stack
//       );
//       throw new Error(
//         `Failed to upload image to Cloudinary: ${uploadError.message}`
//       );
//     }
//   }
//   console.log("handlePhotoUpload: File or buffer is missing, returning null.");
//   return null;
// }

// export const createOrUpdateQuotation = asyncHandler(async (req, res) => {
//   // --- ADD THESE LOGS IMMEDIATELY AT THE START ---
//   console.log("--- START createOrUpdateQuotation Controller ---");
//   console.log("req.body:", req.body); // Check if text fields are coming through
//   console.log("req.files in quotation controller:", req.files); // **CRITICAL: Check this output**
//   console.log("------------------------------------------");
//   // --- END OF NEW LOGS --
//   let {
//     quotation_id,
//     customer_id,
//     reference_no,
//     delivery_date,
//     delivery_address,
//     contact_person_name,
//     contact_phone,
//     room_name,
//     category_id,
//     category_data, // This will be a string if sent via form-data
//   } = req.body;

//   // --- MODIFICATION START ---

//   // 1. Basic validation: customer_id is the absolute minimum for creating a new quotation
//   if (!customer_id) {
//     res.status(400);
//     throw new Error("Missing required field: customer_id.");
//   }

//   // Ensure category_data is parsed JSON ONLY IF IT EXISTS
//   if (category_data && typeof category_data === "string") {
//     try {
//       category_data = JSON.parse(category_data);
//     } catch (e) {
//       res.status(400);
//       throw new Error(
//         "Invalid category_data JSON format. Please ensure it's a valid JSON string."
//       );
//     }
//   }

//   let quotation;
//   if (quotation_id) {
//     quotation = await QuotationModel.findById(quotation_id);
//     if (!quotation) {
//       res.status(404);
//       throw new Error("Quotation not found.");
//     }
//     // If updating, ensure the customer_id matches to prevent accidental overwrites
//     if (quotation.customer_id.toString() !== customer_id) {
//       res.status(403); // Forbidden
//       throw new Error("Customer ID mismatch for existing quotation.");
//     }
//   } else {
//     // Create a new quotation if no quotation_id is provided
//     quotation = new QuotationModel({
//       customer_id,
//       reference_no,
//       delivery_date,
//       delivery_address,
//       contact_person_name,
//       contact_phone,
//       rooms: [], // Initialize rooms as an empty array
//     });
//   }

//   // --- Handle Room and Category Data ONLY if provided ---
//   // If `room_name` or `category_id` are not provided, we just save the quotation
//   // with only the customer_id and other top-level fields.
//   if (room_name && category_id && category_data) {
//     const categoryMaster = await CategoryModel.findById(category_id);
//     if (!categoryMaster) {
//       res.status(400);
//       throw new Error("Invalid category_id. Category not found.");
//     }

//     const category_type = categoryMaster.name;

//     // Ensure category_data is an object before adding properties
//     if (typeof category_data !== "object" || category_data === null) {
//       res.status(400);
//       throw new Error("Invalid category_data format. Expected an object.");
//     }

//     category_data.category_id = category_id;
//     category_data.category_type = category_type;

//     let room = quotation.rooms.find((r) => r.room_name === room_name);
//     if (!room) {
//       quotation.rooms.push({
//         room_name,
//         category_data: [],
//       });
//       room = quotation.rooms[quotation.rooms.length - 1];
//     }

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

//     // --- DYNAMIC FILE UPLOAD HANDLING ---
//     const uploadedFiles = req.files; // All files uploaded by Multer
//     console.log("uploaded files", uploadedFiles);
//     // Get the actual schema definition for the current category type
//     const currentCategorySchema = discriminatorModel.schema;

//     // Recursive function to process photo fields
//     const processPhotoFields = async (
//       targetObject,
//       schema,
//       currentPathPrefix = ""
//     ) => {
//       console.log(
//         `--- Processing Level: currentPathPrefix = "${currentPathPrefix}" ---`
//       ); // New log
//       for (const key in schema.paths) {
//         const schemaPath = schema.paths[key];
//         const fieldNameInSchema = schemaPath.path;
//         const fullLoggingPath = currentPathPrefix
//           ? `${currentPathPrefix}.${fieldNameInSchema}`
//           : fieldNameInSchema;
//         console.log(
//           ` Checking field (Schema Path: "${fullLoggingPath}") (instance: ${schemaPath.instance})`
//         );
//         console.log(
//           ` Checking field: "${fieldNameInSchema}" (instance: ${schemaPath.instance})`
//         ); // New log

//         if (schemaPath.instance === "String" && fieldNameInSchema === "photo") {
//           const multerFileKey = currentPathPrefix
//             ? `${currentPathPrefix}_photo`
//             : "photo";
//           console.log(
//             ` Potential photo field found: "${fieldNameInSchema}". Expected Multer Key: "${multerFileKey}"`
//           ); // New log
//           console.log(
//             `Uploaded files for this key:`,
//             uploadedFiles?.[multerFileKey]
//           ); // New log
//           if (
//             uploadedFiles?.[multerFileKey] &&
//             uploadedFiles[multerFileKey].length > 0
//           ) {
//             console.log(` File EXISTS for Multer Key: ${multerFileKey}`); // New log
//             try {
//               const photoUploadResult = await handlePhotoUpload(
//                 uploadedFiles[multerFileKey][0],
//                 `quotation/${category_type.toLowerCase()}/${
//                   currentPathPrefix || "root"
//                 }_photos` // Cloudinary folder path
//               );
//               if (photoUploadResult) {
//                 targetObject.photo = photoUploadResult.url;
//                 targetObject.photo_public_id = photoUploadResult.public_id;

//                 console.log(
//                   ` UPLOAD SUCCESS! URL: ${photoUploadResult.url}`
//                 ); // New log
//               } else {
//                 console.log(
//                   ` UPLOAD FAILED for ${multerFileKey}: photoUploadResult is null.`
//                 ); // New log
//               }
//             } catch (error) {
//               console.error(
//                 ` ERROR during handlePhotoUpload for ${multerFileKey}:`,
//                 error
//               ); // New log
//             }
//           } else {
//             console.log(
//               ` No file found in req.files for key: ${multerFileKey}`
//             ); // New log
//           }
//         } else if (
//           schemaPath.instance === "Array" &&
//           schemaPath.caster &&
//           schemaPath.caster.schema
//         ) {
//           console.log(`Found Array field: "${fieldNameInSchema}"`); // New log
//           const arraySubSchema = schemaPath.caster.schema;
//           const arrayData = targetObject[fieldNameInSchema];

//           if (arrayData && Array.isArray(arrayData)) {
//             for (let i = 0; i < arrayData.length; i++) {
//               console.log(
//                 `    Recursing into array item: ${fieldNameInSchema}[${i}]`
//               ); // New log
//               await processPhotoFields(
//                 arrayData[i],
//                 arraySubSchema,
//                 `${fieldNameInSchema}_${i}`
//               );
//             }
//           } else {
//             console.log(
//               `    Array data for ${fieldNameInSchema} is missing or not an array.`
//             ); // New log
//           }
//         } else if (schemaPath.instance === "Embedded" && schemaPath.schema) {
//           console.log(`  Found Embedded Object field: "${fieldNameInSchema}"`); // New log
//           targetObject[fieldNameInSchema] =
//             targetObject[fieldNameInSchema] || {};
//           await processPhotoFields(
//             targetObject[fieldNameInSchema],
//             schemaPath.schema,
//             fieldNameInSchema
//           );
//         }
//       }
//     };

//     await processPhotoFields(category_data, currentCategorySchema);
//     // --- End Dynamic File Upload Handling ---

//     const categoryInstance = new discriminatorModel(category_data);
//     room.category_data.push(categoryInstance);
//   }
//   // --- MODIFICATION END ---

//   await quotation.save();

//   res.status(200).json({
//     success: true,
//     quotation_id: quotation._id,
//     message: quotation_id
//       ? "Quotation updated successfully"
//       : "Quotation created successfully",
//     quotation,
//   });
// });

//----------------------------------------------------------------------------------------------
// Full working code
import asyncHandler from "express-async-handler";
import QuotationModel from "../models/quotation.model.js";
import CategoryModel from "../models/category.model.js";
import {
  uploadToCloudinary,
  deleteFromCloudinary,
} from "../utils/uploadToCloudinary.js";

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
    quotation = await QuotationModel.findById(quotation_id);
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
@route PUT /quotation/update/:customerid/:quotationid/:roomname/:categorydataid
@access Private
*/

// export const updateCategoryDataInQuotation = asyncHandler(async (req, res) => {
//   const {
//     quotation_id,
//     customer_id,
//     room_name,
//     category_data_id,
//   }
//   = req.params;
//   const {

//     category_data, // this should be a string (JSON)
//   } = req.body;

//   if (!quotation_id || !customer_id || !room_name || !category_data_id) {
//     res.status(400);
//     throw new Error(
//       "Missing required fields: quotation_id, customer_id, room_name, category_data_id."
//     );
//   }

//   const quotation = await QuotationModel.findById(quotation_id);
//   if (!quotation) throw new Error("Quotation not found.");

//   if (quotation.customer_id.toString() !== customer_id) {
//     res.status(403);
//     throw new Error("Customer ID mismatch.");
//   }

//   const room = quotation.rooms.find((r) => r.room_name === room_name);
//   if (!room) throw new Error("Room not found.");

//   const categoryItem = room.category_data.id(category_data_id);
//   if (!categoryItem) throw new Error("Category data not found.");

//   const discriminatorModel = categoryItem.constructor;
//   const currentCategorySchema = discriminatorModel.schema;
//   const uploadedFiles = req.files;

//   // ✅ Recursive file update + old photo deletion
//   // const processPhotos = async (targetObj, schema, prefix = "") => {
//   //   for (const key in schema.paths) {
//   //     const schemaPath = schema.paths[key];
//   //     const fullPath = prefix ? `${prefix}.${key}` : key;

//   //    // ✅ Handles both 'photo' and 'pharma_photo'
//   //   const isPhotoField = (
//   //     schemaPath.instance === "String" &&
//   //     (key.endsWith("photo") || key.endsWith("_photo"))
//   //     );

//   //     if (isPhotoField) {
//   //          const multerKey = prefix
//   //            ? `${prefix.replace(/\./g, "_")}_${key}`
//   //            : `${key}`;
//   //       if (uploadedFiles?.[multerKey]?.[0]) {
//   //         const oldPublicId = targetObj[`${key}_public_id`];
//   //         if (oldPublicId) {
//   //           try {
//   //             await deleteFromCloudinary(oldPublicId);
//   //             console.log(`Deleted old photo: ${oldPublicId}`);
//   //           } catch (err) {
//   //             console.warn(
//   //               `Failed to delete old photo: ${oldPublicId}`,
//   //               err.message
//   //             );
//   //           }
//   //         }

//   //         const uploadResult = await uploadToCloudinary(
//   //           uploadedFiles[multerKey][0].buffer,
//   //           `quotation/${multerKey}`
//   //         );

//   //         if (uploadResult?.secure_url) {
//   //           targetObj[key] = uploadResult.secure_url;
//   //           targetObj[`${key}_public_id`] = uploadResult.public_id;
//   //         }
//   //       }
//   //     } else if (schemaPath.instance === "Array" && schemaPath.caster?.schema) {
//   //       const arrayData = targetObj[key];
//   //       if (Array.isArray(arrayData)) {
//   //         for (let i = 0; i < arrayData.length; i++) {
//   //           await processPhotos(
//   //             arrayData[i],
//   //             schemaPath.caster.schema,
//   //             `${fullPath}_${i}`
//   //           );
//   //         }
//   //       }
//   //     } else if (schemaPath.instance === "Embedded" && schemaPath.schema) {
//   //       targetObj[key] = targetObj[key] || {};
//   //       await processPhotos(targetObj[key], schemaPath.schema, fullPath);
//   //     }
//   //   }
//   // };

//   const processPhotos = async (targetObj, schema, prefix = "") => {
//     for (const key in schema.paths) {
//       const schemaPath = schema.paths[key];
//       const fullPath = prefix ? `${prefix}.${key}` : key;

//       // ✅ For fields like pharma.photo or fabrics[n].photo
//       if (schemaPath.instance === "String" && key === "photo") {
//         const multerKey = prefix.replace(/\./g, "_") + "_photo";

//         if (uploadedFiles?.[multerKey]?.[0]) {
//           const oldPublicId = targetObj.photo_public_id;
//           if (oldPublicId) {
//             try {
//               await deleteFromCloudinary(oldPublicId);
//               console.log(`Deleted old photo: ${oldPublicId}`);
//             } catch (err) {
//               console.warn(
//                 `Failed to delete old photo: ${oldPublicId}`,
//                 err.message
//               );
//             }
//           }

//           const uploadResult = await uploadToCloudinary(
//             uploadedFiles[multerKey][0].buffer,
//             `quotation/${multerKey}`
//           );
//           targetObj.photo = uploadResult.secure_url;
//           targetObj.photo_public_id = uploadResult.public_id;
//         }
//       }

//       // ✅ For fabrics array (or any arrays)
//       else if (schemaPath.instance === "Array" && schemaPath.caster?.schema) {
//         const arrayData = targetObj[key];
//         if (Array.isArray(arrayData)) {
//           for (let i = 0; i < arrayData.length; i++) {
//             const itemPrefix = `${fullPath}_${i}`;
//             const hasFiles = Object.keys(uploadedFiles || {}).some((f) =>
//               f.startsWith(itemPrefix)
//             );
//             if (hasFiles) {
//               await processPhotos(
//                 arrayData[i],
//                 schemaPath.caster.schema,
//                 itemPrefix
//               );
//             }
//           }
//         }
//       }

//       // ✅ For pharma (embedded object)
//       else if (schemaPath.instance === "Embedded" && schemaPath.schema) {
//         const nestedPrefix = fullPath;
//         const hasFiles = Object.keys(uploadedFiles || {}).some((f) =>
//           f.startsWith(nestedPrefix.replace(/\./g, "_"))
//         );
//         if (hasFiles) {
//           targetObj[key] = targetObj[key] || {};
//           await processPhotos(targetObj[key], schemaPath.schema, nestedPrefix);
//         }
//       }
//     }
//   };

//   // ✅ Update simple fields
//   if (category_data) {
//     let parsedData;
//     try {
//       parsedData = JSON.parse(category_data);
//     } catch {
//       res.status(400);
//       throw new Error("Invalid JSON format for category_data.");
//     }

//     for (const key in parsedData) {
//       categoryItem[key] = parsedData[key];
//     }
//   }

//   // ✅ Update photos if provided
//   await processPhotos(categoryItem, currentCategorySchema);

//   await quotation.save();

//   res.status(200).json({
//     success: true,
//     message: "Category data updated successfully",
//     quotation,
//   });
// });

//------------------------------------------------------------------------------

// export const updateCategoryDataInQuotation = asyncHandler(async (req, res) => {
//   const { quotation_id, customer_id, room_name, category_data_id } = req.params;
//   const { category_data } = req.body;

//   if (!quotation_id || !customer_id || !room_name || !category_data_id) {
//     res.status(400);
//     throw new Error(
//       "Missing required fields: quotation_id, customer_id, room_name, category_data_id"
//     );
//   }

//   let parsedCategoryData;
//   try {
//     parsedCategoryData =
//       typeof category_data === "string"
//         ? JSON.parse(category_data)
//         : category_data;
//   } catch (e) {
//     res.status(400);
//     throw new Error("Invalid category_data JSON format.");
//   }

//   const quotation = await QuotationModel.findById(quotation_id);
//   if (!quotation || quotation.customer_id.toString() !== customer_id) {
//     res.status(404);
//     throw new Error("Quotation not found or customer_id mismatch.");
//   }

//   const room = quotation.rooms.find((r) => r.room_name === room_name);
//   if (!room) {
//     res.status(404);
//     throw new Error("Room not found in quotation.");
//   }

//   const categoryItem = room.category_data.id(category_data_id);
//   if (!categoryItem) {
//     res.status(404);
//     throw new Error("Category data not found in room.");
//   }

//   const category_type = categoryItem.category_type;
//   const categoryMaster = await CategoryModel.findOne({ name: category_type });
//   if (!categoryMaster) {
//     res.status(400);
//     throw new Error("Invalid category_type.");
//   }

//   const categoryDataPath = QuotationModel.schema
//     .path("rooms")
//     .schema.path("category_data");
//   const discriminatorModel =
//     categoryDataPath.caster.discriminators?.[category_type];
//   if (!discriminatorModel) {
//     res.status(400);
//     throw new Error("Discriminator schema not found for category_type.");
//   }

//   const uploadedFiles = req.files;

//   const processPhotos = async (targetObj, schema, prefix = "") => {
//     // Iterate over all paths defined in the schema
//     for (const key in schema.paths) {
//       const schemaPath = schema.paths[key];
//       const fullPath = prefix ? `${prefix}.${key}` : key;

//       // ✅ 1. Corrected Condition: Find any key ending with "photo"
//       if (schemaPath.instance === "String" && key.endsWith("photo")) {
//         // ✅ 2. Dynamic multerKey: Uses the actual field key (e.g., 'pharma_photo')
//         const multerKey = prefix ? `${prefix.replace(/\./g, "_")}_${key}` : key;

//         if (uploadedFiles?.[multerKey]?.[0]) {
//           // ✅ 3. Dynamic Public ID Field: Looks for 'pharma_photo_public_id', etc.
//           const oldPublicId = targetObj[`${key}_public_id`];
//           if (oldPublicId) {
//             try {
//               await deleteFromCloudinary(oldPublicId);
//             } catch (err) {
//               console.warn(
//                 `Failed to delete old photo: ${oldPublicId}`,
//                 err.message
//               );
//             }
//           }

//           const uploadResult = await uploadToCloudinary(
//             uploadedFiles[multerKey][0].buffer,
//             `quotation/${multerKey}`
//           );

//           // ✅ 4. Dynamic Property Update: Updates the correct fields
//           targetObj[key] = uploadResult.secure_url;
//           targetObj[`${key}_public_id`] = uploadResult.public_id;
//         }
//       } else if (schemaPath.instance === "Array" && schemaPath.caster?.schema) {
//         // This part for arrays is correct and remains the same
//         const arrayData = targetObj[key];
//         if (Array.isArray(arrayData)) {
//           for (let i = 0; i < arrayData.length; i++) {
//             await processPhotos(
//               arrayData[i],
//               schemaPath.caster.schema,
//               `${fullPath}_${i}`
//             );
//           }
//         }
//       } else if (schemaPath.instance === "Embedded" && schemaPath.schema) {
//         // This part for nested objects is correct and remains the same
//         targetObj[key] = targetObj[key] || {};
//         await processPhotos(targetObj[key], schemaPath.schema, fullPath);
//       }
//     }
//   };

//   // Place this BEFORE the processPhotos call
//   if (parsedCategoryData) {
//     for (const [key, value] of Object.entries(parsedCategoryData)) {
//       // This allows you to update any field via JSON,
//       // including clearing a photo by sending { "pharma_photo": null }
//       categoryItem[key] = value;
//     }
//   }

//   await processPhotos(categoryItem, discriminatorModel.schema);

//   await quotation.save();

//   res.status(200).json({
//     success: true,
//     message: "Category data updated successfully",
//     quotation_id: quotation._id,
//   });
// });



//--------------------------------------------------------------




// Helper function to handle photo uploads and deletions
async function handlePhotoUploadToUpdate(file, folderName, oldPublicId = null) {
    if (file && file.buffer) {
        if (oldPublicId) {
            console.log(`[handlePhotoUpload] Attempting to delete old file: ${oldPublicId}`);
            try {
                // deleteFromCloudinary is expected to throw on error, so we just catch it here
                await deleteFromCloudinary(oldPublicId);
                console.log(`[handlePhotoUpload] Old file ${oldPublicId} deleted successfully.`);
            } catch (deleteError) {
                // The error was: "Cannot read properties of undefined (reading 'success')"
                // This fix prevents trying to read 'success' when deleteFromCloudinary throws an error.
                console.warn(`[handlePhotoUpload] Failed to delete old photo: ${oldPublicId}. Error: ${deleteError.message}. Proceeding with new upload.`);
            }
        }

        console.log(`[handlePhotoUpload] Uploading new file to Cloudinary folder: ${folderName}`);
        const uploadResult = await uploadToCloudinary(file.buffer, folderName);

        if (!uploadResult || !uploadResult.secure_url) {
            console.error(`[handlePhotoUpload] Cloudinary upload failed: Missing secure_url for file ${file.originalname}`);
            throw new Error(`Cloudinary upload failed for ${file.originalname}.`);
        }
        console.log(`[handlePhotoUpload] New file uploaded: URL=${uploadResult.secure_url}, PublicID=${uploadResult.public_id}`);
        return {
            url: uploadResult.secure_url,
            public_id: uploadResult.public_id,
        };
    }
    console.log("[handlePhotoUpload] No new file or buffer provided for upload.");
    return null; // No new file to upload
}

// Recursive function to process photo fields within the schema structure
// Recursive function to process photo fields within the schema structure
const processPhotos = async (
    targetObj, // The Mongoose subdocument (e.g., categoryItem, categoryItem.pharma, categoryItem.fabrics[0])
    schema, // The Mongoose schema for the targetObj
    currentPathPrefix = "", // The string prefix for Multer field names (e.g., "pharma", "fabrics_0")
    uploadedFiles // The req.files object from Multer
) => {
    console.log(`[processPhotos] START Processing Level: currentPathPrefix = "${currentPathPrefix}"`);
    // Ensure targetObj is not null/undefined to prevent errors when recursing into non-existent paths
    if (!targetObj) {
        console.warn(`[processPhotos] Target object is null/undefined at prefix: ${currentPathPrefix}. Skipping processing for this path.`);
        return;
    }
    // console.log(`[processPhotos] Target Object Keys: ${Object.keys(targetObj)}`); // Removed for brevity, use for deeper debug if needed

    for (const key in schema.paths) {
        const schemaPath = schema.paths[key];
        const fieldNameInSchema = schemaPath.path; // The actual field name in the Mongoose schema (e.g., 'photo', 'pharma', 'pharma.photo')
        const fullLoggingPath = currentPathPrefix ? `${currentPathPrefix}.${fieldNameInSchema}` : fieldNameInSchema;

        console.log(`[processPhotos] Checking field (Schema Path: "${fullLoggingPath}") (Mongoose Instance: ${schemaPath.instance})`);

        // --- Handle 'photo' fields directly ---
        // We look for any string field in the schema that ends with 'photo'
        if (schemaPath.instance === "String" && fieldNameInSchema.endsWith("photo")) {
            // *** IMPORTANT FIX: REVERTED multerFileKey LOGIC ***
            // This logic correctly combines currentPathPrefix with fieldNameInSchema
            // to match Multer's flattened naming convention (e.g., fabrics_0_photo).
            let multerFileKey;
            if (currentPathPrefix) {
                // If there's a prefix (meaning we are in a nested object or array item),
                // combine it with the fieldNameInSchema. Both parts should have dots replaced by underscores.
                // Example: currentPathPrefix="fabrics_0", fieldNameInSchema="photo" => "fabrics_0_photo"
                // Example: currentPathPrefix="pharma", fieldNameInSchema="photo" => "pharma_photo"
                multerFileKey = `${currentPathPrefix.replace(/\./g, "_")}_${fieldNameInSchema.replace(/\./g, "_")}`;
            } else {
                // If there's no prefix (top-level field), just use the fieldNameInSchema,
                // converting any dots to underscores.
                // Example: fieldNameInSchema="design_photo" => "design_photo"
                // (Note: In your mattress schema, pharma.photo is nested, so this 'else' block
                // might not be hit for pharma.photo if it's always reached via recursion.)
                multerFileKey = fieldNameInSchema.replace(/\./g, "_");
            }
            // *** END IMPORTANT FIX ***

            console.log(`[processPhotos] Potential photo field found: "${fullLoggingPath}". Calculated Multer Key: "${multerFileKey}"`);
            
            // Check if a new file for this specific key exists in req.files
            const newFile = uploadedFiles?.[multerFileKey]?.[0]; 
            console.log(`[processPhotos] New file for Multer Key '${multerFileKey}': ${newFile ? 'FOUND' : 'NOT FOUND'}`);

            if (newFile) {
                const oldPublicId = targetObj[`${fieldNameInSchema}_public_id`]; // Get existing public_id from the subdocument

                try {
                    const photoUploadResult = await handlePhotoUploadToUpdate(
                        newFile,
                        // Determine folder dynamically based on the document's category_type
                        // And include the path prefix for better organization
                        `quotation/${
                            targetObj.category_type
                                ? targetObj.category_type.toLowerCase()
                                : "general"
                        }/${currentPathPrefix || "root"}_photos`,
                        oldPublicId // Pass oldPublicId for deletion before new upload
                    );

                    if (photoUploadResult) {
                        // Use .set() for proper Mongoose change tracking on subdocuments
                        targetObj.set(fieldNameInSchema, photoUploadResult.url);
                        targetObj.set(`${fieldNameInSchema}_public_id`, photoUploadResult.public_id);
                        console.log(`[processPhotos] UPLOAD SUCCESS! Updated ${fullLoggingPath}. New URL: ${photoUploadResult.url}`);
                    } else {
                        console.log(`[processPhotos] UPLOAD FAILED for ${fullLoggingPath}: photoUploadResult is null.`);
                    }
                } catch (error) {
                    console.error(`[processPhotos] ERROR during handlePhotoUpload for ${fullLoggingPath}:`, error.message);
                    throw error; // Re-throw to stop the transaction if an upload fails critically
                }
            } else {
                console.log(`[processPhotos] No new file found in req.files for key: ${multerFileKey}. Keeping existing photo or leaving null for ${fullLoggingPath}.`);
            }
        }
        // --- Handle Array fields (recursive call for each item) ---
        else if (schemaPath.instance === "Array" && schemaPath.caster && schemaPath.caster.schema) {
            console.log(`[processPhotos] Found Array field: "${fullLoggingPath}"`);
            const arraySubSchema = schemaPath.caster.schema;
            const arrayData = targetObj[fieldNameInSchema]; // The actual array instance from the document

            if (arrayData && Array.isArray(arrayData)) {
                for (let i = 0; i < arrayData.length; i++) {
                    console.log(`[processPhotos] Recursing into array item: ${fullLoggingPath}[${i}]`);
                    await processPhotos(
                        arrayData[i], // The individual item in the array
                        arraySubSchema,
                        `${currentPathPrefix ? `${currentPathPrefix}_` : ''}${fieldNameInSchema}_${i}`, // e.g., "fabrics_0", "fabrics_1"
                        uploadedFiles
                    );
                }
            } else {
                console.log(`[processPhotos] Array data for ${fullLoggingPath} is missing or not an array.`);
            }
        }
        // --- Handle Nested Objects (Embedded documents - recursive call) ---
        else if (schemaPath.instance === "Embedded" && schemaPath.schema) {
            console.log(`[processPhotos] Found Embedded Object field: "${fullLoggingPath}"`);
            // Ensure the nested object exists in targetObj before trying to process it.
            // For updates, it should exist if there was an old file or data.
            targetObj[fieldNameInSchema] = targetObj[fieldNameInSchema] || {};
            await processPhotos(
                targetObj[fieldNameInSchema],
                schemaPath.schema,
                `${currentPathPrefix ? `${currentPathPrefix}_` : ''}${fieldNameInSchema}`, // e.g., "pharma"
                uploadedFiles
            );
        }
    }
    console.log(`[processPhotos] END Processing Level: currentPathPrefix = "${currentPathPrefix}"`);
};


export const updateCategoryDataInQuotation = asyncHandler(async (req, res) => {
    const { quotation_id, customer_id, room_name, category_data_id } = req.params;
    const { category_data } = req.body; 
    const uploadedFiles = req.files;

    console.log(`--- START updateCategoryDataInQuotation Controller ---`);
    console.log(`Updating category data for:
      Quotation ID: ${quotation_id}
      Customer ID: ${customer_id}
      Room Name: ${room_name}
      Category Data ID: ${category_data_id}`);
    console.log("Incoming Request Body (excluding files):", req.body);
    console.log("Incoming Files (from Multer):", uploadedFiles);


    if (!quotation_id || !customer_id || !room_name || !category_data_id) {
        res.status(400);
        throw new Error("Missing required URL parameters.");
    }

    const quotation = await QuotationModel.findById(quotation_id);
    if (!quotation) {
        res.status(404);
        throw new Error("Quotation not found.");
    }

    if (quotation.customer_id.toString() !== customer_id.toString()) {
        res.status(403);
        throw new Error("Customer ID mismatch: Not authorized to update this quotation.");
    }

    const room = quotation.rooms.find((r) => r.room_name === room_name);
    if (!room) {
        res.status(404);
        throw new Error(`Room '${room_name}' not found in this quotation.`);
    }

    const categoryItem = room.category_data.id(category_data_id);
    if (!categoryItem) {
        res.status(404);
        throw new Error(`Category data object with ID '${category_data_id}' not found in room '${room_name}'.`);
    }

    const category_type = categoryItem.category_type;
    if (!category_type) {
        res.status(500);
        throw new Error("Category type not found on the category data subdocument. Cannot determine schema.");
    }

    const categoryMaster = await CategoryModel.findOne({ name: category_type });
    if (!categoryMaster) {
        res.status(400);
        throw new Error(`Invalid category_type '${category_type}'. Category not recognized in master list.`);
    }

    const categoryDataPath = QuotationModel.schema.path("rooms").schema.path("category_data");
    const discriminatorModel = categoryDataPath.caster.discriminators?.[category_type];

    if (!discriminatorModel) {
        res.status(400);
        throw new Error(`Discriminator schema not found for category_type: "${category_type}". Please check your model definitions.`);
    }

    const currentCategorySchema = discriminatorModel.schema;


    if (category_data) {
        let parsedData;
        try {
            parsedData = typeof category_data === "string" ? JSON.parse(category_data) : category_data;
            console.log("Parsed category_data for text updates:", parsedData);
        } catch (e) {
            res.status(400);
            throw new Error("Invalid JSON format for 'category_data' in request body.");
        }

        const immutableOrFileFields = [
            '_id',          'category_id',  'category_type',
            'photo', 'photo_public_id', // General photo fields
            'design_photo', 'design_photo_public_id',
            'sofa_photo', 'sofa_photo_public_id',
            // Add other direct photo fields here if they exist at the root of a category discriminator
        ];

        for (const key in parsedData) {
            if (parsedData.hasOwnProperty(key)) {
                if (immutableOrFileFields.includes(key)) {
                    console.log(`Skipping update for protected/file-related field: '${key}'.`);
                    continue;
                }

                const newValue = parsedData[key];
                const schemaPathForField = currentCategorySchema.paths[key];
                const isEmbeddedDocument = schemaPathForField?.instance === "Embedded" && schemaPathForField?.schema;

                if (isEmbeddedDocument && typeof newValue === 'object' && newValue !== null && !Array.isArray(newValue)) {
                    if (categoryItem[key] && typeof categoryItem[key].set === 'function') {
                        categoryItem[key].set(newValue);
                        console.log(`Updated nested embedded document '${key}' with:`, newValue);
                    } else {
                        console.warn(`Cannot use .set() on '${key}'. Assigning directly. This might replace the subdocument.`);
                        categoryItem[key] = newValue;
                    }
                } else {
                    categoryItem.set(key, newValue);
                    console.log(`Updated simple field '${key}' to:`, newValue);
                }
            }
        }
    } else {
        console.log("No 'category_data' provided in request body for text updates.");
    }

    console.log("Initiating file processing for updates...");
    await processPhotos(categoryItem, currentCategorySchema, "", uploadedFiles);

    await quotation.save();

    res.status(200).json({
        success: true,
        message: "Category data and associated files updated successfully.",
        updatedCategoryData: categoryItem,
    });
});