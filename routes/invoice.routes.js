//packages
import express from "express";
//controller
import {
  createInvoice,
  deleteInvoice,
  getAllInvoices,
  getInvoiceByQuotationId,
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

//get all invoices
router.get("/get-all", isAuthenticated, isEmployee, getAllInvoices);

//get invoice by quotation id
router.get(
  "/:quotation_id",
  isAuthenticated,
  isEmployee,
  getInvoiceByQuotationId
);


//update invoice by quotation id
router.put(
  "/update/:quotation_id",
  isAuthenticated,
  isEmployee,
  updateInvoice
);


//delete invoice by quotation id
router.delete(
  "/delete/:quotation_id",
  isAuthenticated,
  isEmployee,
  deleteInvoice
);
export default router;
