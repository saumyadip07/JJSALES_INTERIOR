//packages
import express from "express";

//controllers
import { getAllProducts, saveProduct } from "../controllers/product.controller.js";

//middlewares
import { isAuthenticated, isEmployee } from "../middlewares/auth.middleware.js";


//routes
const router = express.Router();

//-----------------------------------------------------------------------------------


//POST
//save the product
router.post("/save",isAuthenticated, isEmployee, saveProduct);


//GET
//get all products
router.get("/get-all",isAuthenticated, isEmployee, getAllProducts);

export default router;
