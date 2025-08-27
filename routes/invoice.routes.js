//packages
import express from "express";

//controller
import {
  createInvoice,
  getAllInvoices,
  getInvoiceByQuotationId,
} from "../controllers/invoice.controller.js";
//middlewares
import { isAuthenticated, isEmployee } from "../middlewares/auth.middleware.js";

const router = express.Router();

//create invoice
router.post("/create", isAuthenticated, isEmployee, createInvoice);

//get all invoices
router.get("/get-all", isAuthenticated, isEmployee, getAllInvoices);

//get invoice by quotation id
router.get(
  "/:quotation_id",
  isAuthenticated,
  isEmployee,
  getInvoiceByQuotationId
);

export default router;
