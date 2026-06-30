//Packages
import Joi from "joi";
import joiObjectId from "joi-objectid";

const objectId = joiObjectId(Joi);

// validation for type creation
export const createTypeValidator = Joi.object({
  name: Joi.string().required().messages({
    "string.empty": "Type name is required",
  }),
  brand: Joi.string()
    .custom((value, helpers) => {
      if (!objectId().validate(value).error) return value;
      return helpers.error("any.invalid");
    }).optional()
    .messages({
      "any.invalid": "Invalid brand id",
    }),
});