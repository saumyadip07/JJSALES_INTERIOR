import express from "express";

import {
  createAddress,
  deleteAddress,
  getAllAddresses,
  updateAddress,
} from "../controllers/address.controller.js";
import { isAuthenticated, isEmployee } from "../middlewares/auth.middleware.js";

const router = express.Router();

router.post("/add/:customerId", isAuthenticated, isEmployee, createAddress);
router.delete(
  "/delete/:customerId/:addressId",
  isAuthenticated,
  isEmployee,
  deleteAddress
);

router.put(
  "/update/:customerId/:addressId",
  isAuthenticated,
  isEmployee,
  updateAddress
);


router.get("/:customerId",
  isAuthenticated,
  isEmployee,
  getAllAddresses
);


export default router;