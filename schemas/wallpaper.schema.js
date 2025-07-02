//Packages
import mongoose from "mongoose";


//wallpaper fields
export const wallpaperSchema = new mongoose.Schema(
  {
    brand: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Brand", // Assuming Brand is a master collection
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
    number_of_rolls: {
      type: Number,
      default: 1,
    },
    total_sqft: {
      type: Number,
    },
    notes: {
      type: String,
    },
    pharma_name: {
      type: String,
    },
    pharma_photo: {
      type: String,
    },
    pharma_photo_public_id: {
      type: String,
    },
    products: [
      {
        product_name: { type: String },
        product_code: { type: String },
        product_photo: { type: String },
        product_photo_public_id: { type: String },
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
    installation_rate_per_roll: {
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
