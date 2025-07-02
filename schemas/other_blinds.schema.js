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
      type: String, // Example: "Plain Fold", "Roller", etc.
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
    total_sqft: {
      type: Number,
    },
    notes: {
      type: String,
    },
    fabrics: [
      {
        fabric_name: {
          type: String,
        },
        fabric_code: {
          type: String,
        },
        fabric_quantity: {
          type: Number,
          default: 1,
        },
        fabric_photo: {
          type: String, // Store Cloudinary URL or any storage URL
        },
        fabric_photo_public_id: {
          type: String, // For easier deletion from Cloudinary if needed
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
  },
  { _id: false } // Important for embedding inside parent array like "categories"
);
