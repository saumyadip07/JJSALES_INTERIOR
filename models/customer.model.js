import mongoose from "mongoose";
import crypto from "crypto";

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
      default: null,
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
        family_member_name: {
          type: String,
          required: true,
        },
        family_member_phone: {
          type: String,
          required: true,
        },
        family_member_category: {
          type: String,
        },
      },
    ],
    created_by: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "EmployeeModel",
    },
    role:{
      type: mongoose.Schema.Types.ObjectId,
      ref: "RoleModel",
      default: null,
    },
    isDeleted: {
      type: Boolean,
      default: false,
    },

    resetPasswordToken: {
      type: String,
    },
    resetPasswordExpire: {
      type: String,
    },
  },

  {
    timestamps: true,
    versionKey: false,
  }
);
customerSchema.methods.getResetPasswordToken = function () {
  const resetToken = crypto.randomBytes(20).toString("hex");

  this.resetPasswordToken = crypto
    .createHash("sha256")
    .update(resetToken)
    .digest("hex");

  this.resetPasswordExpire = Date.now() + 15 * 60 * 1000;
  return resetToken;
};

const CustomerModel = mongoose.model("CustomerModel", customerSchema);
export default CustomerModel;
