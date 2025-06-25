const errorHandler = (err, req, res, next) => {
  // const statusCode = res.statusCode ? res.statusCode : 500;
  // const message = err.message ? err.message : "Internal Server Error";

  let statusCode, message;
  // Error Handler
  if (err.name === "CastError") {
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
  } else if (err.name === "Error") {
    statusCode = 400;
    message = err.message;
  } else if (err.name === "MongoError") {
    statusCode = 400;
    message = "Error: Unknown Error";
  } else if (err.code === 11000) {
    statusCode = 400;
    message = "Error: Duplicate Key";
  } else if (res.statusCode) {
    statusCode = res.statusCode;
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

export default errorHandler;
