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
  email: Joi.string().email().empty("").allow(null).optional().messages({
    "string.email": "Invalid email format",
  }),

  phone: Joi.string()
    .pattern(/^[0-9]{10}$/)
    .required()
    .messages({
      "string.empty": "Phone number is required",
      "string.pattern.base": "Phone number must be a 10-digit number",
    }),

  password: Joi.string().min(6).empty("").allow(null).optional().messages({
    "string.min": "Password must be at least 6 characters long",
  }),
  isSameAddress: Joi.boolean().required(),
  address: Joi.array()
    .items(
      Joi.object({
        address_type: Joi.string().empty("").allow(null).optional(),
        street_address: Joi.string().empty("").allow(null).optional(),
        map_location: Joi.string().empty("").allow(null).optional(),
        city: Joi.string().empty("").allow(null).optional(),
        state: Joi.string().empty("").allow(null).optional(),
        pinCode: Joi.alternatives()
          .try(
            Joi.number().integer().messages({
              "number.base": "Pin code must be a number",
              "number.integer": "Pin code must be an integer",
            }),
            Joi.string().empty("").allow(null)
          )
          .optional(),
      }).optional()
    )
    .optional(),

  age: Joi.alternatives()
    .try(
      Joi.number().integer().min(1).messages({
        "number.base": "Age must be a number",
        "number.integer": "Age must be an integer",
        "number.min": "Age must be greater than 0",
      }),
      Joi.string().empty("").allow(null)
    )
    .optional(),

  reference_name: Joi.string().empty("").allow(null).optional(),
  reference_phone: Joi.string()
    .pattern(/^[0-9]{10}$/)
    .empty("")
    .allow(null)
    .optional()
    .messages({
      "string.pattern.base": "Phone number must be a 10-digit number",
    }),
  interior_designer_name: Joi.string().empty("").allow(null).optional(),
  interior_designer_phone: Joi.string()
    .pattern(/^[0-9]{10}$/)
    .empty("")
    .allow(null)
    .optional()
    .messages({
      "string.pattern.base": "Phone number must be a 10-digit number",
    }),
  alternate_phone: Joi.string()
    .pattern(/^[0-9]{10}$/)
    .empty("")
    .allow(null)
    .optional()
    .messages({
      "string.pattern.base": "Phone number must be a 10-digit number",
    }),

  family_members: Joi.array().items(
    Joi.object({
      family_member_name: Joi.string().empty("").allow(null).optional(),
      family_member_phone: Joi.string()
        .pattern(/^[0-9]{10}$/)
        .empty("")
        .allow(null)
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
  isDeleted: Joi.boolean().allow(null).optional(),
  resetPasswordToken: Joi.string().allow(null).optional(),
  resetPasswordExpire: Joi.string().allow(null).optional(),
});



// validation for updating customer

export const updateCustomerValidator = Joi.object({
  _id: Joi.string().empty("").allow(null).optional(),
  full_name: Joi.string().required().messages({
    "string.empty": "Full name is required",
  }),
  email: Joi.string().email().empty("").allow(null).optional().messages({
    "string.email": "Invalid email format",
  }),

  phone: Joi.string()
    .pattern(/^[0-9]{10}$/)
    .required()
    .messages({
      "string.empty": "Phone number is required",
      "string.pattern.base": "Phone number must be a 10-digit number",
    }),

  address: Joi.array()
    .items(
      Joi.object({
        address_type: Joi.string().empty("").allow(null).optional(),
        _id: Joi.string().empty("").allow(null).optional(),
        street_address: Joi.string().empty("").allow(null).optional(),
        map_location: Joi.string().empty("").allow(null).optional(),
        city: Joi.string().empty("").allow(null).optional(),
        state: Joi.string().empty("").allow(null).optional(),
        pinCode: Joi.alternatives()
          .try(
            Joi.number().integer().messages({
              "number.base": "Pin code must be a number",
              "number.integer": "Pin code must be an integer",
            }),
            Joi.string().empty("").allow(null)
          )
          .optional(),
      }).optional()
    )
    .optional(),
  isSameAddress: Joi.boolean().required(),
  age: Joi.alternatives()
    .try(
      Joi.number().integer().min(1).messages({
        "number.base": "Age must be a number",
        "number.integer": "Age must be an integer",
        "number.min": "Age must be greater than 0",
      }),
      Joi.string().empty("").allow(null)
    )
    .optional(),

  reference_name: Joi.string().empty("").allow(null).optional(),
  reference_phone: Joi.string()
    .pattern(/^[0-9]{10}$/)
    .empty("")
    .allow(null)
    .optional()
    .messages({
      "string.pattern.base": "Phone number must be a 10-digit number",
    }),
  interior_designer_name: Joi.string().empty("").allow(null).optional(),
  interior_designer_phone: Joi.string()
    .pattern(/^[0-9]{10}$/)
    .empty("")
    .allow(null)
    .optional()
    .messages({
      "string.pattern.base": "Phone number must be a 10-digit number",
    }),
  alternate_phone: Joi.string()
    .pattern(/^[0-9]{10}$/)
    .empty("")
    .allow(null)
    .optional()
    .messages({
      "string.pattern.base": "Phone number must be a 10-digit number",
    }),

  family_members: Joi.array().items(
    Joi.object({
      family_member_name: Joi.string().empty("").allow(null).optional(),
      family_member_phone: Joi.string()
        .pattern(/^[0-9]{10}$/)
        .empty("")
        .allow(null)
        .optional()
        .messages({
          "string.pattern.base": "Phone number must be a 10-digit number",
        }),
      _id: Joi.string().empty("").allow(null).optional(),
    }).optional()
  ),

  isDeleted: Joi.boolean().allow(null).optional(),
  resetPasswordToken: Joi.string().allow(null).optional(),
  resetPasswordExpire: Joi.string().allow(null).optional(),
});