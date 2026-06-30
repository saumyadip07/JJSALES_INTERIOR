//packages
import mongoose from "mongoose";


const fileSchema = new mongoose.Schema({
  photo: {
    type: String,
  
  },
  photo_public_id: {
    type: String,
  
  },

}, {
  versionKey: false,
  timestamps: true
})

const filesModel = mongoose.model("Files", fileSchema);
export default filesModel;