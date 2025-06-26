import express from "express";
import { validateRequest } from "../middlewares/validator.js";
import {

  registerEmployeeValidator,
} from "../validators/employee.validator.js";
import { registerEmployee } from "../controllers/employee.controller.js";

const router = express.Router();

//routes
router.post(
  "/register",
  validateRequest(registerEmployeeValidator),
  registerEmployee
);


export default router;