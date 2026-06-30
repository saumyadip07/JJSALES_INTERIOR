//packages
import express from "express";

//controllers
import {
  changeRoomName,
  // createOrUpdateQuotation,
  createQuotation,
  deleteCategoryObjectOrRoom,
  deleteQuotation,
  getAllQuotations,
  getCategoryData,
  getQuotationOverview,
  getSingleQuotation,
  // updateCategoryDataInQuotation,
  updateQuotation,
} from "../controllers/quotation.controller.js";

//config
import upload from "../config/multer.js";

//middlewares
import { isAuthenticated, isEmployee } from "../middlewares/auth.middleware.js";

//routes
const router = express.Router();

//-----------------------------------------------------------------------------------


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


//POST
// create quotation

router.post("/create", isAuthenticated, isEmployee, createQuotation);


//PUT
//update quotation
router.put(
  "/update/:quotation_id",
  isAuthenticated,
  isEmployee,

  updateQuotation
);


//DELETE
// delete category object or room
router.delete(
  "/delete/:quotation_id/:room_id",
  isAuthenticated,
  isEmployee,
  deleteCategoryObjectOrRoom
);


//DELETE
//delete quotation
router.delete("/delete", isAuthenticated, isEmployee, deleteQuotation);


//GET
//get-all quotations
router.get("/get-all", isAuthenticated, isEmployee, getAllQuotations);


//GET
// single quotation
router.get("/:quotation_id", isAuthenticated, isEmployee, getSingleQuotation);


//PUT
//change room name
router.put(
  "/change-room-name/:quotation_id/:room_id",
  isAuthenticated,
  isEmployee,
  changeRoomName
);


//GET
// quotation overview
router.get("/overview/:quotation_id", isAuthenticated, isEmployee, getQuotationOverview);


//GET
//get category data or particular object data of quotation
router.get(
  "/:quotation_id/:room_id",
  isAuthenticated,
  isEmployee,
  getCategoryData
);

export default router;
