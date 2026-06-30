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
    total_channel_cost: {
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
        photo: { type: String },
        photo_public_id: { type: String },

        cloth: { type: Number },
        total_cloth: { type: Number },
        cloth_cost: { type: Number },
        total_cloth_cost: { type: Number },
        cloth_unit: {
          type: String,
          default: "Metre",
        },

        astor: { type: Number },
        total_astor: { type: Number },
        astor_cost: { type: Number },
        total_astor_cost: { type: Number },
        astor_unit: {
          type: String,
          default: "Metre",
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
    labour_rate: {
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
    sub_total: {
      type: Number,
    },
    total_amount: {
      type: Number,
    },
  },
  { _id: true }
);
