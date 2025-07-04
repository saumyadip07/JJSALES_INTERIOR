import express from "express";
import { createOrUpdateQuotation } from "../controllers/quotation.controller.js";
// import upload from "../config/multer.js";

const router = express.Router();

router.post(
  "/create",
  // upload.fields([
  //   { name: "pharma.photo", maxCount: 50 },
  //   { name: "fabrics.photo", maxCount: 50 },
  //   { name: "catalogs.photo", maxCount: 50 },
  //   { name: "sofa.photo", maxCount: 50 },
  //   { name: "design.photo", maxCount: 50 },
  //   { name: "products.photo", maxCount: 50 },
  // ]),
  // upload.none(),
  createOrUpdateQuotation
);

export default router;
