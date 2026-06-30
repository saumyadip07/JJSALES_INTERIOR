//Packages
import express from "express";

//Controllers
import {
  addCustomer,
  deleteCustomer,
  getAllCustomers,
  getCustomerBySearch,
  getSingleCustomer,
  updateCustomer,
} from "../controllers/customer.controller.js";

//Middlewares
import { validateRequest } from "../middlewares/validator.js";
import { isAuthenticated, isEmployee } from "../middlewares/auth.middleware.js";

//Validators
import { addCustomerValidator, updateCustomerValidator } from "../validators/customer.validator.js";

//Routes
const router = express.Router();

//---------------------------------------------------------------------

//POST
// add customer
router.post(
  "/add",
  isAuthenticated,
  isEmployee,
  validateRequest(addCustomerValidator),
  addCustomer
);

//GET
//get all customer
router.get("/get-all", isAuthenticated, isEmployee, getAllCustomers);

//GET
//get single customer
router.get("/get/:id", isAuthenticated, isEmployee, getSingleCustomer);

//GET
//get customer by name or phone
router.get("/search", isAuthenticated, isEmployee, getCustomerBySearch);

//Update
//update customer
router.put(
  "/update/:id",
  isAuthenticated,
  isEmployee,
  // validateRequest(updateCustomerValidator),
  updateCustomer
);

//DELETE
//delete customer
router.delete("/delete/:id", isAuthenticated, isEmployee, deleteCustomer);

export default router;
