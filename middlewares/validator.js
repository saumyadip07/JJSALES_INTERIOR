



export const validateRequest = (schema) => (req, res, next) => {
  if (!req.body) {
    res.status(400);
    throw new Error("Request body is required for validation");
  }
  const { error } = schema.validate(req.body, {
    abortEarly: false,
    allowUnknown: false,
  });
  // console.log("Validation error:", error);
//  return res.json({ error: error })

  if (error) {
    const errors = error.details.reduce((acc, detail) => {
      acc[detail?.path?.join('.')] = detail?.message;
      return acc;
    }, {});
    return res.status(400).json({
      success: false,
      message: "Validation failed",
      errors: errors});
  }

 
  next();
};

