//packages
import multer from "multer";

const errorHandler = (err, req, res, next) => {
  let statusCode, message;

  if (err instanceof multer.MulterError) {
    if (err.code === "LIMIT_FILE_SIZE") {
      statusCode = 400;
      message = "File too large. Maximum size allowed is 5MB.";
    } else {
      statusCode = 400;
      message = err.message;
    }
  }
  // ✅ Multer file type error (custom error from fileFilter)
  else if (err.message && err.message.startsWith("Invalid file type")) {
    statusCode = 400;
    message = err.message;
  }
  // console.log("err.name:", err.name);
  // Error Handler
  else if (err.name === "CastError") {
    statusCode = 400;
    message = "Error: Invalid Object Id";
  } else if (err.name === "ValidationError") {
    statusCode = 400;
    message = "Error: Validation Failed";
  } else if (err.name === "JsonWebTokenError") {
    statusCode = 401;
    message = "Error: Invalid Token";
  } else if (err.name === "TokenExpiredError") {
    statusCode = 401;
    message = "Error: Token Expired";
  } else if (err.name === "SyntaxError") {
    statusCode = 400;
    message = "Error: Syntax Error";
  } else if (err.name === "TypeError") {
    statusCode = 400;
    message = "Error: Type Error";
  } else if (err.name === "ReferenceError") {
    statusCode = 400;
    message = "Error: Reference Error";
  } else if (err.name === "MongoError") {
    statusCode = 400;
    message = "Error: Unknown Error";
  } else if (err.code === 11000) {
    statusCode = 400;
    message = "Error: Duplicate Key";
  } else if (res.statusCode) {
    statusCode = res.statusCode;
    message = err.message;
  } else if (err.message) {
    // Fallback to error's message if nothing matched above
    statusCode = res.statusCode !== 200 ? res.statusCode : 500;
    message = err.message;
  } else {
    statusCode = 500;
    message = "Internal Server Error";
  }
  const stack = err.stack ? err.stack : "Internal Server Error";

  res.status(statusCode).json({
    message: message,
    success: false,
    stack: stack,
  });
};

// const errorHandler = (err, req, res, next) => {
//   let statusCode = 500;
//   let message = "Internal Server Error";

//   // ✅ Multer file size error
//   if (err instanceof multer.MulterError) {
//     if (err.code === "LIMIT_FILE_SIZE") {
//       statusCode = 400;
//       message = "File too large. Maximum size allowed is 5MB.";
//     } else {
//       statusCode = 400;
//       message = err.message;
//     }
//   }

//   // ✅ Multer custom file type error
//   else if (err.message && err.message.startsWith("Invalid file type")) {
//     statusCode = 400;
//     message = err.message;
//   }

//   // ✅ Common error types
//   else if (err.name === "CastError") {
//     statusCode = 400;
//     message = "Error: Invalid Object Id";
//   } else if (err.name === "ValidationError") {
//     statusCode = 400;
//     message = "Error: Validation Failed";
//   } else if (err.name === "JsonWebTokenError") {
//     statusCode = 401;
//     message = "Error: Invalid Token";
//   } else if (err.name === "TokenExpiredError") {
//     statusCode = 401;
//     message = "Error: Token Expired";
//   } else if (err.name === "SyntaxError") {
//     statusCode = 400;
//     message = "Error: Syntax Error";
//   } else if (err.name === "TypeError") {
//     statusCode = 400;
//     message = "Error: Type Error";
//   } else if (err.name === "ReferenceError") {
//     statusCode = 400;
//     message = "Error: Reference Error";
//   } else if (err.name === "MongoError") {
//     statusCode = 400;
//     message = "Error: Unknown Mongo Error";
//   } else if (err.code === 11000) {
//     statusCode = 400;
//     message = "Error: Duplicate Key";
//   }

//   // ✅ Fallback (if none of the above matched)
//   else if (err.message) {
//     message = err.message;
//   }

//   // Always respond with final status
//   res.status(statusCode).json({
//     success: false,
//     message,
//     stack: err.stack || "No stack trace available",
//   });
// };

export default errorHandler;
