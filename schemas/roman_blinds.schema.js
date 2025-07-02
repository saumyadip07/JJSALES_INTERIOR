//Packages
import mongoose from "mongoose";

// Roman Blinds Fields
export const romanBlindsSchema = new mongoose.Schema(
  {
    brand: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Brand", // Assuming Brand is a master collection
    },
    style: {
      type: String,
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
    total_cloth: {
      type: Number,
    },
    cloth_unit: {
      type: String, // Example: Meter, Feet, etc.
    },
    astor_cost: {
      type: Number,
    },
    astor_unit: {
      type: String,
    },
    channel_cost: {
      type: Number,
    },
    channel_unit: {
      type: String,
    },
    notes: {
      type: String,
    },
    fabrics: [
      {
        fabric_brand: {
          type: String,
        },
        fabric_catalog: {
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
          type: String,
        },
        fabric_photo_public_id: {
          type: String,
        },
      },
    ],
    fabric_border: {
      type: Boolean,
      default: false,
    },
    // fabric_details: [
    //   {
    //     fabric_code: String,
    //     fabricName: String,
    //     quantity: Number,
    //     rate: Number,
    //     total: Number,
    //     fabricPhoto: String,
    //     fabricPhotoPublicId: String,
    //   },
    // ],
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
      type: String,
    },
    discount_on_product: {
      type: Number,
    },
  },
  { _id: false }
);