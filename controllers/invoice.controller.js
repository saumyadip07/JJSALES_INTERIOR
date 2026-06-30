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
//helper
import { generateInvoiceNo } from "../helper/randomNumberGenerator.js";
//utils
import { quotationAndInvoiceFormatData } from "../utils/formattedOverview.js";


/**
 * @desc    Create a new invoice
 * @route   POST /api/invoice/create/:quotation_id
 * @access  Private
 */
export const createInvoice = asyncHandler(async (req, res) => {
  const { quotation_id } = req.params;
  const { amount_paid, total_amount, invoice_date, due_date, payment_date } = req.body;

  if (!quotation_id) {
    res.status(400);
    throw new Error("quotation_id is required");
  }

  // if (!amount_paid) {
  //   res.status(400);
  //   throw new Error("Amount paid is required");
  // }

  if (!invoice_date || !due_date) {
    res.status(400);
    throw new Error("invoice date and due date is required");
  }

  if (!payment_date) {
    res.status(400);
    throw new Error("payment date is required");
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

  if (amount_paid > total) {
    res.status(400);
    throw new Error("Amount paid exceeds total amount");
  }
  // console.log("Calculated total:", total);
  // if (total !== total_amount) {
  //   res.status(400);
  //   throw new Error("Total amount does not match the quotation's final total amount");
  // }
  quotation.final_total_amount = total;
  quotation.isOpen = false;
  quotation.isInvoiced = true;
  await quotation.save();

  let invoice_no = await generateInvoiceNo();

  let payment_history = [
    { date: payment_date, subject: "Amount Paid", amount: amount_paid },
  ];

  const invoice = new InvoiceModel({
    quotation_id,
    customer_id: customer_id,
    invoice_no: invoice_no,
    invoice_date: invoice_date,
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

export const getSingleInvoice = asyncHandler(async (req, res) => {
  const { id } = req.params;

  if (!id) {
    res.status(400);
    throw new Error("id is required");
  }

  const invoice = await InvoiceModel.findOne({
    _id: id,
    isDeleted: false,
  });

  if (!invoice) {
    res.status(400);
    throw new Error("Invoice not found");
  }

  let invoiceData = await InvoiceModel.aggregate([
    {
      $match: {
        _id: new mongoose.Types.ObjectId(id),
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
      $lookup: {
        from: "quotations",
        localField: "quotation_id",
        foreignField: "_id",
        as: "quotation",
      },
    },
    {
      $unwind: {
        path: "$quotation",
        preserveNullAndEmptyArrays: true,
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
        payment_history: 1,
        payment_terms: 1,
        customer: {
          _id: "$customer._id",
          full_name: "$customer.full_name",
          email: "$customer.email",
          phone: "$customer.phone",
        },
        address: { $ifNull: ["$quotation.delivery_address", "N/A"] },
      },
    },
  ]);
  if (!invoiceData || invoiceData.length === 0) {
    res.status(400);
    throw new Error("Invoice not found");
  }

  invoiceData = invoiceData[0];

  let totalAmount = invoiceData.total_amount;
  let invoiceDate = invoiceData.invoice_date;
  let amountDue = invoiceData.amount_due;
  let dueDate = invoiceData.due_date;

  // build payment_history with extra objects at the end
  let payment_history = [
    {
      ...{
        subject: "Total",
        date: invoiceDate,
        amount: totalAmount,
      },
    },
    ...invoiceData.payment_history,
    {
      ...{
        subject: "Balance Due",
        date: dueDate,
        amount: amountDue,
      },
    },
  ];

  const data = {
    ...invoiceData,
    payment_history,
  };

  // let runningPaid = 0;
  // const payment_history = invoiceData.payment_history.map((payment) => {
  //   runningPaid += payment.amount;
  //   return {
  //     ...payment,

  //     amount_paid: runningPaid, // cumulative till this payment
  //     amount_due: invoiceData.total_amount - runningPaid, // remaining balance
  //   };
  // });

  // const data = {
  //   ...invoiceData,
  //   payment_history,
  // };

  res.status(200).json({
    success: true,
    message: "Invoice fetched successfully",
    // data: invoiceData[0],
    data: data,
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
    initialMatch.createdAt = {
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

    { $sort: { createdAt: -1 } },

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
  const { invoice_id } = req.params;
  const { amount_paid, payment_terms, due_date, payment_date } = req.body;

  const invoice = await InvoiceModel.findOne({
    _id: invoice_id,
    isDeleted: false,
  });
  if (!invoice) {
    res.status(400);
    throw new Error("Invoice not found");
  }

  // if (invoice.isComplete) {
  //   res.status(400);
  //   throw new Error("Invoice is already completed and cannot be updated");
  // }

  if (invoice.total_amount === invoice.amount_paid) {
    res.status(400);
    throw new Error("Invoice is already fully paid and cannot be updated");
  }
  if (amount_paid >= 0) {
    if (invoice.total_amount < invoice.amount_paid + amount_paid) {
      res.status(400);
      throw new Error("Amount paid exceeds total amount");
    }

    invoice.amount_paid = invoice.amount_paid + amount_paid;
    if (invoice.amount_paid === invoice.total_amount) {
      invoice.isComplete = true;
    }
    invoice.payment_history.push({
      date: payment_date,
      subject: "Amount Paid",
      amount: amount_paid,
    });
  }
  invoice.payment_terms = payment_terms || invoice.payment_terms;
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

/**
 * @desc   get invoice overview
 * @route   GET /api/invoice/:invoice_id/overview
 * @access  Private
 */

// export const getInvoiceOverview = asyncHandler(async (req, res) => {
//   const { invoice_id } = req.params;

//   const invoice = await InvoiceModel.findById(invoice_id);
//   if (!invoice || invoice.isDeleted) {
//     res.status(404);
//     throw new Error("Invoice not found");
//   }

//   const data = await InvoiceModel.aggregate([
//     // 1. Match the specific invoice document
//     {
//       $match: {
//         _id: new mongoose.Types.ObjectId(invoice_id), // Use the provided invoice_id,
//         isDeleted: false,
//       },
//     },

//     // 2. Gather all related documents first
//     {
//       // Join the corresponding quotation
//       $lookup: {
//         from: "quotations",
//         localField: "quotation_id",
//         foreignField: "_id",
//         as: "quotation",
//       },
//     },
//     {
//       // Join the customer using the ID on the invoice
//       $lookup: {
//         from: "customers",
//         localField: "customer_id",
//         foreignField: "_id",
//         as: "customer",
//       },
//     },

//     // 3. Deconstruct the arrays from the lookups
//     {
//       $unwind: { path: "$quotation", preserveNullAndEmptyArrays: true },
//     },
//     {
//       $unwind: { path: "$customer", preserveNullAndEmptyArrays: true },
//     },
//     {
//       $lookup: {
//         from: "customers",
//         localField: "quotation.reference_name",
//         foreignField: "_id",
//         as: "reference",
//       },
//     },
//     {
//       $lookup: {
//         from: "customers",
//         localField: "quotation.contact_person_name",
//         foreignField: "_id",
//         as: "contact_person",
//       }
//     },
//     {
//       $unwind: { path: "$reference", preserveNullAndEmptyArrays: true },
//     },
//     {
//       $unwind: { path: "$contact_person", preserveNullAndEmptyArrays: true },
//     },

//     // 4. Use $facet to process the overview and details in parallel
//     {
//       $facet: {
//         // Pipeline 1: Generate the category overview from the quotation's data
//         overview: [
//           // This pipeline remains the same as it correctly operates on the nested quotation
//           {
//             $unwind: {
//               path: "$quotation.rooms",
//               preserveNullAndEmptyArrays: true,
//             },
//           },
//           {
//             $unwind: {
//               path: "$quotation.rooms.category_data",
//               preserveNullAndEmptyArrays: true,
//             },
//           },
//           {
//             $group: {
//               _id: "$quotation.rooms.category_data.category_type",
//               rooms_present_in: { $addToSet: "$quotation.rooms._id" },
//               total_quantity: { $sum: 1 },
//               total_installation_charge: {
//                 $sum: {
//                   $ifNull: [
//                     "$quotation.rooms.category_data.installation_charges",
//                     0,
//                   ],
//                 },
//               },
//               total_delivery_charge: {
//                 $sum: {
//                   $ifNull: [
//                     "$quotation.rooms.category_data.delivery_charges",
//                     0,
//                   ],
//                 },
//               },
//               total_amount: {
//                 $sum: {
//                   $ifNull: ["$quotation.rooms.category_data.total_amount", 0],
//                 },
//               },
//               // Add other fields to sum up if needed
//             },
//           },
//           {
//             $project: {
//               _id: 0,
//               category: "$_id",
//               total_rooms: { $size: { $ifNull: ["$rooms_present_in", []] } },
//               total_quantity: 1,
//               total_installation_charge: 1,
//               total_delivery_charge: 1,
//               total_amount: 1,
//             },
//           },
//         ],

//         // Pipeline 2: Format the final details from the already-joined documents
//         details: [
//           {
//             // This pipeline is now just a single $project stage to format the output
//             $project: {
//               _id: 0,
//               // Invoice Details (from the root document)
//               invoice_no: "$invoice_no",
//               invoice_date: "$invoice_date",
//               due_date: "$due_date",
//               total_amount: "$total_amount",
//               // amount_paid: "$amount_paid",
//               // payment_history: "$payment_history",
//               // payment_terms: "$payment_terms",
//               // Quotation Details (from the joined 'quotation' object)
//               quotationId: "$quotation.quotationId",
//               delivery_address: "$quotation.delivery_address",
//               // Customer Details (from the joined 'customer' object)
//               reference: {
//                 name: "$reference.full_name",

//                 phone: "$reference.phone",
//               },
//               contact_person: {
//                 name: "$contact_person.full_name",

//                 phone: "$contact_person.phone",
//               },
//               customer: {
//                 name: "$customer.full_name",
//                 email: "$customer.email",
//                 phone: "$customer.phone",
//               },
//             },
//           },
//         ],
//       },
//     },

//     // 5. Combine the final results
//     {
//       $project: {
//         overview: "$overview",
//         details: { $first: "$details" }, // Extract the single details object
//       },
//     },
//   ]);

//   if (!data || data.length === 0) {
//     res.status(404);
//     throw new Error("No data found for this invoice.");
//   }

//   res.status(200).json({
//     success: true,
//     message: "Invoice overview fetched successfully",
//     data: data[0],
//   });
// });

export const getInvoiceOverview = asyncHandler(async (req, res) => {
  const { invoice_id } = req.params;

  const invoice = await InvoiceModel.findOne({
    _id: invoice_id,
    isDeleted: false,
  }).lean();

  if (!invoice) {
    res.status(400);
    throw new Error("Invoice not found");
  }

  const quotation = await QuotationModel.findOne({
    _id: invoice.quotation_id,
    isDeleted: false,
  }).lean();

  if (!quotation) {
    res.status(400);
    throw new Error("Linked Quotation not found");
  }

  const groupedData = {};

  quotation.rooms?.forEach((room) => {
    const roomName = room.room_name;

    room.category_data?.forEach((cat) => {
      const category = cat.category_type;

      if (!groupedData[category]) {
        groupedData[category] = [];
      }

      let roomGroup = groupedData[category].find(
        (r) => r.room_name === roomName
      );

      if (!roomGroup) {
       roomGroup = {
         room_name: roomName,
         items: [],
         total_rate: 0,
         sub_total: 0,
         total_channel_cost: 0,
         discount_amount: 0,
         delivery_charges: 0,
         installation_charges: 0,
         labour_cost: 0,
         total_amount: 0,
         tax_amount: 0,
         other_charges: 0,
       };
        groupedData[category].push(roomGroup);
      }

      //excluding fields
      const {
        _id,
        createdAt,
        updatedAt,
        category_type,
        unit,
        brand,
        type,
        width,
        height,
        notes,
        category_id,
        ...restCat
      } = cat;

      const labour_cost = cat.labour_cost ?? cat.labour_charges ?? 0;

      roomGroup.items.push({
        ...restCat,
        labour_cost,
      });

      // update room totals
      roomGroup.total_rate += restCat.total_rate ?? 0;
      roomGroup.sub_total += restCat.sub_total ?? 0;
      roomGroup.total_channel_cost += restCat.total_channel_cost ?? 0;
      roomGroup.discount_amount += restCat.discount_amount ?? 0;
      roomGroup.delivery_charges += restCat.delivery_charges ?? 0;
      roomGroup.installation_charges += restCat.installation_charges ?? 0;
      roomGroup.labour_cost += labour_cost;
      roomGroup.total_amount += restCat.total_amount ?? 0;
      roomGroup.tax_amount += restCat.tax_amount ?? 0;
      roomGroup.other_charges += restCat.other_charges ?? 0;
    });
  });

  // Convert groupedData object → array
  const formattedData = Object.keys(groupedData).map((category) => {
    const rooms = groupedData[category];

    // calculate category totals
    const categoryTotals = rooms.reduce(
      (acc, room) => {
        acc.total_rate += room.total_rate;
        acc.sub_total += room.sub_total;
        acc.total_channel_cost += room.total_channel_cost;
        acc.discount_amount += room.discount_amount;
        acc.delivery_charges += room.delivery_charges;
        acc.installation_charges += room.installation_charges;
        acc.labour_cost += room.labour_cost;
        acc.total_amount += room.total_amount;
        acc.tax_amount += room.tax_amount;
        acc.other_charges += room.other_charges;
        acc.category_count += room.items.length;
        return acc;
      },
      {
        total_rate: 0,
        sub_total: 0,
        total_channel_cost: 0,
        discount_amount: 0,
        delivery_charges: 0,
        installation_charges: 0,
        labour_cost: 0,
        total_amount: 0,
        tax_amount: 0,
        other_charges: 0,
        category_count: 0,
      }
    );

    return {
      category,
 
      ...categoryTotals,
      rooms,
    };
  });

    // 🔹 Apply your formatter here
 const overview = quotationAndInvoiceFormatData(formattedData);

  const details = await QuotationModel.aggregate([
    {
      $match: {
        _id: new mongoose.Types.ObjectId(quotation._id),
        isDeleted: false,
      },
    },
    {
      $lookup: {
        from: "customers",
        localField: "customer_id",
        foreignField: "_id",
        as: "customer_doc",
      },
    },
    {
      $unwind: {
        path: "$customer_doc",
        preserveNullAndEmptyArrays: true,
      },
    },
    {
      $lookup: {
        from: "invoices",
        localField: "_id",
        foreignField: "quotation_id",
        as: "invoice",
      },
    },
    {
      $unwind: {
        path: "$invoice",
        preserveNullAndEmptyArrays: true,
      },
    },

    {
      $project: {
        _id: 0,
        quotationId: "$quotationId",
        delivery_address: 1,
        // isOpen: 1,
        // isInvoiced: 1,
        invoice_no: "$invoice.invoice_no",
        invoice_date: "$invoice.invoice_date",
        due_date: "$invoice.due_date",
        total_amount: "$invoice.total_amount",
        customer: {
          name: "$customer_doc.full_name",
          email: "$customer_doc.email",
          phone: "$customer_doc.phone",
        },
        reference: {
          name: "$reference_name",
          phone: "$reference_phone",
        },
        contact_person: {
          name: "$contact_person_name",
          phone: "$contact_phone",
        },
      },
    },
  ]);

 

  res.status(200).json({
    success: true,
    message: "Invoice overview fetched successfully",
    data: {
      overview,
      details: details[0],
    },
  });
});

/**
 * @desc   get sidebar invoice
 * @route  GET /api/v1/invoice/sidebar/:quotation_id
 * @access Private
 */

export const getSidebarInvoice = asyncHandler(async (req, res) => {
  const { quotation_id } = req.params;

  const quotation = await QuotationModel.findOne({
    _id: quotation_id,
    isDeleted: false,
  }).lean();

  if (!quotation) {
    res.status(400);
    throw new Error("Quotation not found");
  }

  const categorySummary = {};

  quotation.rooms?.forEach((room) => {
    room.category_data?.forEach((cat) => {
      const categoryType = cat.category_type;

      if (!categorySummary[categoryType]) {
        categorySummary[categoryType] = {
          category: categoryType,
          rooms_present_in: new Set(),
          quantity: 0,
          sub_total: 0,
          discount_amount: 0,
          delivery_charge: 0,
          installation_charge: 0,
          labour_cost: 0,
          tax_amount: 0,
          amount: 0,
        };
      }

      const summary = categorySummary[categoryType];
      summary.rooms_present_in.add(String(room._id));
      summary.quantity += 1;
      summary.sub_total += cat.sub_total || 0;
      summary.discount_amount += cat.discount_amount || 0;
      summary.delivery_charge += cat.delivery_charges || 0;
      summary.installation_charge += cat.installation_charges || 0;
      summary.labour_cost += cat.labour_cost || cat.labour_charges || 0;
      summary.tax_amount += cat.tax_amount || 0;
      summary.amount += cat.total_amount || 0;
    });
  });

  // per-category product summary
  const productSummary = Object.values(categorySummary).map((cat) => ({
    category: cat.category,
    rooms: cat.rooms_present_in.size,
    quantity: cat.quantity,
    sub_total: cat.sub_total,
    discount_amount: cat.discount_amount,
    delivery_charge: cat.delivery_charge,
    installation_charge: cat.installation_charge,
    labour_cost: cat.labour_cost,
    tax_amount: cat.tax_amount,
    amount: cat.amount,
  }));

  // grand totals
  const totalSummary = productSummary.reduce(
    (acc, cat) => {
      acc.total_rooms += cat.rooms;
      acc.total_quantity += cat.quantity;
      acc.total_sub_total += cat.sub_total;
      acc.total_discount_amount += cat.discount_amount;
      acc.total_delivery_charge += cat.delivery_charge;
      acc.total_installation_charge += cat.installation_charge;
      acc.total_labour_cost += cat.labour_cost;
      acc.total_tax_amount += cat.tax_amount;
      acc.total_amount += cat.amount;
      return acc;
    },
    {
      total_rooms: 0,
      total_quantity: 0,
      total_sub_total: 0,
      total_discount_amount: 0,
      total_delivery_charge: 0,
      total_installation_charge: 0,
      total_labour_cost: 0,
      total_tax_amount: 0,
      total_amount: 0,
    }
  );

  // count unique rooms directly from quotation
  const uniqueRooms = new Set(quotation.rooms?.map((r) => String(r._id)));
  totalSummary.total_rooms = uniqueRooms.size;

  res.status(200).json({
    success: true,
    data: {
      productSummary,
      totalSummary,
    },
  });
});
