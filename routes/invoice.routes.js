//packages
import express from "express";
//controller
import {
  createInvoice,
  deleteInvoice,
  getAllInvoices,
  getInvoiceOverview,
  getSidebarInvoice,
  getSingleInvoice,
  updateInvoice,
} from "../controllers/invoice.controller.js";
//middlewares
import { isAuthenticated, isEmployee } from "../middlewares/auth.middleware.js";

//routes
const router = express.Router();


//----------------------------------------------------------------------------------------------


//POST
//create invoice
router.post(
  "/create/:quotation_id",
  isAuthenticated,
  isEmployee,
  createInvoice
);

//GET
//get invoice overview
router.get("/overview/:invoice_id", isAuthenticated, isEmployee, getInvoiceOverview);

//GET
//get all invoices
router.get("/get-all", isAuthenticated, isEmployee, getAllInvoices);


//GET
//get invoice by quotation id
router.get("/:id", isAuthenticated, isEmployee, getSingleInvoice);

//PUT
//update invoice by quotation id
router.put("/update/:invoice_id", isAuthenticated, isEmployee, updateInvoice);


//DELETE
//delete invoice by quotation id
router.delete(
  "/delete/:invoice_id",
  isAuthenticated,
  isEmployee,
  deleteInvoice
);


//GET
//get sidebar invoice
router.get(
  "/sidebar/:quotation_id",
  isAuthenticated,
  isEmployee,
  getSidebarInvoice
);
export default router;
