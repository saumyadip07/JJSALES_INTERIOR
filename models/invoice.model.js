//packages
import mongoose from "mongoose";

const invoiceSchema = new mongoose.Schema(
  {
    quotation_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Quotation",
      required: true,
    },
    customer_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Customer",
      required: true,
    },
    invoice_no: {
      type: String,
    },
    invoice_date: {
      type: Date,
    },
    due_date: {
      type: Date,
    },
    total_amount: {
      type: Number,
    },
    amount_paid: {
      type: Number,
    },

    payment_terms: {
      type: String,
      default: "Due on receipt",
    },
    payment_history: [
      {
        date: {
          type: Date,
        },
        subject: {
          type: String,
        },
        amount: {
          type: Number,
        },
      },
    ],

    isComplete: {
      type: Boolean,
      default: false,
    },
    isDeleted: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

// invoiceSchema.pre("save", function (next) {
//   if (!this.invoice_date) {
//     this.invoice_date = this.createdAt;
//   }
//   next();
// });


const InvoiceModel = mongoose.model("Invoice", invoiceSchema);
export default InvoiceModel;