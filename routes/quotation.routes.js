import express from "express";
import { createOrUpdateQuotation } from "../controllers/quotation.controller.js";
import upload from "../config/multer.js";

const router = express.Router();

router.post(
  "/create",

  upload.fields([
    { name: "pharma_photo", maxCount: 1 }, // For Mattress

    // General array photo fields for any schema:
    { name: "fabrics_0_photo", maxCount: 1 }, // For Mattress.fabrics[0].photo
    { name: "fabrics_1_photo", maxCount: 1 }, // For Mattress.fabrics[1].photo
    { name: "fabrics_2_photo", maxCount: 1 }, // Add more as needed for max items in array
  ]),


  (req, res, next) => {
    console.log("Incoming Files:", req.files);
    console.log("Incoming Body:", req.body);
    next();
  },

  createOrUpdateQuotation
);

export default router;
