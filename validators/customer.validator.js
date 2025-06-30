import Joi from "joi";
import joiObjectId from "joi-objectid";

const objectId = joiObjectId(Joi);

// validation for customer adding
/**
 *  
 */
export const addCustomerValidator = Joi.object({
  full_name: Joi.string().required().messages({
    "string.empty": "Full name is required",
  }),
  email: Joi.string().email().required().messages({
    "string.email": "Invalid email format",
    "string.empty": "Email is required",
  }),

  phone: Joi.string()
    .pattern(/^[0-9]{10}$/)
    .required()
    .messages({
      "string.empty": "Phone number is required",
      "string.pattern.base": "Phone number must be a 10-digit number",
    }),

  password: Joi.string().min(6).optional().messages({
    "string.min": "Password must be at least 6 characters long",
  }),

  street: Joi.string().optional().messages({
    "string.empty": "Street address is required",
  }),
  block_no: Joi.string().optional().messages({
    "string.empty": "Block number is required",
  }),
  flat_no: Joi.string().optional().messages({
    "string.empty": "Flat number is required",
  }),
  map_location: Joi.string().optional(),
  site_address: Joi.string().optional().messages({
    "string.empty": "Site address is required",
  }),
  city: Joi.string().optional().messages({
    "string.empty": "City is required",
  }),
  state: Joi.string().optional().messages({
    "string.empty": "State is required",
  }),
  pinCode: Joi.number().integer().optional().messages({
    "number.base": "Pin code must be a number",
    "number.integer": "Pin code must be an integer",
    "any.required": "Pin code is required",
  }),

  age: Joi.number().integer().optional().messages({
    "number.base": "Age must be a number",
    "number.integer": "Age must be an integer",
    "number.min": "Age must be a positive number",
    "any.required": "Age is required",
  }),

  reference: Joi.string().optional(),
  interior_desiger_name: Joi.string().optional(),
  alternate_phone: Joi.number().integer().optional().messages({
    "number.base": "Alternative phone must be a number",
    "number.integer": "Alternative phone must be an integer",
    "any.required": "Alternative phone is required",
  }),

  family_members: Joi.array().items(
    Joi.object({
      family_member_name: Joi.string().required().messages({
        "string.empty": "Family member name is required",
      }),
      family_member_phone: Joi.string()
        .pattern(/^[0-9]{10}$/)
        .required()
        .messages({
          "string.empty": "Family member phone is required",
        }),
      family_member_category: Joi.string().required().messages({
        "string.empty": "Family member category is required",
      }),
    }).optional()
  ),

  // created_by: objectId().required().messages({
  //   "any.required": "Created by is required",
  //   "string.pattern.base": "Invalid ObjectId format for created_by",
  // }),

  // role: objectId().required().messages({
  //   "string.pattern.base": "Invalid ObjectId format for role",
  // }),
  isDeleted: Joi.boolean().optional(),
  resetPasswordToken: Joi.string().optional(),
  resetPasswordExpire: Joi.string().optional(),
});
