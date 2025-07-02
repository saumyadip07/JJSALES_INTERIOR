//Packages
import mongoose from "mongoose";


//Head Board fields
export const headBoardSchema = new mongoose.Schema(
  {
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
    sqft: {
      type: Number,
    },
    design_pic: {
      type: String, // Cloudinary image URL
    },
    design_pic_public_id: {
      type: String,
    },
    notes: {
      type: String,
    },
    fabrics: [
      {
        fabric_name: {type :String},
        fabric_code: {type:String},
        fabric_photo: {type:String},
        fabric_photo_public_id: {type:String},
        quantity: {
          type: Number,
          default: 1,
        },
      },
    ],
    miscellaneous: [
      {
        misc_name: {type:String},
        misc_rate: {type:Number},
        quantity: {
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
    rate_per_sqft: {
      type: Number,
    },
    delivery_charges: {
      type: Number,
    },
    labour_charges: {
      type: Number,
    },
    discount_type: {
      type: String, // "Flat" or "%"
    },
    discount_on_product: {
      type: Number,
    },
  },
  { _id: false }
);
