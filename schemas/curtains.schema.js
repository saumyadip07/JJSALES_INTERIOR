//Packages
import mongoose from "mongoose";

//curtains fields
export const curtainsSchema = new mongoose.Schema(
  {
    style: {
      type: String, // Example: Plain Fold, Box Pleat, etc.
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
    total_parts: {
      type: Number,
      default: 1,
    },
    channel_length: {
      type: Number,
    },
    channel_unit: {
      type: String,
      default: "Feet",
    },
    channel_cost: {
      type: Number,
    },
    notes: {
      type: String,
    },
    fabrics: [
      {
        fabric_code: { type: String },
        fabric_name: { type: String },
        fabric_color: { type: String },
        fabric_quantity: {
          type: Number,
          default: 1,
        },
        fabric_photo: { type: String },
        fabric_photo_public_id: { type: String },
      },
    ],
    total_cloth: { type: Number },
    cloth_unit: {
      type: String,
      default: "Metre",
    },
    cloth_cost: { type: Number },
    total_astor: { type: Number },
    astor_unit: {
      type: String,
      default: "Metre",
    },
    astor_cost: { type: Number },

    include_gst: {
      type: Boolean,
      default: false,
    },
    rate: {
      type: Number,
    },
    delivery_charges: {
      type: Number,
    },
    labour_charges: {
      type: Number,
    },
    discount_type: {
      type: String, // Example: Flat, Percentage
    },
    discount_on_product: {
      type: Number,
    },
  },
  { _id: false }
);
