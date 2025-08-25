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
      type: mongoose.Schema.Types.ObjectId, // Example: Queen, King, etc.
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
    notes: {
      type: String,
    },
    pharma: {
      name: {
        type: String,
      },
      photo: {
        type: String, // Cloudinary image URL
      },
      photo_public_id: {
        type: String,
      },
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
        rate: {
          type: Number,
        },
        total_rate: {
          type: Number,
        },
        photo: {
          type: String,
        },
        photo_public_id: {
          type: String,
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
  { _id: true }
);