//Packages
import mongoose from "mongoose";

const typeSchema = new mongoose.Schema(
  {
    name: {
      type: String,
    },
    brand: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Brand",
    },
  },
  {
    versionKey: false,
    timestamps: true,
  }
);

const TypeModel = mongoose.model("Type", typeSchema);
export default TypeModel;
