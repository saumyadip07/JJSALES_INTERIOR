import cloudinary from "../config/cloudinary.js";

export const uploadToCloudinary = async (fileBuffer, folderName) => {
  return new Promise((resolve, reject) => {
    cloudinary.uploader
      .upload_stream({ folder: folderName }, (error, result) => {
        if (error) return reject(error);
        resolve(result);
      })
      .end(fileBuffer);
  });
};




export const deleteFromCloudinary = async (public_id) => {
  await cloudinary.uploader.destroy(public_id);
};
