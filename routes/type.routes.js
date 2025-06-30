//Packages
import express from "express";

//middlewares
import { validateRequest } from "../middlewares/validator.js";
import { isAuthenticated, isEmployee } from "../middlewares/auth.middleware.js";

//validator
import { createTypeValidator } from "../validators/type.validator.js";

//controller
import { createType } from "../controllers/type.controller.js";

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


export default router;