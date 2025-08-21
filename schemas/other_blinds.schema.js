//Packages
import mongoose from "mongoose";

//other Blinds fields
export const otherBlindsSchema = new mongoose.Schema(
  {
    brand: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Brand", // Assuming you have a Brand master collection
    },
    style: {
      type: mongoose.Schema.Types.ObjectId, // Example: "Plain Fold", "Roller", etc.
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
    quantity: {
      type: Number,
      default: 1,
    },
    total_sqft: {
      type: Number,
    },
    notes: {
      type: String,
    },
    fabrics: [
      {
        name: {
          type: String,
        },
        code: {
          type: String,
        },
        quantity: {
          type: Number,
          default: 1,
        },
        rate: { type: Number },
        total_rate: { type: Number },
        photo: {
          type: String, // Store Cloudinary URL or any storage URL
        },
        photo_public_id: {
          type: String, // For easier deletion from Cloudinary if needed
        },
      },
    ],
    include_gst: {
      type: Boolean,
      default: false,
    },
 
    delivery_charges: {
      type: Number,
    },
    installation_charges: {
      type: Number,
    },
    discount_type: {
      type: String, // Example: "Flat", "Percentage"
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
  { _id: true } // Important for embedding inside parent array like "categories"
);
