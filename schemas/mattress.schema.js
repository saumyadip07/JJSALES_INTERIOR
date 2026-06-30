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
        code: {
          type: String,
        },
        name: {
          type: String,
        },
        color: {
          type: String,
        },
        quantity: {
          type: Number,
          default: 1,
        },
        rate: { type: Number },
        total_rate: { type: Number },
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
    discount_type: {
      type: String,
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
  {
    _id: true,
  }
);