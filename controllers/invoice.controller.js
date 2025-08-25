import asyncHandler from "express-async-handler";


import InvoiceModel from "../models/invoice.model.js";
import QuotationModel from "../models/quotation.model.js";
import { generateInvoiceNo } from "../helper/randomNumberGenerator.js";


export const createInvoice = asyncHandler(async (req, res) => {
  const {
    quotation_id,
    amount_paid,
    total_amount
  } = req.body;
  
  if(!quotation_id){
    res.status(400);
    throw new Error("quotation_id is required");
  }

  if(!amount_paid){
    res.status(400);
    throw new Error("amount_paid is required");
  }

  const quotation=await QuotationModel.findOne({_id:quotation_id, isDeleted: false });
  if(!quotation) {
    res.status(400);
    throw new Error("Quotation not found");
  }

 let customer_id=quotation.customer_id;
let total =quotation.rooms.reduce((acc, room) => {
    return acc + room.category_data.reduce((catAcc, category) => catAcc + (category.total_amount || 0), 0);
  }, 0);

  // if (total !== total_amount) { 
  //   res.status(400);
  //   throw new Error("Total amount does not match the quotation's final total amount");
  // }
  quotation.final_total_amount=total;
  await quotation.save();

 let  invoice_no =await generateInvoiceNo();
 let  due_date = quotation.delivery_date;
  
  const invoice = new InvoiceModel({
    quotation_id,
    customer_id: customer_id,
    invoice_no: invoice_no,
    
    due_date: due_date,
    total_amount: total,
    amount_paid: amount_paid,
    isComplete: amount_paid >= total_amount? true : false
  });

  const savedInvoice = await invoice.save();

  if(!savedInvoice) {
    res.status(500);
    throw new Error("Failed to create invoice");
  }
  res.status(201).json({
    success: true,
    message: "Invoice created successfully",
    data: savedInvoice
  });
})
