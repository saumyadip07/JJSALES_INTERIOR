import InvoiceModel from "../models/invoice.model.js";
import QuotationModel from "../models/quotation.model.js"

export const generateQuotationId = async () => {
  const lastQuotation = await QuotationModel.findOne({
    isDeleted: false,
  }).sort({ createdAt: -1 });


  let lastNumber = 0;

  if (lastQuotation?.quotationId && lastQuotation.quotationId.includes("-")) {
    const parts = lastQuotation.quotationId.split("-");
    lastNumber = parseInt(parts[2]) || 0;
  }

  const newNumber = lastNumber + 1;

  return `Q-${Math.floor(1000 + Math.random() * 9000)}-${newNumber}`;
};



export const generateInvoiceNo = async () => {
  const lastInvoice = await InvoiceModel.findOne({
    isDeleted: false,
  }).sort({ createdAt: -1 });

  let lastNumber = 0;

  if (lastInvoice?.invoice_no && lastInvoice.invoice_no.includes("-")) {
    const parts = lastInvoice.invoice_no.split("-");
    lastNumber = parseInt(parts[1]) || 0;
  }

  const newNumber = lastNumber + 1;

  return `INV-${newNumber}`;
}

