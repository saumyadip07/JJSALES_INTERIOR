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
    // discount_type: {
    //   type: String, // Flat / %
    // },
    // discount_on_product: {
    //   type: Number,
    // },
    discount_amount: {
      type: Number,
    },
    total_amount: {
      type: Number,
    },
  },
  { _id: true }
);
