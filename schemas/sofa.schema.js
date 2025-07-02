//Packages
import mongoose from "mongoose";


// Sofa Fields
export const sofaSchema = new mongoose.Schema(
  {
    type: {
      type: String, // Example: Queen, King, L-shaped etc.
    },
    size_width: {
      type: Number,
    },
    size_height: {
      type: Number,
    },
    unit: {
      type: String,
      default: "Inches",
    },
    seater_count: {
      type: Number,
      default: 1,
    },
    notes: {
      type: String,
    },
    sofa_photo: {
      type: String, // Cloudinary image URL
    },
    sofa_photo_public_id: {
      type: String,
    },
    fabrics: [
      {
        fabric_name: {type:String},
        fabric_code: {type:String},
        fabric_photo: {type:String},
        fabric_photo_public_id: {type:String},
        fabric_quantity: {
          type: Number,
          default: 1,
        },
      },
    ],
    misc_items: [
      {
        misc_name: {type:String},
        misc_rate: {type:Number},
        misc_quantity: {
          type: Number,
          default: 1,
        },
      },
    ],
    include_gst: {
      type: Boolean,
      default: false,
    },
    rate: {
      type: Number,
    },
    rate_per_seater: {
      type: Number,
    },
    delivery_charges: {
      type: Number,
    },
    labour_charges: {
      type: Number,
    },
    discount_type: {
      type: String, // Flat / Percentage
    },
    discount_on_product: {
      type: Number,
    },
  },
  { _id: false }
);