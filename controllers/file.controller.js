// controllers/fileController.js
import filesModel from "../models/file.model.js"; // Adjust path if needed
import {
  uploadToCloudinary,
  deleteFromCloudinary,
} from "../utils/uploadToCloudinary.js"; // Adjust path if needed, assuming 'utils' folder
// You will import the 'upload' middleware directly in your routes, not here.

// @desc    Upload a new photo
// @route   POST /api/files/upload
// @access  Public (or adjust based on your auth needs)
export const uploadPhoto = async (req, res,next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: "No file uploaded" });
    }

    // Use the existing uploadToCloudinary function
    const folderName = "JJ_Sales"; // Define your desired Cloudinary folder name
    const cloudinaryResult = await uploadToCloudinary(
      req.file.buffer,
      folderName
    );

    const newFile = await filesModel.create({
      photo: cloudinaryResult.secure_url,
      photo_public_id: cloudinaryResult.public_id,
    });

    res.status(200).json({
      success: true,
      message: "Photo uploaded successfully",
      data: {
        _id: newFile._id,
        photo: newFile.photo, // This is the URL
        photo_public_id: newFile.photo_public_id, // This is the public_id
        createdAt: newFile.createdAt,
        updatedAt: newFile.updatedAt,
      },
    });
  } catch (error) {
    console.error("Error uploading photo:", error);
    // Handle Multer errors specifically if they originate from fileFilter
    if (error.message.includes("Invalid file type")) {
      return res.status(400).json({success: false, message: error.message });
    }
    res.status(500).json({success: false, message: "Server error", error: error.message });
    // next(error);
  }
};

// @desc    Update an existing photo
// @route   PUT /api/files/:id
// @access  Public (or adjust based on your auth needs)
export const updatePhoto = async (req, res) => {
  try {
    const { id } = req.params;
    const existingFile = await filesModel.findById(id);

    if (!existingFile) {
      return res.status(404).json({ message: "File not found" });
    }

    // If a new file is uploaded, delete the old one from Cloudinary and upload the new one
    if (req.file) {
      if (existingFile.photo_public_id) {
        const deleteResult = await deleteFromCloudinary(
          existingFile.photo_public_id
        );
        if (!deleteResult.success) {
          console.warn(
            `Failed to delete old Cloudinary asset ${existingFile.photo_public_id}: ${deleteResult.message}`
          );
          // Decide if you want to abort the update or proceed. For now, we'll log and proceed.
        }
      }

      const folderName = "JJ_Sales"; // Use the same folder or a different one
      const cloudinaryResult = await uploadToCloudinary(
        req.file.buffer,
        folderName
      );

      existingFile.photo = cloudinaryResult.secure_url;
      existingFile.photo_public_id = cloudinaryResult.public_id;
    }
    // else if (req.body.photo) {
    //   // This block handles cases where the photo URL might be sent directly,
    //   // without a new file upload. Be cautious with this as it bypasses Cloudinary upload.
    //   // You might want to remove this if all photo updates MUST involve a file upload.
    //   // If you keep this, ensure you understand its implications regarding public_id and old image deletion.
    //   existingFile.photo = req.body.photo;
    //   // If updating with a new photo URL, you might need to nullify photo_public_id
    //   // or update it based on the new URL if it's a Cloudinary URL.
    //   // For now, if no new file, we assume public_id remains the same unless explicitly set to null.
    //   existingFile.photo_public_id = existingFile.photo_public_id || null; // Or handle as per your logic
    // }

    const updatedFile = await existingFile.save();

    res.status(200).json({
      success: true,
      message: "Photo updated successfully",
      data: {
        _id: updatedFile._id,
        photo: updatedFile.photo, // This is the URL
        photo_public_id: updatedFile.photo_public_id, // This is the public_id
        createdAt: updatedFile.createdAt,
        updatedAt: updatedFile.updatedAt,
      },
    });
  } catch (error) {
    console.error("Error updating photo:", error);
    if (error.message.includes("Invalid file type")) {
      return res.status(400).json({success: false, message: error.message });
    }
    res.status(500).json({success: false, message: "Server error", error: error.message });
  }
};

// @desc    Delete a photo
// @route   DELETE /api/files/:id
// @access  Public (or adjust based on your auth needs)
export const deletePhoto = async (req, res) => {
  try {
    const { id } = req.params;
    const fileToDelete = await filesModel.findById(id);

    if (!fileToDelete) {
      return res.status(404).json({ message: "File not found" });
    }

    // Delete from Cloudinary using the existing function
    if (fileToDelete.photo_public_id) {
      const deleteResult = await deleteFromCloudinary(
        fileToDelete.photo_public_id
      );
      if (!deleteResult.success) {
        console.error(
          `Error deleting from Cloudinary for ${fileToDelete.photo_public_id}: ${deleteResult.message}`
        );
        // Decide if you want to still delete from DB or return an error
        // For robustness, you might want to consider if DB deletion should proceed even if Cloudinary fails.
        // For now, if Cloudinary deletion fails, we'll still attempt to delete from DB.
      }
    } else {
      console.warn(
        `No public_id found for file ${id}. Skipping Cloudinary deletion.`
      );
    }

    // Delete from MongoDB
    await filesModel.findByIdAndDelete(id);

    res.status(200).json({success: true, message: "Photo deleted successfully" });
  } catch (error) {
    console.error("Error deleting photo:", error);
    res.status(500).json({success: false, message: "Server error", error: error.message });
  }
};

// @desc    Get all photos
// @route   GET /api/files
// @access  Public (or adjust based on your auth needs)
export const getAllPhotos = async (req, res) => {
  try {
    const photos = await filesModel.find({});
    if(!photos) {
      res.status(404);
      throw new Error("No photos found");
    }
    res.status(200).json(
      {
        success: true,
        message: "Photos fetched successfully",
        data: 
          photos.map((file) => ({
            _id: file._id,
            photo: file.photo,
            photo_public_id: file.photo_public_id,
            createdAt: file.createdAt,
            updatedAt: file.updatedAt,
          }))
     }
      
    );
  } catch (error) {
    console.error("Error fetching photos:", error);
    res.status(500).json({success: false, message: "Server error", error: error.message });
  }
};

// @desc    Get a single photo by ID
// @route   GET /api/files/:id
// @access  Public (or adjust based on your auth needs)
export const getPhotoById = async (req, res) => {
  try {
    const { id } = req.params;
    const photo = await filesModel.findById(id);

    if (!photo) {
      return res.status(404).json({ message: "Photo not found" });
    }

    res.status(200).json({
      success: true,
      message: "Photo fetched successfully",
      data: {
        _id: photo._id,
        photo: photo.photo,
        photo_public_id: photo.photo_public_id,
        createdAt: photo.createdAt,
        updatedAt: photo.updatedAt,
      }
    });
  } catch (error) {
    console.error("Error fetching photo by ID:", error);
    res.status(500).json({success: false, message: "Server error", error: error.message });
  }
};
