import express from "express";
import { validateRequest } from "../middlewares/validator.js";
import {
  loginValidator,
 
} from "../validators/auth.validator.js";
import {
  loginAPI,
  RefreshTokenAPI,

} from "../controllers/auth.controller.js";

const router = express.Router();


router.post("/login", validateRequest(loginValidator), loginAPI);

router.post("/refresh-token", RefreshTokenAPI);

export default router;
