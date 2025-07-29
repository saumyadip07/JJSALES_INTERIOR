//packages
import express from "express";

//controllers
import {
  // createOrUpdateQuotation,
  createQuotation,
  deleteCategoryObjectOrRoom,
  deleteQuotation,
  getAllQuotations,
  getCategoryData,
  getSingleQuotation,
  // updateCategoryDataInQuotation,
  updateQuotation,
  updateDetailsForQuotation
} from "../controllers/quotation.controller.js";

//config
import upload from "../config/multer.js";

//middlewares
import { isAuthenticated, isEmployee } from "../middlewares/auth.middleware.js";


//routes
const router = express.Router();

// create or update quotation
// Dynamic field generation
const fabricPhotoFields = Array.from({ length: 10 }).map((_, i) => ({
  name: `fabrics_${i}_photo`,
  maxCount: 1,
}));

const catalogsPhotoFields = Array.from({ length: 10 }).map((_, i) => ({
  name: `catalogs_${i}_photo`,
  maxCount: 1,
}));

const productsPhotoFields = Array.from({ length: 10 }).map((_, i) => ({
  name: `products_${i}_photo`,
  maxCount: 1,
}));

// Add any static fields like 'pharma_photo'
const uploadFields = [
  { name: "pharma_photo", maxCount: 1 },
  { name: "design_photo", maxCount: 1 },
  { name: "sofa_photo", maxCount: 1 },
  ...fabricPhotoFields,
  ...catalogsPhotoFields,
  ...productsPhotoFields,
];

// create quotation

// router.post(
//   "/create",
//   isAuthenticated,
//   isEmployee,
//   upload.fields(uploadFields), // 👈 Dynamic fields used here
//   (req, res, next) => {
//     console.log("Incoming Files:", req.files);
//     console.log("Incoming Body:", req.body);
//     next();
//   },
//   createOrUpdateQuotation
// );

router.post(
  "/create",
  isAuthenticated,
  isEmployee,
 createQuotation
)


//update quotation
router.put(
  "/update/:quotation_id",
  isAuthenticated,
  isEmployee,
  // upload.fields(uploadFields), // 👈 Dynamic fields used here
  // (req, res, next) => {
  //   console.log("Incoming Files:", req.files);
  //   console.log("Incoming Body:", req.body);
  //   next();
  // },
  updateQuotation
);


// // update quotation
// router.put(
//   "/update/:quotation_id/:room_id/:category_data_id",
//   isAuthenticated,
//   isEmployee,
//   upload.fields(uploadFields), // 👈 Dynamic fields used here
//   (req, res, next) => {
//     console.log("Incoming Files:", req.files);
//     console.log("Incoming Body:", req.body);
//     next();
//   },
//   updateCategoryDataInQuotation
// );


// delete category object or room
router.delete(
  "/delete/:quotation_id",
  isAuthenticated,
  isEmployee,
  deleteCategoryObjectOrRoom
);


//delete quotation 
router.delete("/delete",
  isAuthenticated,
  isEmployee,
  deleteQuotation
);


//get-all quotations
router.get("/get-all",
  isAuthenticated,
  isEmployee,
  getAllQuotations
);


// single quotation
router.get("/single/:quotation_id",
  isAuthenticated,
  isEmployee,
  getSingleQuotation
);


//get category data or particular object data of quotation
router.get("/:quotation_id/:room_id/:category_id",
  isAuthenticated,
  isEmployee,
  getCategoryData
)


//update customer for quotation
router.put("/update-details/:quotation_id",
  isAuthenticated,
  isEmployee,
  updateDetailsForQuotation
)
export default router;
