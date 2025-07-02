//Packages
import mongoose from "mongoose";

//import subschemas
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


// Base Schema for each Category item inside a Room
const categoryBaseSchema = new mongoose.Schema(
  {
    category_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Category", // Refers to your master CategoryModel
      required: true,
    },
    category_type: {
      type: String, // This will come from CategoryModel.name
      required: true,
    },
    category_image: {
      type: String,
    },
    category_image_public_id: {
      type: String,
    },
    position: {
      type: Number,
    },
  },
  { discriminatorKey: "category_type" }
);


// Temporary Model for applying discriminators
const CategoryItem = mongoose.model("CategoryItem", categoryBaseSchema);

CategoryItem.discriminator("Mattress", mattressSchema);
CategoryItem.discriminator("Roman Blinds", romanBlindsSchema);
CategoryItem.discriminator("Other Blinds", otherBlindsSchema)
CategoryItem.discriminator("Curtains", curtainsSchema);
CategoryItem.discriminator("Flooring", flooringSchema);
CategoryItem.discriminator("Sofa", sofaSchema);
CategoryItem.discriminator("Wallpaper", wallpaperSchema);
CategoryItem.discriminator("Panels", panelsSchema);
CategoryItem.discriminator("Head Boards", headBoardSchema);
CategoryItem.discriminator("Chair", chairSchema);



// ----- Room Schema -----
const roomSchema = new mongoose.Schema(
  {
    room_name: String,
    categories: [categoryBaseSchema], // Subdocument Discriminators
  },
  { _id: false }
);

// ----- Final Quotation Schema -----
const quotationSchema = new mongoose.Schema(
  {
    customer_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Customer",
      // required: true,
    },
    reference_no: {type: String},
    delivery_date: {type:Date},
    delivery_address: {type:String},
    contact_person_name: {type:String},
    contact_Phone: {type:String},
    rooms: {
      type: [roomSchema],
    },
  },
  { timestamps: true }
);

const QuotationModel = mongoose.model("Quotation", quotationSchema);
export default QuotationModel;
