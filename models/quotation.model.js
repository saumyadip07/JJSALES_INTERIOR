import mongoose from "mongoose";
import CategoryModel from "./category.model.js";

// Roman Blinds Fields
const romanBlindsSchema = new mongoose.Schema(
  {
    brand: String,
    style: String,
    sizeWidth: Number,
    sizeHeight: Number,
    unit: String,
    notes: String,
    fabrics: [
      {
        fabricName: String,
        fabricCode: String,
        rate: Number,
        includeGst: Boolean,
      },
    ],
  },
  { _id: false }
);

// Sofa Fields
const sofaSchema = new mongoose.Schema(
  {
    brand: String,
    model: String,
    color: String,
    fabric: String,
  },
  { _id: false }
);

// Curtains Fields
const curtainsSchema = new mongoose.Schema(
  {
    brand: String,
    sizeWidth: Number,
    sizeHeight: Number,
    unit: String,
    installationCharges: Number,
  },
  { _id: false }
);


const roomSchema = new mongoose.Schema(
  {
    roomName: String,
    categories: {
      type:mongoose.Schema.Types,
      ref: "Category",
    } // Will store discriminator subdocuments
  },
  { _id: false }
);




CategoryModel.discriminator("Roman Blinds", romanBlindsSchema);
CategoryModel.discriminator("Sofa", sofaSchema);
CategoryModel.discriminator("Curtains", curtainsSchema);


const quotationSchema = new mongoose.Schema(
  {
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Customer",
      required: true,
    },
    referenceNo: String,
    deliveryDate: Date,
    deliveryAddress: String,
    contactPersonName: String,
    contactPhone: String,
    rooms: [roomSchema],
  },
  { timestamps: true }
);

const Quotation = mongoose.model("Quotation", quotationSchema);

export default Quotation;
