//Packages
import Joi from "joi";


// validation for brand creation 
export const createBrandValidator = Joi.object({
  name: Joi.string().required().messages({
    "string.empty": "Brand name is required",
  }),

  
  isDeleted: Joi.boolean().optional(),
});

//validation for brand update
export const updateBrandValidator = Joi.object({
  name: Joi.string().required().messages({
    "string.empty": "Brand name is required",
  }),
  isDeleted: Joi.boolean().optional(),
});