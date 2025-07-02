//Packages
import mongoose from "mongoose";

//panels schema
export const panelsSchema = new mongoose.Schema(
  {
    brand: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Brand", // Assuming Brand is a master collection
    },
    type: {
      type: String, // Example: Queen, King, etc.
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
    quantity: {
      type: Number,
      default: 1,
    },
    notes: {
      type: String,
    },
    pharma_name: {
      type: String,
    },
    pharma_photo: {
      type: String, // Cloudinary image URL
    },
    pharma_photo_public_id: {
      type: String,
    },
    fabrics: [
      {
        fabric_name: { type: String },
        fabric_code: { type: String },
        fabric_photo: { type: String },
        fabric_photo_public_id: { type: String },
      },
    ],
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
    installation_charges: {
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