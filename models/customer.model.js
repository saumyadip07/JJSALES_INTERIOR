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
    address: {
      street: {
        type: String,
       
      },
      block_no: {
        type: String,
        
      },
      flat_no: {
        type: String,
       
      },
      map_location: {
        type: String,
        
      },
      site_address: {
        type: String,
      
      },
      city: {
        type: String,
      
      },
      state: {
        type: String,
        
      },
      pinCode: {
        type: Number,
      
      },
    },
    age: {
      type: Number,
     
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
          
        },
        family_member_phone: {
          type: String,
         
        },
        family_member_category: {
          type: String,
         
        },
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

const CustomerModel = mongoose.model("Customer", customerSchema);
export default CustomerModel;
