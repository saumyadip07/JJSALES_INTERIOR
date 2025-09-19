import express from "express";

import {createAddress, deleteAddress } from "../controllers/address.controller.js";
import { isAuthenticated, isEmployee } from "../middlewares/auth.middleware.js";

const router = express.Router();

router.post("/add/:id", isAuthenticated, isEmployee, createAddress);
router.delete(
  "/delete/:customerId/:addressId",
  isAuthenticated,
  isEmployee,
  deleteAddress
);


export default router;