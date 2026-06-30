
//Packages
import expressAsyncHandler from "express-async-handler";

//Helpers
import { hashPassword } from "../helper/passwordHelper.js";

//Models
import EmployeeModel from "../models/employee.model.js";
import RoleModel from "../models/role.model.js";


// ---------------------------------------------------------------------------

/**
 * @desc    Add a new employee
 * @route   POST /api/v1/employee/register
 * @access  Public
 */


export const registerEmployee = expressAsyncHandler(async (req, res) => {
  // Destructure the request body
  const { full_name, email, phone, password, role, status } = req.body;

  //check if the employee already exists
  const existedEmployee = await EmployeeModel.findOne({
    $or: [
      { email: email, isDeleted: false },
      { phone: phone, isDeleted: false },
    ],
  });
  if (existedEmployee) {
    res.status(400);
    throw new Error("Employee already exists with this email or phone number");
  }

  //hash the password
  const hashedPassword = await hashPassword(password);

  // Create a new employee
  const newEmployee = await EmployeeModel.create({
    full_name,
    email,
    phone,
    password: hashedPassword,
    role,
    status: status || true, // Default to true if not provided
  });

  if (!newEmployee) {
    res.status(400);
    throw new Error("Failed to register employee");
  }

  res.status(200).json({
    success: true,
    message: "Employee registered successfully",
    data: newEmployee,
  });
});
