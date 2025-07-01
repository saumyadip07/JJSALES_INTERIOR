import express from "express";
import { createQuotation } from "../controllers/quotation.controller.js";


const router = express.Router();



router.post("/create", createQuotation);


export default router;


