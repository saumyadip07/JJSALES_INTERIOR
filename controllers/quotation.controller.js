// import asyncHandler from "express-async-handler";
// import QuotationModel from "../models/quotation.model.js";
// import CategoryModel from "../models/category.model.js";

// export const createOrUpdateQuotation = asyncHandler(async (req, res) => {
//   const {
//     quotation_id,
//     customer_id,
//     reference_no,
//     delivery_date,
//     delivery_address,
//     contact_person_name,
//     contact_phone,
//     room_name,
//     category_id,
//     category_data,
//   } = req.body;

//   if (!customer_id || !room_name || !category_id || !category_data) {
//     res.status(400);
//     throw new Error("Missing required fields");
//   }

//   //validate category
//   const categoryMaster = await CategoryModel.findById(category_id);
//   if (!categoryMaster) {
//     res.status(400);
//     throw new Error("Invalid category_id. Catgory not found");
//   }

//   const category_type = categoryMaster.name;
//   const parsedCategoryData =
//     typeof category_data === "string"
//       ? JSON.parse(category_data)
//       : category_data;

//   parsedCategoryData.category_id = category_id;
//   parsedCategoryData.category_type = category_type;

//   let quotation;
//   if (quotation_id) {
//     quotation = await QuotationModel.findById(quotation_id);
//     if (!quotation) {
//       res.status(404);
//       throw new Error("Quotation not found");
//     }
//   } else {
//     quotation = new QuotationModel({
//       customer_id,
//       reference_no,
//       delivery_date,
//       delivery_address,
//       contact_person_name,
//       contact_phone,
//       rooms: [],
//     });
//   }

//   let room = quotation.rooms.find((r) => r.room_name === room_name);
//   if (!room) {
//     quotation.rooms.push({
//       room_name,
//       category_data: [],
//     });
//     room = quotation.rooms[quotation.rooms.length - 1];
//   }

//   const categoryDataPath = quotation.schema
//     .path("rooms")
//     .schema.path("category_data");
//   const discriminatorModel =
//     categoryDataPath.caster.discriminators?.[category_type];

//   console.log("discriminatorModel", discriminatorModel);
//   if (!discriminatorModel) {
//     res.status(400);
//     throw new Error(
//       `Discriminator schema not found for category_type: ${category_type}`
//     );
//   }

//   const categoryInstance = new discriminatorModel(parsedCategoryData);
//   room.category_data.push(categoryInstance);

//   await quotation.save();

//   res.status(200).json({
//     success: true,
//     quotation_id: quotation._id,
//     message: quotation_id ? "Quotation updated" : "Quotation created",
//     quotation,
//   });
// });

import asyncHandler from "express-async-handler";
import QuotationModel from "../models/quotation.model.js";
import CategoryModel from "../models/category.model.js";
import { uploadToCloudinary } from "../utils/uploadToCloudinary.js"; // Import your cloudinary utility

// Helper function to handle a single photo upload
async function handlePhotoUpload(file, folderName) {

  console.log("handlePhotoUpload: Processing file for folder:", folderName);
  console.log("handlePhotoUpload File buffer size:", file.buffer?.length);
  if (file && file.buffer) {
    try {
      console.log("handlePhotoUpload: Attempting Cloudinary upload...");
      const uploadResult = await uploadToCloudinary(file.buffer, folderName);
      console.log("handlePhotoUpload: Cloudinary upload result:", uploadResult);
      if (!uploadResult || !uploadResult.secure_url) {
        console.error(
          "handlePhotoUpload: Cloudinary upload failed: Missing secure_url or result is null.",
          uploadResult
        );
        throw new Error("Cloudinary upload failed: Missing secure_url.");
      }
      console.log(
        "handlePhotoUpload: Upload successful. URL:",
        uploadResult.secure_url
      );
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
  console.log("handlePhotoUpload: File or buffer is missing, returning null.");
  return null;
}

export const createOrUpdateQuotation = asyncHandler(async (req, res) => {
  // --- ADD THESE LOGS IMMEDIATELY AT THE START ---
  console.log("--- START createOrUpdateQuotation Controller ---");
  console.log("req.body:", req.body); // Check if text fields are coming through
  console.log("req.files in quotation controller:", req.files); // **CRITICAL: Check this output**
  console.log("------------------------------------------");
  // --- END OF NEW LOGS --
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

  // Ensure category_data is parsed JSON
  if (typeof category_data === "string") {
    try {
      category_data = JSON.parse(category_data);
    } catch (e) {
      res.status(400);
      throw new Error(
        "Invalid category_data JSON format. Please ensure it's a valid JSON string."
      );
    }
  }

  if (!customer_id || !room_name || !category_id || !category_data) {
    res.status(400);
    throw new Error(
      "Missing required fields: customer_id, room_name, category_id, or category_data."
    );
  }

  const categoryMaster = await CategoryModel.findById(category_id);
  if (!categoryMaster) {
    res.status(400);
    throw new Error("Invalid category_id. Category not found.");
  }

  const category_type = categoryMaster.name;

  category_data.category_id = category_id;
  category_data.category_type = category_type;

  let quotation;
  if (quotation_id) {
    quotation = await QuotationModel.findById(quotation_id);
    if (!quotation) {
      res.status(404);
      throw new Error("Quotation not found.");
    }
  } else {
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
  console.log("uploaded files", uploadedFiles);
  // Get the actual schema definition for the current category type
  const currentCategorySchema = discriminatorModel.schema;

  // Recursive function to process photo fields
  // targetObject: The current part of category_data being processed (e.g., category_data, category_data.pharma, category_data.fabrics[0])
  // schema: The Mongoose schema corresponding to targetObject
  // currentMulterKeyPrefix: The prefix for Multer keys, building up the path (e.g., 'pharma', 'fabrics_0')
  const processPhotoFields = async (
    targetObject,
    schema,
    currentPathPrefix = ""
  ) => {
    console.log(
      `--- Processing Level: currentPathPrefix = "${currentPathPrefix}" ---`
    ); // New log
    for (const key in schema.paths) {
      const schemaPath = schema.paths[key]; // Represents a field in the current schema (e.g., 'name', 'photo', 'fabrics')
      const fieldNameInSchema = schemaPath.path; // The name of the field as in the Mongoose schema (e.g., 'pharma', 'photo', 'fabrics')
      // Use full path for clarity in logs, especially at top level
      const fullLoggingPath = currentPathPrefix
        ? `${currentPathPrefix}.${fieldNameInSchema}`
        : fieldNameInSchema;
      console.log(
        `  Checking field (Schema Path: "${fullLoggingPath}") (instance: ${schemaPath.instance})`
      );
      console.log(
        `  Checking field: "${fieldNameInSchema}" (instance: ${schemaPath.instance})`
      ); // New log
      // --- Handle 'photo' field directly (e.g., pharma.photo) ---
      // This condition checks if the current schemaPath points directly to a 'photo' field.
      if (schemaPath.instance === "String" && fieldNameInSchema === "photo") {
        // Construct the Multer file key.
        // If currentPathPrefix is 'pharma', multerFileKey becomes 'pharma_photo'.
        // If currentPathPrefix is 'fabrics_0', multerFileKey becomes 'fabrics_0_photo'.
        const multerFileKey = currentPathPrefix
          ? `${currentPathPrefix}_photo`
          : "photo";
        // Note: The 'photo' case (no prefix) would only apply if your root category_data had a 'photo' field directly.
        // For nested fields like pharma.photo, currentPathPrefix will be "pharma", so it'll be "pharma_photo".
        console.log(
          `    Potential photo field found: "${fieldNameInSchema}". Expected Multer Key: "${multerFileKey}"`
        ); // New log
        console.log(
          `    Uploaded files for this key:`,
          uploadedFiles?.[multerFileKey]
        ); // New log
        if (
          uploadedFiles?.[multerFileKey] &&
          uploadedFiles[multerFileKey].length > 0
        ) {
          console.log(`      File EXISTS for Multer Key: ${multerFileKey}`); // New log
          try {
            const photoUploadResult = await handlePhotoUpload(
              uploadedFiles[multerFileKey][0],
              `quotation/${category_type.toLowerCase()}/${
                currentPathPrefix || "root"
              }_photos` // Cloudinary folder path
            );
            if (photoUploadResult) {
              targetObject.photo = photoUploadResult.url;
              targetObject.photo_public_id = photoUploadResult.public_id;

              console.log(
                `      UPLOAD SUCCESS! URL: ${photoUploadResult.url}`
              ); // New log
            } else {
              console.log(
                `      UPLOAD FAILED for ${multerFileKey}: photoUploadResult is null.`
              ); // New log
            }
          } catch (error) {
            console.error(
              `      ERROR during handlePhotoUpload for ${multerFileKey}:`,
              error
            ); // New log
            // Decide how to handle this error: rethrow, log and continue, etc.
          }
        } else {
          console.log(
            `      No file found in req.files for key: ${multerFileKey}`
          ); // New log
        }
        // Decide how to handle this error: rethrow, log and continue, etc.
      } else if (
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
              `    Recursing into array item: ${fieldNameInSchema}[${i}]`
            ); // New log
            await processPhotoFields(
              arrayData[i],
              arraySubSchema,
              `${fieldNameInSchema}_${i}`
            );
          }
        } else {
          console.log(
            `    Array data for ${fieldNameInSchema} is missing or not an array.`
          ); // New log
        }
      }
      // --- Handle Nested Objects (e.g., 'pharma' object itself) ---
      // This condition checks if the current schemaPath points to an embedded object/subdocument.
      else if (schemaPath.instance === "Embedded" && schemaPath.schema) {
        // Ensure the nested object exists in category_data before trying to process it
        console.log(`  Found Embedded Object field: "${fieldNameInSchema}"`); // New log
        targetObject[fieldNameInSchema] = targetObject[fieldNameInSchema] || {};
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
