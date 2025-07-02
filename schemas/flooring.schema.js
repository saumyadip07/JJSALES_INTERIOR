//Packages
import mongoose from "mongoose";


//flooring fields
export const flooringSchema = new mongoose.Schema(
  {
    brand: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Brand", // Assuming you have a Brand master collection
    },
    type: {
      type: String, // Example: Hardwood, Vinyl, etc.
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
          type:String,
        },
        photo: {
          type: String,
        } ,
        photo_public_id: {
          type: String
        }, 
      },
    ],
    misc_items: [
      {
        misc_name: {type: String},
        misc_rate: {type:Number},
        misc_quantity: {
          type: Number,
          default: 1,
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
  },
  { _id: false }
);