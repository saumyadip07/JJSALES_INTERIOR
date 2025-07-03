import multer from "multer";

// Allowed file types
const allowedMimeTypes = ["image/jpeg", "image/png", "image/jpg", "image/webp","image/svg+xml"];

// File filter function for type checking
const fileFilter = (req, file, cb) => {
  console.log("file", file);
  if (allowedMimeTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(
      new Error("Invalid file type. Only JPG, JPEG, PNG, WEBP and SVG files are allowed.")
    );
  }
};

// Multer memory storage
const storage = multer.memoryStorage();

 const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 MB limit
  },
});

export default upload;
