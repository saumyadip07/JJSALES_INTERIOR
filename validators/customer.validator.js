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
  email: Joi.string().email().empty("").optional().messages({
    "string.email": "Invalid email format",
  }),

  phone: Joi.string()
    .pattern(/^[0-9]{10}$/)
    .required()
    .messages({
      "string.empty": "Phone number is required",
      "string.pattern.base": "Phone number must be a 10-digit number",
    }),

  password: Joi.string().min(6).empty("").optional().messages({
    "string.min": "Password must be at least 6 characters long",
  }),

  street: Joi.string().empty("").optional(),
  block_no: Joi.string().empty("").optional(),
  flat_no: Joi.string().empty("").optional(),
  map_location: Joi.string().empty("").optional(),
  site_address: Joi.string().empty("").optional(),
  city: Joi.string().empty("").optional(),
  state: Joi.string().empty("").optional(),
  pinCode: Joi.alternatives()
    .try(
      Joi.number().integer().messages({
        "number.base": "Pin code must be a number",
        "number.integer": "Pin code must be an integer",
      }),
      Joi.string().empty("")
    )
    .optional(),

  age: Joi.alternatives()
    .try(
      Joi.number().integer().min(1).messages({
        "number.base": "Age must be a number",
        "number.integer": "Age must be an integer",
        "number.min": "Age must be greater than 0",
      }),
      Joi.string().empty("")
    )
    .optional(),

  reference: Joi.string().empty("").optional(),
  interior_desiger_name: Joi.string().empty("").optional(),
  alternate_phone: Joi.string()
    .pattern(/^[0-9]{10}$/)
    .empty("")
    .optional()
    .messages({
      "string.pattern.base": "Phone number must be a 10-digit number",
    }),

  family_members: Joi.array().items(
    Joi.object({
      family_member_name: Joi.string().empty("").optional(),
      family_member_phone: Joi.string()
        .pattern(/^[0-9]{10}$/)
        .empty("")
        .optional()
        .messages({
          "string.pattern.base": "Phone number must be a 10-digit number",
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



// validation for updating customer

export const updateCustomerValidator = Joi.object({
  full_name: Joi.string().required().messages({
    "string.empty": "Full name is required",
  }),
  email: Joi.string().email().empty("").optional().messages({
    "string.email": "Invalid email format",
  }),

  phone: Joi.string()
    .pattern(/^[0-9]{10}$/)
    .required()
    .messages({
      "string.empty": "Phone number is required",
      "string.pattern.base": "Phone number must be a 10-digit number",
    }),



  street: Joi.string().empty("").optional(),
  block_no: Joi.string().empty("").optional(),
  flat_no: Joi.string().empty("").optional(),
  map_location: Joi.string().empty("").optional(),
  site_address: Joi.string().empty("").optional(),
  city: Joi.string().empty("").optional(),
  state: Joi.string().empty("").optional(),
  pinCode: Joi.alternatives()
    .try(
      Joi.number().integer().messages({
        "number.base": "Pin code must be a number",
        "number.integer": "Pin code must be an integer",
      }),
      Joi.string().empty("")
    )
    .optional(),

  age: Joi.alternatives()
    .try(
      Joi.number().integer().min(1).messages({
        "number.base": "Age must be a number",
        "number.integer": "Age must be an integer",
        "number.min": "Age must be greater than 0",
      }),
      Joi.string().empty("")
    )
    .optional(),

  reference: Joi.string().empty("").optional(),
  interior_desiger_name: Joi.string().empty("").optional(),
  alternate_phone: Joi.string()
    .pattern(/^[0-9]{10}$/)
    .empty("")
    .optional()
    .messages({
      "string.pattern.base": "Phone number must be a 10-digit number",
    }),

  family_members: Joi.array().items(
    Joi.object({
      family_member_name: Joi.string().empty("").optional(),
      family_member_phone: Joi.string()
        .pattern(/^[0-9]{10}$/)
        .empty("")
        .optional()
        .messages({
          "string.pattern.base": "Phone number must be a 10-digit number",
        }),
    }).optional()
  ),


  isDeleted: Joi.boolean().optional(),
  resetPasswordToken: Joi.string().optional(),
  resetPasswordExpire: Joi.string().optional(),
});