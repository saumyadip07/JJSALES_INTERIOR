//Packages
import express from "express";

//middlewares
import { validateRequest } from "../middlewares/validator.js";
import { isAuthenticated, isEmployee } from "../middlewares/auth.middleware.js";

//validator
import { createTypeValidator } from "../validators/type.validator.js";

//controller
import { createType, deleteType, getAllTypes, getTypeByBrandId, updateType } from "../controllers/type.controller.js";

//Routes
const router = express.Router();


//---------------------------------------------------------------------

//POST
// Create a new type
router.post("/create",
  isAuthenticated,
  isEmployee,
  validateRequest(createTypeValidator),
  createType);

//GET
// Get all types
router.get("/get-all",
  isAuthenticated,
  isEmployee,
  getAllTypes
);


//GET
//Get types by brandId
router.get(
  "/get-by-brand/:brandId",
  isAuthenticated,
  isEmployee,
  getTypeByBrandId
);


//PUT
//update type by id
router.put(
  "/update/:id",
  isAuthenticated,
  isEmployee,
  updateType

)

//DELETE
//delete type by id
router.delete(
  "/delete/:id",
  isAuthenticated,
  isEmployee,
  deleteType
)
export default router;