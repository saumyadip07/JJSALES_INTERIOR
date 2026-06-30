//Packages
import express from "express";

//validator
import {
  createBrandValidator,
  updateBrandValidator,
} from "../validators/brand.validator.js";

//middleware
import { validateRequest } from "../middlewares/validator.js";
import { isAuthenticated, isEmployee } from "../middlewares/auth.middleware.js";

//controller
import {
  createBrand,
  deleteBrand,
  getAllBrands,
  getSingleBrand,
  updateBrand,
} from "../controllers/brand.controller.js";

//Routes
const router = express.Router();

//---------------------------------------------------------------------

//POST
// Create a new brand
router.post(
  "/create",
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
  getAllBrands);

//GET
// get single brand
router.get("/:id",
  isAuthenticated,
  isEmployee,
  getSingleBrand);

//PUT
// update brand by id
router.put("/update/:id",
  isAuthenticated,
  isEmployee,
  validateRequest(updateBrandValidator),
  updateBrand);

// DELETE
// delete brand by id
router.delete("/delete/:id",
  isAuthenticated,
  isEmployee,
  deleteBrand);

export default router;
