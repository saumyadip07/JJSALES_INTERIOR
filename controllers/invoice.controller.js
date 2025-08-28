//packages
import asyncHandler from "express-async-handler";
import mongoose from "mongoose";
import dayjs from "dayjs";
import utc from "dayjs/plugin/utc.js";
import timezone from "dayjs/plugin/timezone.js";
dayjs.extend(utc);
dayjs.extend(timezone);
//models
import InvoiceModel from "../models/invoice.model.js";
import QuotationModel from "../models/quotation.model.js";
import { generateInvoiceNo } from "../helper/randomNumberGenerator.js";

/**
 * @desc    Create a new invoice
 * @route   POST /api/invoice/create/:quotation_id
 * @access  Private
 */
export const createInvoice = asyncHandler(async (req, res) => {
  const { quotation_id } = req.params;
  const { amount_paid, total_amount } = req.body;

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
  quotation.isOpen = false;
  quotation.isInvoiced = true;
  await quotation.save();

  let invoice_no = await generateInvoiceNo();
  let due_date = quotation.delivery_date;
  let payment_history = [{ date: new Date(), amount: amount_paid }];

  const invoice = new InvoiceModel({
    quotation_id,
    customer_id: customer_id,
    invoice_no: invoice_no,

    due_date: due_date,
    total_amount: total,
    amount_paid: amount_paid,
    payment_history: payment_history,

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

// export const getAllInvoices = asyncHandler(async (req, res) => {
//   const { name, page, limit, startDate, endDate, isComplete } = req.query;


//   const invoices = await InvoiceModel.aggregate([
//     {
//       $match: {isDeleted: false},
//     },
//     {
//       $lookup: {
//         from: "customers",
//         localField: "customer_id",
//         foreignField: "_id",
//         as: "customer",
//       },
//     },
//     {
//       $unwind: {path: "$customer", preserveNullAndEmptyArrays: true}
//     },
//     {
//       $addFields: {
//         amount_due: { $subtract: ["$total_amount", "$amount_paid"] },
//       },
//     },
//     {
//       $project: {
//         _id: 1,
//         quotation_id: 1,
//         invoice_no: 1,
//         invoice_date: 1,
//         due_date: 1,
//         total_amount: 1,
//         amount_paid: 1,
//         amount_due: 1,

//         customer: {
//           _id: "$customer._id",
//           full_name: "$customer.full_name",
//           email: "$customer.email",
//           phone: "$customer.phone",
//         },
//       },
//     },
//     {
//       $sort: { createdAt: -1 }, // Sort by creation date in descending order
//     },
//   ]);

//   if (!invoices || invoices.length === 0) {
//     return res.status(200).json({
//       success: true,
//       message: "No invoices found",
//       data: [],
//     });
//   }

//   res.status(200).json({
//     success: true,
//     message: "Invoices fetched successfully",
//     data: invoices,
//   });
// });


export const getAllInvoices = asyncHandler(async (req, res) => {
  // 1. SETUP PARAMETERS AND PAGINATION
  const { name, page, limit, startDate, endDate, isComplete } = req.query;

  const pageNum = parseInt(page) || 1;
  const pageLimit = parseInt(limit) || 10;
  const skip = (pageNum - 1) * pageLimit;
  const timeZone = "Asia/Kolkata";

  // 2. BUILD DYNAMIC FILTERING STAGES
  const initialMatch = { isDeleted: false };

  if (isComplete) {
    initialMatch.isComplete = isComplete === "true";
  }

  if (startDate && endDate) {
    initialMatch.invoice_date = {
      $gte: dayjs.tz(startDate, timeZone).startOf("day").toDate(),
      $lte: dayjs.tz(endDate, timeZone).endOf("day").toDate(),
    };
  }

  const postLookupMatch = {};
  if (name) {
    postLookupMatch.$or = [
      { "customer.full_name": { $regex: name, $options: "i" } },
      { invoice_no: { $regex: name, $options: "i" } },
    ];
  }

  // 3. CONSTRUCT AGGREGATION PIPELINE
  const result = await InvoiceModel.aggregate([
    { $match: initialMatch },

    {
      $lookup: {
        from: "customers",
        localField: "customer_id",
        foreignField: "_id",
        as: "customer",
      },
    },

    { $unwind: { path: "$customer", preserveNullAndEmptyArrays: true } },

    {
      $addFields: {
        amount_due: { $subtract: ["$total_amount", "$amount_paid"] },
      },
    },

    { $match: postLookupMatch },

    { $sort: { invoice_date: -1 } },

    {
      $facet: {
        metadata: [{ $count: "count" }], // count = filtered total
        data: [
          { $skip: skip },
          { $limit: pageLimit },
          {
            $project: {
              _id: 1,
              quotation_id: 1,
              invoice_no: 1,
              isComplete: 1,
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
        ],
      },
    },
  ]);

  const invoices = result[0].data || [];
  const count = result[0].metadata[0]?.count || 0;

  // Fetch total invoices in DB (ignoring filters)
  const total = await InvoiceModel.countDocuments({ isDeleted: false });

  res.status(200).json({
    success: true,
    message: "Invoices fetched successfully",
    data: invoices,
    total, // total invoices in DB
    count, // filtered invoices count
    page: pageNum,
    limit: pageLimit,
    totalPages: Math.ceil(count / pageLimit),
  });
});







/**
 * @desc    Update an invoice
 * @route   PUT /api/invoice/:id
 * @access  Private
 */

export const updateInvoice = asyncHandler(async (req, res) => {
  const { quotation_id } = req.params;
  const { amount_paid, payment_terms, due_date } = req.body;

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

  if (invoice.isComplete) {
    res.status(400);
    throw new Error("Invoice is already completed and cannot be updated");
  }

  if (invoice.total_amount === invoice.amount_paid) {
    res.status(400);
    throw new Error("Invoice is already fully paid and cannot be updated");
  }

  if (invoice.total_amount < invoice.amount_paid + amount_paid) {
    res.status(400);
    throw new Error("Amount paid exceeds total amount");
  }

  invoice.amount_paid = invoice.amount_paid + amount_paid;
  if (invoice.amount_paid === invoice.total_amount) {
    invoice.isComplete = true;
  }
  invoice.payment_terms = payment_terms || invoice.payment_terms;
  invoice.payment_history.push({ date: new Date(), amount: amount_paid });
  invoice.due_date = due_date || invoice.due_date;

  await invoice.save();

  res.status(200).json({
    success: true,
    message: "Invoice updated successfully",
    data: invoice,
  });
});

/**
 * @desc    Delete an invoice
 * @route   DELETE /api/invoice/delete/:quotation_id
 * @access  Private
 */
export const deleteInvoice = asyncHandler(async (req, res) => {
  const { invoice_id } = req.params;

  if (!invoice_id) {
    res.status(400);
    throw new Error("invoice_id is required");
  }

  const invoice = await InvoiceModel.findOne({
    _id: invoice_id,
    isDeleted: false,
  });

  if (!invoice) {
    res.status(400);
    throw new Error("Invoice not found");
  }
  if (invoice.amount_paid > 0) {
    res.status(400);
    throw new Error("Invoice  has payments recorded");
  } else {
    invoice.isDeleted = true;
    await invoice.save();

    const quotation_id = invoice.quotation_id;
    const quotation = await QuotationModel.findOne({
      _id: quotation_id,
      isDeleted: false,
    });
    if (!quotation) {
      res.status(400);
      throw new Error("Quotation not found for this invoice");
    }
    if (quotation) {
      quotation.isInvoiced = false;
      quotation.isOpen = true;
      await quotation.save();
    }
  }

  res.status(200).json({
    success: true,
    message: "Invoice deleted successfully",
  });
});
