import express from 'express';
import { addCustomer } from '../controllers/customer.controller.js';
import { validateRequest } from '../middlewares/validator.js';
import { addCustomerValidator } from '../validators/customer.validator.js';
import { isAuthenticated, isEmployee } from '../middlewares/auth.middleware.js';
const router = express.Router();

router.post("/add",isAuthenticated,isEmployee, validateRequest(addCustomerValidator), addCustomer)



export default router;