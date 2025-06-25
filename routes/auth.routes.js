import express from "express";
import { validateRequest } from "../middlewares/validator.js";
import {
  loginEmployeeValidator,
  registerEmployeeValidator,
} from "../validators/employee.validator.js";
import {
  loginEmployee,
  RefreshTokenEmployee,
  registerEmployee,
} from "../controllers/auth.controller.js";

const router = express.Router();

router.post(
  "/register/employee",
  validateRequest(registerEmployeeValidator),
  registerEmployee
);
router.post("/login/employee",validateRequest(loginEmployeeValidator), loginEmployee);
router.post("/refresh-token", RefreshTokenEmployee);

export default router;
