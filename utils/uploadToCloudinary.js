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




export const deleteFromCloudinary = async (publicId) => {
  if (!publicId) {
    console.warn(
      "deleteFromCloudinary: No publicId provided. Skipping deletion."
    );
    return { success: false, message: "No publicId provided" };
  }
  try {
    console.log(
      `[deleteFromCloudinary] Attempting to delete asset with public_id: ${publicId}`
    );
    const result = await cloudinary.uploader.destroy(publicId);
    console.log("[deleteFromCloudinary] Cloudinary deletion result:", result);
    if (result.result === "ok") {
      console.log(
        `[deleteFromCloudinary] Successfully deleted Cloudinary asset: ${publicId}`
      );
      return { success: true, message: "Asset deleted successfully" };
    } else {
      console.error(
        `[deleteFromCloudinary] Cloudinary deletion failed for ${publicId}:`,
        result.result
      );
      return { success: false, message: `Deletion failed: ${result.result}` };
    }
  } catch (error) {
    console.error(
      `[deleteFromCloudinary] Error deleting from Cloudinary (${publicId}):`,
      error.message
    );
    throw new Error(`Cloudinary deletion error: ${error.message}`);
  }
};


