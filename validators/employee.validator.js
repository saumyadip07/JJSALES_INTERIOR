
import Joi from "joi";
import joiObjectId from "joi-objectid";

const objectId = joiObjectId(Joi);


//register validator for employee registration
export const registerEmployeeValidator = Joi.object({
  fullName: Joi.string().required().messages({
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
  status: Joi.boolean().optional(),
  role: Joi.string()
    .custom((value, helpers) => {
      if (!objectId().validate(value).error) return value;
      return helpers.error("any.invalid");
    })
    .messages({
      "any.invalid": "Role must be a valid ObjectId",
    }),
  isDeleted: Joi.boolean().optional(),
  resetPasswordToken: Joi.string().optional(),
  resetPasswordExpire: Joi.string().optional(),
  password: Joi.string().min(6).required().messages({
    "string.min": "Password must be at least 6 characters long",
    "string.empty": "Password is required",
  }),
});

//login validator for employee login

export const loginEmployeeValidator = Joi.object({
  username: Joi.alternatives()
    .try(
      Joi.string().email().messages({
        "string.email": "Username must be a valid email address",
      }),
      Joi.string()
        .pattern(/^[0-9]{10}$/)
        .messages({
          "string.pattern.base":
            "Username must be a valid 10-digit phone number",
        })
    )
    .required()
    .messages({
      "alternatives.match":
        "Username must be either a valid email or a 10-digit phone number",
      "any.required": "Username is required",
    }),
  password: Joi.string().min(6).required().messages({
    "string.min": "Password must be at least 6 characters long",
    "string.empty": "Password is required",
  }),
});
  

export const forgotPasswordValidator = Joi.object({
  email: Joi.string().email().required().messages({
    "string.email": "Invalid email format",
    "string.empty": "Email is required",
  }),
});

export const resetPasswordValidator = Joi.object({
  newPassword: Joi.string().min(6).required().messages({
    "string.min": "New password must be at least 6 characters long",
    "string.empty": "New password is required",
  }),
});

