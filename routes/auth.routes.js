// Packages
import express from "express";

//Middlewares
import { validateRequest } from "../middlewares/validator.js";
import { isAuthenticated } from "../middlewares/auth.middleware.js";

// Validators
import {
  loginValidator,
  changePasswordValidator,
} from "../validators/auth.validator.js";

// Controllers
import {
  loginAPI,
  accessTokenAPI,
  changePassword,
  // forgotPassword,
} from "../controllers/auth.controller.js";

// Routes
const router = express.Router();

// --------------------------------------------------------------------------------

//POST
// Login
router.post("/login", validateRequest(loginValidator), loginAPI);

//POST
// Refresh token
router.post("/access-token", accessTokenAPI);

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
