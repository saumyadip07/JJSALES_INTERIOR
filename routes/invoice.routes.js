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

const router = express.Router();

//create invoice
router.post(
  "/create/:quotation_id",
  isAuthenticated,
  isEmployee,
  createInvoice
);

//get invoice overview
router.get("/overview/:invoice_id", isAuthenticated, isEmployee, getInvoiceOverview);

//get all invoices
router.get("/get-all", isAuthenticated, isEmployee, getAllInvoices);


//get invoice by quotation id
router.get("/:id", isAuthenticated, isEmployee, getSingleInvoice);

//update invoice by quotation id
router.put("/update/:invoice_id", isAuthenticated, isEmployee, updateInvoice);

//delete invoice by quotation id
router.delete(
  "/delete/:invoice_id",
  isAuthenticated,
  isEmployee,
  deleteInvoice
);


//get sidebar invoice
router.get(
  "/sidebar/:quotation_id",
  isAuthenticated,
  isEmployee,
  getSidebarInvoice
);
export default router;
