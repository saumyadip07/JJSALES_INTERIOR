//packages
import mongoose from "mongoose";

// Import subschemas
import { mattressSchema } from "../schemas/mattress.schema.js";
import { romanBlindsSchema } from "../schemas/roman_blinds.schema.js";
import { otherBlindsSchema } from "../schemas/other_blinds.schema.js";
import { curtainsSchema } from "../schemas/curtains.schema.js";
import { flooringSchema } from "../schemas/flooring.schema.js";
import { sofaSchema } from "../schemas/sofa.schema.js";
import { wallpaperSchema } from "../schemas/wallpaper.schema.js";
import { panelsSchema } from "../schemas/panels.schema.js";
import { headBoardSchema } from "../schemas/head_boards.schema.js";
import { chairSchema } from "../schemas/chair.schema.js";

// Step 1: Define base embedded schema
const categoryBaseSchema = new mongoose.Schema(
  {
    category_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Category",
      required: true,
    },
    category_type: {
      type: String,
      required: true,
    },
  },
  {
    _id: true,
    discriminatorKey: "category_type",
  }
);

// Step 2: Create category_data array wrapper
const categoryDataArray = [categoryBaseSchema];

// Step 3: Room Schema
const roomSchema = new mongoose.Schema(
  {
    room_name: { type: String, required: true },
    category_data: categoryDataArray,
  },
  { _id: true }
);

// Step 4: Main quotation schema
const quotationSchema = new mongoose.Schema(
  {
    customer_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Customer",
      required: true,
    },

    reference_name: {
      type: String,
    },
    reference_phone: String,
    delivery_date: Date,
    delivery_address: {
      address_type: {
        type: String,
      },
      street_address: {
        type: String,
        default: null,
      },
      map_location: {
        type: String,
        default: null,
      },
      city: {
        type: String,
        default: null,
      },
      state: {
        type: String,
        default: null,
      },
      pinCode: {
        type: Number,
        default: null,
      },
    },

    delivery_address_option: String,
    contact_person_name: {
      type: String,
    },
    contact_phone: String,
    timeZone: {
      type: String,
      default: "Asia/Kolkata",
    },
    quotationId: {
      type: String,
    },
    rooms: [roomSchema],
    isOpen: { type: Boolean, default: true },
    final_total_amount: { type: Number, default: 0 },
    isInvoiced: { type: Boolean, default: false },

    isDeleted: { type: Boolean, default: false },
  },
  { timestamps: true, versionKey: false }
);

// Step 5: Register discriminators directly on embedded array
const categoryDataPath = quotationSchema
  .path("rooms")
  .schema.path("category_data");

categoryDataPath.discriminator("Mattress", mattressSchema);
categoryDataPath.discriminator("Roman Blinds", romanBlindsSchema);
categoryDataPath.discriminator("Other Blinds", otherBlindsSchema);
categoryDataPath.discriminator("Curtains", curtainsSchema);
categoryDataPath.discriminator("Flooring", flooringSchema);
categoryDataPath.discriminator("Sofa", sofaSchema);
categoryDataPath.discriminator("Wallpaper", wallpaperSchema);
categoryDataPath.discriminator("Panels", panelsSchema);
categoryDataPath.discriminator("Head Boards", headBoardSchema);
categoryDataPath.discriminator("Chair", chairSchema);

const QuotationModel = mongoose.model("Quotation", quotationSchema);
export default QuotationModel;
