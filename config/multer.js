import multer from "multer";

// Allowed file types
const allowedMimeTypes = [
  "image/jpeg",
  "image/png",
  "image/jpg",
  "image/webp",
  "image/svg+xml",
];

// File filter function for type checking
const fileFilter = (req, file, cb) => {
  // console.log("file", file);
  // console.log("📦 Multer got:", file.fieldname, file.originalname);
  // console.log("Multer File Filter: Checking file...");
  // console.log("File originalname:", file.originalname);
  // console.log("File mimetype:", file.mimetype);
  if (allowedMimeTypes.includes(file.mimetype)) {
    // console.log("Multer File Filter: File type ALLOWED.");
    cb(null, true);
  } else {
    // console.log(
    //   "Multer File Filter: File type REJECTED. Mimetype:",
    //   file.mimetype
    // );
    cb(
      new Error(
        `Invalid file type for ${file.originalname}. Only JPG, JPEG, PNG, WEBP and SVG files are allowed. Received: ${file.mimetype}`
      )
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
