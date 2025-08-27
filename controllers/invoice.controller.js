//packages
import asyncHandler from "express-async-handler";
import mongoose from "mongoose";

//models
import InvoiceModel from "../models/invoice.model.js";
import QuotationModel from "../models/quotation.model.js";
import { generateInvoiceNo } from "../helper/randomNumberGenerator.js";

/**
 * @desc    Create a new invoice
 * @route   POST /api/invoice/create
 * @access  Private
 */
export const createInvoice = asyncHandler(async (req, res) => {
  const { quotation_id, amount_paid, total_amount } = req.body;

  if (!quotation_id) {
    res.status(400);
    throw new Error("quotation_id is required");
  }

  if (!amount_paid) {
    res.status(400);
    throw new Error("amount_paid is required");
  }

  const quotation = await QuotationModel.findOne({
    _id: quotation_id,
    isDeleted: false,
  });
  if (!quotation) {
    res.status(400);
    throw new Error("Quotation not found");
  }

  let customer_id = quotation.customer_id;
  let total = quotation.rooms.reduce((acc, room) => {
    return (
      acc +
      room.category_data.reduce(
        (catAcc, category) => catAcc + (category.total_amount || 0),
        0
      )
    );
  }, 0);

  // if (total !== total_amount) {
  //   res.status(400);
  //   throw new Error("Total amount does not match the quotation's final total amount");
  // }
  quotation.final_total_amount = total;
  await quotation.save();

  let invoice_no = await generateInvoiceNo();
  let due_date = quotation.delivery_date;

  const invoice = new InvoiceModel({
    quotation_id,
    customer_id: customer_id,
    invoice_no: invoice_no,

    due_date: due_date,
    total_amount: total,
    amount_paid: amount_paid,
    isComplete: amount_paid >= total_amount ? true : false,
  });

  const savedInvoice = await invoice.save();

  if (!savedInvoice) {
    res.status(500);
    throw new Error("Failed to create invoice");
  }
  res.status(201).json({
    success: true,
    message: "Invoice created successfully",
    data: savedInvoice,
  });
});

/**
 * @desc    Get single invoice by quotation ID
 * @route   GET /api/invoice/:quotation_id
 * @access  Private
 */

export const getInvoiceByQuotationId = asyncHandler(async (req, res) => {
  const { quotation_id } = req.params;

  if (!quotation_id) {
    res.status(400);
    throw new Error("quotation_id is required");
  }

  const invoice = await InvoiceModel.findOne({
    quotation_id,
    isDeleted: false,
  });

  if (!invoice) {
    res.status(400);
    throw new Error("Invoice not found");
  }

  let invoiceData = await InvoiceModel.aggregate([
    {
      $match: {
        quotation_id: new mongoose.Types.ObjectId(quotation_id),
        isDeleted: false,
      },
    },
    {
      $lookup: {
        from: "customers",
        localField: "customer_id",
        foreignField: "_id",
        as: "customer",
      },
    },
    {
      $unwind: "$customer",
    },
    {
      $addFields: {
        amount_due: { $subtract: ["$total_amount", "$amount_paid"] },
      },
    },
    {
      $project: {
        _id: 1,
        quotation_id: 1,
        invoice_no: 1,
        invoice_date: 1,
        due_date: 1,
        total_amount: 1,
        amount_paid: 1,
        amount_due: 1,
        isComplete: 1,
        customer: {
          _id: "$customer._id",
          full_name: "$customer.full_name",
          email: "$customer.email",
          phone: "$customer.phone",
        },
      },
    },
  ]);
  console.log("invoiceData", invoiceData);
  if (!invoiceData || invoiceData.length === 0) {
    invoiceData = [];
  }

  res.status(200).json({
    success: true,
    message: "Invoice fetched successfully",
    data: invoiceData,
  });
});

/**
 * @desc    Get all invoices
 * @route   GET /api/invoice/get-all
 * @access  Private
 */

export const getAllInvoices = asyncHandler(async (req, res) => {
  const invoices = await InvoiceModel.aggregate([
    {
      $match: {
        isDeleted: false,
      },
    },
    {
      $lookup: {
        from: "customers",
        localField: "customer_id",
        foreignField: "_id",
        as: "customer",
      },
    },
    {
      $unwind: "$customer",
    },
    {
      $addFields: {
        amount_due: { $subtract: ["$total_amount", "$amount_paid"] },
      },
    },
    {
      $project: {
        _id: 1,
        quotation_id: 1,
        invoice_no: 1,
        invoice_date: 1,
        due_date: 1,
        total_amount: 1,
        amount_paid: 1,
        amount_due: 1,

        customer: {
          _id: "$customer._id",
          full_name: "$customer.full_name",
          email: "$customer.email",
          phone: "$customer.phone",
        },
      },
    },
    {
      $sort: { createdAt: -1 }, // Sort by creation date in descending order
    },
  ]);

  if (!invoices || invoices.length === 0) {
    return res.status(200).json({
      success: true,
      message: "No invoices found",
      data: [],
    });
  }

  res.status(200).json({
    success: true,
    message: "Invoices fetched successfully",
    data: invoices,
  });
});



/**
 * @desc    Update an invoice
 * @route   PUT /api/invoice/:id
 * @access  Private
 */

// export const updateInvoice = asyncHandler(async (req, res) => { 
  
// });