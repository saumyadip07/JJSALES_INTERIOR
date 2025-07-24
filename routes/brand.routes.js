//Packages
import express from "express";

//validator
import { createBrandValidator } from "../validators/brand.validator.js";

//middleware
import { validateRequest } from "../middlewares/validator.js";
import { isAuthenticated, isEmployee } from "../middlewares/auth.middleware.js";

//controller
import { createBrand, deleteBrand, getAllBrands, updateBrand } from "../controllers/brand.controller.js";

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


//PUT
// update brand by id
router.put(
  "/update/:id",
  isAuthenticated,
  isEmployee,
  updateBrand
  
)

//delete brand
// DELETE by id
router.delete(
  "/delete/:id",
  isAuthenticated,
  isEmployee,
  deleteBrand
)
export default router;