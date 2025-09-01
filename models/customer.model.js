import mongoose from "mongoose";
import crypto from "crypto";

const customerSchema = new mongoose.Schema(
  {
    full_name: {
      type: String,

      trim: true,
    },
    email: {
      type: String,

      // unique: true,
      trim: true,
      lowercase: true,
    },
    phone: {
      type: String,

      // unique: true,
      trim: true,
    },
    password: {
      type: String,
      default: null,
    },
    address: [
      {
        address_type: {
          type: String,
        },
        street_address: {
          type: String,
          default: null,
        },
        map_location: {
          type: String,
          default: null,
        },
        city: {
          type: String,
          default: null,
        },
        state: {
          type: String,
          default: null,
        },
        pinCode: {
          type: Number,
          default: null,
        },
      },
    ],
    isSameAddress: {
      type: Boolean,
      default: false,
    },
    age: {
      type: Number,
      default: null,
    },
    reference_name: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Customer",
    },
    // reference_phone: {
    //   type: String,
    //   default: null,
    // },
    interior_designer_name: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Customer",
    },
    // interior_designer_phone: {
    //   type: String,
    //   default: null,
    // },
    alternate_phone: {
      type: String,
      default: null,
    },
    family_members: [
      {
        family_member_name: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "Customer",
        },
        // family_member_phone: {
        //   type: String,
        // },
      },
    ],
    created_by: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Employee",
    },

    isDeleted: {
      type: Boolean,
      default: false,
    },
    type: [
      {
        type: String,
        default: "Customer",
      },
    ],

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

// ✅ Ensure default ["Customer"] if empty
customerSchema.pre("save", function (next) {
  if (!this.type || this.type.length === 0) {
    this.type = ["Customer"];
  }
  next();
})
customerSchema.methods.getResetPasswordToken = function () {
  const resetToken = crypto.randomBytes(20).toString("hex");

  this.resetPasswordToken = crypto
    .createHash("sha256")
    .update(resetToken)
    .digest("hex");

  this.resetPasswordExpire = Date.now() + 15 * 60 * 1000;
  return resetToken;
};

const CustomerModel = mongoose.model("Customer", customerSchema);
export default CustomerModel;
