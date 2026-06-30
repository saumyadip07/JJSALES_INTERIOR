//packages
import express from "express";

//controllers
import {
  createAddress,
  deleteAddress,
  getAllAddresses,
  updateAddress,
} from "../controllers/address.controller.js";
//middlewares
import { isAuthenticated, isEmployee } from "../middlewares/auth.middleware.js";

//router
const router = express.Router();

//-------------------------------------------------------------------------------------------------

//POST
//Create Address

router.post("/add/:customerId", isAuthenticated, isEmployee, createAddress);

//DELETE
//Delete Address

router.delete(
  "/delete/:customerId/:addressId",
  isAuthenticated,
  isEmployee,
  deleteAddress
);


//PUT
//Update Address


router.put(
  "/update/:customerId/:addressId",
  isAuthenticated,
  isEmployee,
  updateAddress
);


//GET
//Get All Addresses of a Customer

router.get("/:customerId",
  isAuthenticated,
  isEmployee,
  getAllAddresses
);


export default router;