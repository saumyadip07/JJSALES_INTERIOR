//Packages
import mongoose from "mongoose";

//flooring fields
export const flooringSchema = new mongoose.Schema(
  {
    brand: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Brand", // Assuming you have a Brand master collection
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
    sqft: {
      type: Number,
    },
    notes: {
      type: String,
    },
    catalogs: [
      {
        catalog: {
          type: String,
        },
        code: {
          type: String,
        },
        rate: {
          type: Number,
        },
        price: {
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
    misc_items: [
      {
        name: { type: String },
        rate: { type: Number },
        quantity: {
          type: Number,
          default: 1,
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
    gst_rate: {
      type: Number,
    },
    tax_amount: {
      type: Number,
    },
    installation_rate: {
      type: Number,
    },
    delivery_charges: {
      type: Number,
    },
    isOverallDiscount: {
      type: Boolean,
      default: false,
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
    sub_total: {
      type: Number,
    },
    total_amount: {
      type: Number,
    },
  },
  { _id: true }
);
