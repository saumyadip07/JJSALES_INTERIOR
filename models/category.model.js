//Packages
import mongoose from "mongoose";


const categorySchema = new mongoose.Schema(
  {
    name: {
      type: String,
    },
    image: {
      type: String, //cloudinary image url
    },
    image_public_id: { type: String }, //cloudinary public id for deletion
    position: {
      type: Number,
    },
    isDeleted: {
      type: Boolean,
      default: false,
    },
  },

  {
    timestamps: true,
    versionKey: false,
  },

);


const CategoryModel = mongoose.model("Category", categorySchema);
export default CategoryModel;