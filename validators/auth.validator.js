import Joi from "joi";
import joiObjectId from "joi-objectid";

const objectId = joiObjectId(Joi);

export const loginValidator = Joi.object({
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