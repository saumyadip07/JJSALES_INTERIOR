import mongoose from "mongoose";

const productSchema = mongoose.Schema(
  {
    type: {
      type: String,
    },
    code: {
      type: String,
    },
    name: {
      type: String,
    },
    color: {
      type: String,
    },
     isDeleted: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

const ProductModel = new mongoose.model("Product", productSchema);
export default ProductModel;
