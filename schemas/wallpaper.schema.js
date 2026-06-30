//Packages
import mongoose from "mongoose";


//wallpaper fields
export const wallpaperSchema = new mongoose.Schema(
  {
    description: [
      {
        brand: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "Brand", // Assuming Brand is a master collection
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
        number_of_rolls: {
          type: Number,
          default: 1,
        },
        sqft: {
          type: Number,
        },
      },
    ],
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

    products: [
      {
        name: { type: String },
        code: { type: String },
        rate: {
          type: Number,
        },
        roll: {
          type: Number,
        },
        total_rate: {
          type: Number,
        },
        photo: { type: String },
        photo_public_id: { type: String },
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

    installation_rate_per_roll: {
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
    sub_total: {
      type: Number,
    },
    total_amount: {
      type: Number,
    },
  },
  { _id: true }
);
