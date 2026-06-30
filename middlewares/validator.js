



// export const validateRequest = (schema) => (req, res, next) => {
//   if (!req.body) {
//     res.status(400);
//     throw new Error("Request body is required for validation");
//   }
//   const { error } = schema.validate(req.body, {
//     abortEarly: false,
//     allowUnknown: false,
//   });
//   // console.log("Validation error:", error);
// //  return res.json({ error: error })

//   if (error) {
//     const errors = error.details.reduce((acc, detail) => {
//       acc[detail?.path?.join('.')] = detail?.message;
//       return acc;
//     }, {});
//     return res.status(400).json({
//       success: false,
//       message: "Validation failed",
//       errors: errors
//     });
//   }

 
//   next();
// };

export const validateRequest = (schema) => (req, res, next) => {
  if (!req.body) {
    res.status(400);
    throw new Error("Request body is required , Cannot be empty");
  }

  const { error } = schema.validate(req.body, {
    abortEarly: false,
    allowUnknown: false,
  });

  if (error) {
    const errors = {};

    error.details.forEach((detail) => {
      const [topLevelKey, index, field] = detail.path;

      if (typeof index === "number" && field) {
        // This is for array field errors (like family_members[1].field)
        if (!errors[topLevelKey]) errors[topLevelKey] = [];

        if (!errors[topLevelKey][index]) errors[topLevelKey][index] = {};

        errors[topLevelKey][index][field] = detail.message;
      } else {
        // For normal fields (non-array)
        errors[detail.path.join(".")] = detail.message;
      }
    });

    return res.status(400).json({
      success: false,
      message: "Validation failed",
      errors,
    });
  }

  next();
};
