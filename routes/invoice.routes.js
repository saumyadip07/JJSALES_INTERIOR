
//packages
import express from "express";

//controller
import { createInvoice } from "../controllers/invoice.controller.js";
//middlewares
import { isAuthenticated, isEmployee } from "../middlewares/auth.middleware.js";

const router = express.Router();

router.post("/create",
  isAuthenticated,
  isEmployee,
  createInvoice);



export default router;