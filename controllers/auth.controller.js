import mongoose from "mongoose";

import asyncHandler from "express-async-handler";
import { hashPassword, comparePassword } from "../helper/passwordHelper.js";

import EmployeeModel from "../models/employee.model.js";
import {
  generateAccessToken,
  generateRefreshToken,
  verifyToken,
} from "../helper/authHelper.js";

//POST
// create a new employee
export const registerEmployee = asyncHandler(async (req, res) => {
  // Destructure the request body
  const { fullName, email, phone, password, role, status } = req.body;

  //check if the employee already exists
  const existedEmployee = await EmployeeModel.findOne({
    email: email,
    phone: phone,
    isDeleted: false,
  });
  if (existedEmployee) {
    res.status(400);
    throw new Error("Employee already exists with this email or phone number");
  }

  //hash the password
  const hashedPassword = await hashPassword(password);

  // Create a new employee
  const newEmployee = await EmployeeModel.create({
    fullName,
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
    employee: newEmployee,
  });
});

// POST
// Login an employee

export const loginEmployee = asyncHandler(async (req, res) => {
  const { username, password } = req.body;

  // Check if the employee exists
  const employee = await EmployeeModel.findOne({
    $or: [{ email: username }, { phone: username }],
    isDeleted: false,
  }).select("+password");

  if (!employee) {
    res.status(404);
    throw new Error("Employee not found");
  }

  // Check if the password is correct
  const isPasswordCorrect = await comparePassword(password, employee.password);
  if (!isPasswordCorrect) {
    res.status(401);
    throw new Error("Invalid user Credential");
  }

  // Generate JWT token
  const accessToken = generateAccessToken(
    employee._id,
    employee.password,
    employee.role
  );

  // Optionally, you can generate a refresh token here as well
  const refreshToken = generateRefreshToken(
    employee._id,
    employee.password,
    employee.role
  );

  res.cookie("refreshToken", refreshToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production", // Use secure cookies in production
    sameSite: "Strict", // Prevent CSRF attacks
    maxAge: 30 * 24 * 60 * 60 * 1000, // 30 days
  });

  res.status(200).json({
    success: true,
    message: "Login successful",

    employee: {
      fullName: employee.fullName,
      email: employee.email,
      phone: employee.phone,
      role: employee.role,
      status: employee.status,
    },
    accessToken: accessToken,
    refreshToken: refreshToken,
  });
});

//POST
// Refresh the access token for an employee

export const RefreshTokenEmployee = asyncHandler(async (req, res) => {
  const { refreshToken } = req.cookies;
  // console.log("Refresh Token:", refreshToken);
  

  if (!refreshToken) {
    res.status(400);
    throw new Error("Refresh token is required");
  }

  // Verify the refresh token
  let decoded;
  try {
    decoded = verifyToken(refreshToken);
  } catch (error) {
    res.status(401);
    throw new Error("Invalid refresh token");
  }

  // Check if the employee exists
  const employee = await EmployeeModel.findById(decoded.id).select("+password");

  if (!employee) {
    res.status(404);
    throw new Error("Employee not found");
  }

  // Generate a new access token
  const newAccessToken = generateAccessToken(
    employee._id,
    employee.password,
    employee.role
  );
  res.status(200).json({
    success: true,
    message: "Access token refreshed successfully",
    accessToken: newAccessToken,
  });
});
