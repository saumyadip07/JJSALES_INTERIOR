
import asyncHandler from "express-async-handler";
import QuotationModel from "../models/quotation.model.js";
import CategoryModel from "../models/category.model.js";

export const createOrUpdateQuotation = asyncHandler(async (req, res) => {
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
    category_data,
  } = req.body;

  if (!customer_id || !room_name || !category_id || !category_data) {
    res.status(400);
    throw new Error("Missing required fields");
  }

  //validate category
  const categoryMaster = await CategoryModel.findById(category_id);
  if (!categoryMaster) {
    res.status(400);
    throw new Error("Invalid category_id");
  }

  const category_type = categoryMaster.name;
  const parsedCategoryData =
    typeof category_data === "string"
      ? JSON.parse(category_data)
      : category_data;

  parsedCategoryData.category_id = category_id;
  parsedCategoryData.category_type = category_type;

  let quotation;
  if (quotation_id) {
    quotation = await QuotationModel.findById(quotation_id);
    if (!quotation) {
      res.status(404);
      throw new Error("Quotation not found");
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

  const categoryDataPath = quotation.schema
    .path("rooms")
    .schema.path("category_data");
  const discriminatorModel =
    categoryDataPath.caster.discriminators?.[category_type];

  console.log("discriminatorModel", discriminatorModel);
  if (!discriminatorModel) {
    res.status(400);
    throw new Error(
      `Discriminator schema not found for category_type: ${category_type}`
    );
  }

  const categoryInstance = new discriminatorModel(parsedCategoryData);
  room.category_data.push(categoryInstance);

  await quotation.save();

  res.status(200).json({
    success: true,
    quotation_id: quotation._id,
    message: quotation_id ? "Quotation updated" : "Quotation created",
    quotation,
  });
});
