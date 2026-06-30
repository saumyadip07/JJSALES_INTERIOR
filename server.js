
import express from "express";
import dotenv from "dotenv";
import cors from "cors";
import connectDB from "./connection/databaseConnection.js";
import errorHandler from "./middlewares/errorHandler.js";
import path from "path";
import { fileURLToPath } from "url";
import cookieParser from "cookie-parser";

dotenv.config();

const app = express();

connectDB();

//middleware
app.use(
  cors({
    origin: [
      "http://localhost:5173",
      "http://localhost:5174",
      "http://localhost:5175",
      "http://localhost:5176",
      "https://jj-sales.netlify.app",
      "http://192.168.1.4:5173",
      "http://192.168.1.5:5173"
    ], // Replace with your client's origin
    credentials: true, // Allow credentials
  })
);
app.use(cookieParser());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);



//routes
import authRouter from "./routes/auth.routes.js";
import roleRouter from "./routes/role.routes.js";
import employeeRouter from "./routes/employee.routes.js";
import customerRouter from "./routes/customer.routes.js";
import categoryRouter from "./routes/category.routes.js";
import brandRouter from "./routes/brand.routes.js";
import typeRouter from "./routes/type.routes.js";
import quotationRouter from "./routes/quotation.routes.js";
import productRouter from "./routes/product.routes.js"
import fileRouter from "./routes/file.routes.js";
import invoiceRouter from "./routes/invoice.routes.js";
import addressRouter from "./routes/address.routes.js";
app.use("/api/v1/auth", authRouter);
app.use("/api/v1/role", roleRouter);
app.use("/api/v1/employee", employeeRouter);
app.use("/api/v1/customer", customerRouter);
app.use("/api/v1/category", categoryRouter);
app.use("/api/v1/brand", brandRouter);
app.use("/api/v1/type", typeRouter);
app.use("/api/v1/quotation", quotationRouter);
app.use("/api/v1/product",productRouter)
app.use("/api/v1/file", fileRouter);
app.use("/api/v1/invoice", invoiceRouter);
app.use("/api/v1/address", addressRouter);




// error handler middleware
app.use(errorHandler);
app.get("/", (req, res) => {
  res.send(
    `JJ-SALES server is running successfully on ${process.env.NODE_ENV} mode`
  );
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`server is running on the port ${PORT}`);
});
