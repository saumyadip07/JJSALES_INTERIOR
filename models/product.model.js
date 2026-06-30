//packages
import mongoose from "mongoose";

const productSchema = mongoose.Schema(
  {
    category: {
      type:String
    },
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
    rate: {
      type: Number,
      default: 0,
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
