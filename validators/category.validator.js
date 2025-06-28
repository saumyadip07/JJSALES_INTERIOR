import Joi from "joi";



// validation for category creation 
export const createCategoryValidator = Joi.object({
  name: Joi.string().required().messages({
    "string.empty": "Category name is required",
  }),
  position: Joi.number().required().messages({
    "number.base": "Category position must be a number",
  }),
  isDeleted: Joi.boolean().optional(),
});
