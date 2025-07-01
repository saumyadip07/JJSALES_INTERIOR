import mongoose from "mongoose";

// Base Schema for each Category item inside a Room
const categoryBaseSchema = new mongoose.Schema(
  {
    category_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Category", // Refers to your master CategoryModel
      required: true,
    },
    category_type: {
      type: String, // This will come from CategoryModel.name
      required: true,
    },
    category_image: {
      type: String,
    },
    category_image_public_id: {
      type: String,
    },
    position: {
      type: Number,
    },
  },
  { discriminatorKey: "category_type", _id: false }
);

// ----- Discriminator Schemas -----

//Mattress fields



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

// Temporary Model for applying discriminators
const CategoryItem = mongoose.model("CategoryItem", categoryBaseSchema);

CategoryItem.discriminator("Roman Blinds", romanBlindsSchema);
CategoryItem.discriminator("Sofa", sofaSchema);
CategoryItem.discriminator("Curtains", curtainsSchema);

// ----- Room Schema -----
const roomSchema = new mongoose.Schema(
  {
    roomName: String,
    categories: [categoryBaseSchema], // Subdocument Discriminators
  },
  { _id: false }
);

// ----- Final Quotation Schema -----
const quotationSchema = new mongoose.Schema(
  {
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Customer",
      // required: true,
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

const QuotationModel = mongoose.model("Quotation", quotationSchema);
export default QuotationModel;
