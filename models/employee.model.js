//packages
import mongoose from "mongoose";
import crypto from "crypto";

const employeeSchema = new mongoose.Schema(
  {
    full_name: {
      type: String,
      trim: true,
    },
    email: {
      type: String,

      trim: true,
      lowercase: true,
    },
    phone: {
      type: String,

      trim: true,
    },
    password: {
      type: String,
    },
    status: {
      type: Boolean,
    },
    isDeleted: {
      type: Boolean,
      default: false,
    },
    role: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Role",
      default: null,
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

employeeSchema.methods.getResetPasswordToken = function () {
  const resetToken = crypto.randomBytes(20).toString("hex");

  this.resetPasswordToken = crypto
    .createHash("sha256")
    .update(resetToken)
    .digest("hex");

  this.resetPasswordExpire = Date.now() + 15 * 60 * 1000;
  return resetToken;
};

const EmployeeModel = mongoose.model("Employee", employeeSchema);
export default EmployeeModel;
