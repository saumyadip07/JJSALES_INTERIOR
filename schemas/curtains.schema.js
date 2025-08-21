//Packages
import mongoose from "mongoose";

//curtains fields
export const curtainsSchema = new mongoose.Schema(
  {
    style: {
      type: String, // Example: Plain Fold, Box Pleat, etc.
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
        code: { type: String },
        name: { type: String },
        color: { type: String },
        quantity: {
          type: Number,
          default: 1,
        },
        rate: { type: Number },
        total_rate: { type: Number },
        photo: { type: String },
        photo_public_id: { type: String },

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
      },
    ],

    include_gst: {
      type: Boolean,
      default: false,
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
    discount_amount: {
      type: Number,
    },
    total_amount: {
      type: Number,
    },
  },
  { _id: true }
);
