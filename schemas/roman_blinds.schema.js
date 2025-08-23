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

    channel_len: {
      type: Number,
    },

    channel_unit: {
      type: String,
    },

    channel_cost: {
      type: Number,
    },
    sqft: {
      type: Number,
    },

    notes: {
      type: String,
    },
    fabrics: [
      {
        brand: {
          type: String,
        },
        catalog: {
          type: String,
        },
        code: {
          type: String,
        },
        width: {
          type: Number,
        },
        quantity: {
          type: Number,
          default: 1,
        },
        rate: { type: Number },
        total_rate: { type: Number },
        parts: {
          type: Number,
        },
        cloth: {
          type: Number,
        },
        total_cloth: {
          type: Number,
        },
        cloth_unit: {
          type: String, // Example: Meter, Feet, etc.
        },
        cloth_cost: {
          type: Number,
        },
        total_astor: {
          type: Number,
        },
        astor_unit: {
          type: String,
        },
        astor_cost: {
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

    labour_rate: {
      type: Number,
    },
    labour_cost: {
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
    discount_amount: {
      type: Number,
    },
    total_amount: {
      type: Number,
    },
  },
  { _id: true }
);