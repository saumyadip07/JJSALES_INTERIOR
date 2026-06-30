//Packages
import express from "express";

//Middlewares
import { validateRequest } from "../middlewares/validator.js";

//Validators
import {

  registerEmployeeValidator,
} from "../validators/employee.validator.js";

//Controllers
import { registerEmployee } from "../controllers/employee.controller.js";

//Routes
const router = express.Router();

//--------------------------------------------------------------------------------

//POST
// register employee
router.post(
  "/register",
  validateRequest(registerEmployeeValidator),
  registerEmployee
);


export default router;