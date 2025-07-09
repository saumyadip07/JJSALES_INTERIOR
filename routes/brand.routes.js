//Packages
import express from "express";

//validator
import { createBrandValidator } from "../validators/brand.validator.js";

//middleware
import { validateRequest } from "../middlewares/validator.js";
import { isAuthenticated, isEmployee } from "../middlewares/auth.middleware.js";

//controller
import { createBrand, getAllBrands } from "../controllers/brand.controller.js";

//Routes
const router = express.Router();


//---------------------------------------------------------------------


//POST
// Create a new brand
router.post("/create",
  isAuthenticated,
  isEmployee,
  validateRequest(createBrandValidator),
  createBrand
);

//GET
// get all brands
router.get("/get-all",
  isAuthenticated,
  isEmployee,
  getAllBrands
)

export default router;