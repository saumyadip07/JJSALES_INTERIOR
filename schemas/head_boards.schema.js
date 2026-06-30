//Packages
import mongoose from "mongoose";


//Head Board fields
export const headBoardSchema = new mongoose.Schema(
  {
    width: {
      type: Number,
    },
    height: {
      type: Number,
    },
    unit: {
      type: String,
      default: "Inches",
    },
    sqft: {
      type: Number,
    },

    rate_per_sqft: {
      type: Number,
    },
    total_rate: {
      type: Number,
    },
    design: {
      photo: {
        type: String, // Cloudinary image URL
      },
      photo_public_id: {
        type: String,
      },
    },

    notes: {
      type: String,
    },
    fabrics: [
      {
        name: { type: String },
        code: { type: String },
        photo: { type: String },
        photo_public_id: { type: String },
        quantity: {
          type: Number,
          default: 1,
        },
        rate: { type: Number },
        total_rate: { type: Number },
        isDiscount: {
          type: Boolean,
          default: false,
        },
        fabric_discount_type: {
          type: String,
        },
        fabric_discount_on_product: {
          type: Number,
        },
        fabric_discount_amount: {
          type: Number,
        },
        fabric_total_amount: {
          type: Number,
        },
      },
    ],
    misc_items: [
      {
        name: { type: String },
        rate: { type: Number },
        quantity: {
          type: Number,
          default: 1,
        },

        total_rate: {
          type: Number,
        },
      },
    ],
    include_gst: {
      type: Boolean,
      default: false,
    },

    gst_rate: {
      type: Number,
    },
    tax_amount: {
      type: Number,
    },

    delivery_charges: {
      type: Number,
    },
    isOverallDiscount: {
      type: Boolean,
      default: false,
    },
    other_charges: {
      type: Number,
    },
    discount_type: {
      type: String, // "Flat" or "%"
    },
    discount_on_product: {
      type: Number,
    },
    discount_amount: {
      type: Number,
    },
    sub_total: {
      type: Number,
    },
    total_amount: {
      type: Number,
    },
  },
  { _id: true }
);
