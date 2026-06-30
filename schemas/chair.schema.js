//Packages
import mongoose from "mongoose";

//chair fields
export const chairSchema = new mongoose.Schema(
  {
    brand: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Brand", // Referring Brand master
    },
    type: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Type",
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
    notes: {
      type: String,
    },
    pharma: {
      photo: {
        type: String,
      },
      photo_public_id: {
        type: String,
      },
    },
    fabrics: [
      {
        name: { type: String },
        code: { type: String },
        photo: { type: String },
        photo_public_id: { type: String },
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
    other_charges: {
      type: Number,
    },
    discount_type: {
      type: String, // Flat / %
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
