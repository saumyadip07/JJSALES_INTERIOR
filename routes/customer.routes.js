//Packages
import express from 'express';

//Controllers
import { addCustomer } from '../controllers/customer.controller.js';

//Middlewares
import { validateRequest } from '../middlewares/validator.js';
import { isAuthenticated, isEmployee } from "../middlewares/auth.middleware.js";

//Validators
import { addCustomerValidator } from '../validators/customer.validator.js';

//Routes
const router = express.Router();


//---------------------------------------------------------------------

//POST
// add customer
router.post("/add",isAuthenticated,isEmployee, validateRequest(addCustomerValidator), addCustomer)



export default router;