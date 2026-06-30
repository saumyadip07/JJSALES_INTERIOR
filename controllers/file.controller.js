// Models
import filesModel from "../models/file.model.js"; // Adjust path if needed


//utils
import {
  uploadToCloudinary,
  deleteFromCloudinary,
} from "../utils/uploadToCloudinary.js"; 

// -------------------------------------------------------------------------------------------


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
// @route   PUT /api/files/update
// @access  Public (or adjust based on your auth needs)
export const updatePhoto = async (req, res) => {
  try {
    const { publicId } = req.query; // renamed for clarity
    const existingFile = await filesModel.findOne({
      photo_public_id: publicId,
    });

    if (!existingFile) {
      return res.status(404).json({ message: "File not found" });
    }

    if (req.file) {
      // Delete the old one from Cloudinary
      if (existingFile.photo_public_id) {
        const deleteResult = await deleteFromCloudinary(
          existingFile.photo_public_id
        );
        if (!deleteResult.success) {
          console.warn(
            `Failed to delete old Cloudinary asset ${existingFile.photo_public_id}: ${deleteResult.message}`
          );
        }
      }

      // Upload new one
      const folderName = "JJ_Sales";
      const cloudinaryResult = await uploadToCloudinary(
        req.file.buffer,
        folderName
      );

      existingFile.photo = cloudinaryResult.secure_url;
      existingFile.photo_public_id = cloudinaryResult.public_id;
    }

    const updatedFile = await existingFile.save();

    res.status(200).json({
      success: true,
      message: "Photo updated successfully",
      data: {
        _id: updatedFile._id,
        photo: updatedFile.photo,
        photo_public_id: updatedFile.photo_public_id,
        createdAt: updatedFile.createdAt,
        updatedAt: updatedFile.updatedAt,
      },
    });
  } catch (error) {
    console.error("Error updating photo:", error);
    if (error.message.includes("Invalid file type")) {
      return res.status(400).json({ success: false, message: error.message });
    }
    res
      .status(500)
      .json({ success: false, message: "Server error", error: error.message });
  }
};


// @desc    Delete a photo
// @route   DELETE /api/files/delete
// @access  Public (or adjust based on your auth needs)
export const deletePhoto = async (req, res) => {
  try {
    const { publicId } = req.query;
    const fileToDelete = await filesModel.findOne({
      photo_public_id: publicId,
    });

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
    await filesModel.findOneAndDelete({photo_public_id: publicId});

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

// @desc    Get a single photo by public ID
// @route   GET /api/files/get-by-public-id
// @access  Public (or adjust based on your auth needs)
export const getPhotoByPublicId = async (req, res) => {
  try {
    const { publicId } = req.query;
    const photo = await filesModel.findOne({
      photo_public_id: publicId,
    });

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
