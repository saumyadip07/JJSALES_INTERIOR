//Packages
import mongoose from "mongoose";


// Sofa Fields
export const sofaSchema = new mongoose.Schema(
  {
    type: {
      type: mongoose.Schema.Types.ObjectId, // Example: Queen, King, L-shaped etc.
      ref: "Type",
    },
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
    seater_count: {
      type: Number,
      default: 1,
    },
    notes: {
      type: String,
    },
    sofa: {
      photo: {
        type: String, // Cloudinary image URL
      },
      photo_public_id: {
        type: String,
      },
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
    discount_amount: {
      type: Number,
    },
    total_amount: {
      type: Number,
    },
  },
  { _id: false }
);