//Packages
import mongoose from "mongoose";
//Mattress fields
export const mattressSchema = new mongoose.Schema(
  {
    brand: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Brand",
    },
    model: {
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
    fabrics: [
      {
        fabric_code: {
          type: String,
        },
        fabric_name: {
          type: String,
        },
        fabric_color: {
          type: String,
        },
        fabric_Qty: {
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
    discount_type: {
      type: String,
    },
    discount_on_product: {
      type: Number,
    },
  },
  {
    _id: false,
  }
);