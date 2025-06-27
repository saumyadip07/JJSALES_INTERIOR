import express from "express";
import { validateRequest } from "../middlewares/validator.js";
import { isAuthenticated } from "../middlewares/auth.middleware.js";
import {
  loginValidator,
  changePasswordValidator,
} from "../validators/auth.validator.js";
import {
  loginAPI,
  RefreshTokenAPI,
  changePassword,
  // forgotPassword,
} from "../controllers/auth.controller.js";

const router = express.Router();


//POST
//login
router.post("/login",
  validateRequest(loginValidator),
  loginAPI);

//POST
// Refresh token
router.post("/refresh-token",
  RefreshTokenAPI);

//PUT
// change password
router.put(
  "/password/change",
  isAuthenticated,
  validateRequest(changePasswordValidator),
  changePassword
);


//POST
//forgot passord
// router.post("/password/forgot", isAuthenticated, forgotPassword);

export default router;
