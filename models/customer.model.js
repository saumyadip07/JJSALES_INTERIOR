import mongoose from "mongoose";

const customerSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
    },
    phone: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    password: {
      type: String,
      required: true,
    },
    address: {
      street: {
        type: String,
        required: true,
      },
      block_no: {
        type: String,
        required: true,
      },
      flat_no: {
        type: String,
        required: true,
      },
      map_location: {
        type: String,
        required: true,
      },
      site_address: {
        type: String,
        required: true,
      },
      city: {
        type: String,
        required: true,
      },
      state: {
        type: String,
        required: true,
      },
      pinCode: {
        type: Number,
        required: true,
      },
    },
    age: {
      type: Number,
      required: true,
    },
    reference: {
      type: String,
    },
    interior_desiger_name: {
      type: String,
    },
    alternate_phone: {
      type: Number,
    },
    family_members: [
      {
        name: {
          type: String,
          required: true,
        },
        phone: {
          type: String,
          required: true,
        },
        category: {
          type: String,
        },
      },
    ],
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

const CustomerModel = mongoose.model("CustomerModel", customerSchema);
export default CustomerModel;
