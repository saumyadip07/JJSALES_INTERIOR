import mongoose from "mongoose";

import asyncHandler from "express-async-handler";
import { hashPassword, comparePassword } from "../helper/passwordHelper.js";

import EmployeeModel from "../models/employee.model.js";
import CustomerModel from "../models/customer.model.js";
import RoleModel from "../models/role.model.js";
import {
  generateAccessToken,
  generateRefreshToken,
  verifyToken,
} from "../helper/authHelper.js";

// POST
// Login an employee or customer

export const loginAPI = asyncHandler(async (req, res) => {
  //getting role from query
  const { role } = req.query;

  if (!role) {
    res.status(400);
    throw new Error("Role is required for login");
  }
  const { username, password } = req.body;

  if (role === "employee") {
    // Check if the employee exists
    const employee = await EmployeeModel.findOne({
      $or: [{ email: username }, { phone: username }],
      isDeleted: false,
    })
      .select("+password")
      .populate("role");

    // console.log("Employee found:", employee);

    if (!employee) {
      res.status(404);
      throw new Error("Either email or phone number is incorrect");
    }

    // Check if the password is correct
    const isPasswordCorrect = await comparePassword(
      password,
      employee.password
    );
    if (!isPasswordCorrect) {
      res.status(401);
      throw new Error("Either email or phone number is incorrect");
    }

    // Generate JWT token
    const accessToken = generateAccessToken(
      employee._id,
      employee.email,
      "employee"
    );

    // Optionally, you can generate a refresh token here as well
    const refreshToken = generateRefreshToken(employee._id, employee.email, "employee");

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
        role: employee.role.name,
        status: employee.status,
      },
      accessToken: accessToken,
      refreshToken: refreshToken,
    });
  } else if (role === "customer") {
    const customer = await CustomerModel.findOne({
      $or: [{ email: username }, { phone: username }],
      isDeleted: false,
    })
      .select("+password")
      .populate("role");
    
 

    if (!customer) {
      res.status(404);
      throw new Error("Either email or phone number is incorrect");
    }

    // Check if the password is correct
    const isPasswordCorrect = await comparePassword(
      password,
      customer.password
    );
    if (!isPasswordCorrect) {
      res.status(401);
      throw new Error("Either email or phone number is incorrect");
    }

    // Generate JWT token
    const accessToken = generateAccessToken(customer._id, customer.email, "customer");

    // Optionally, you can generate a refresh token here as well
    const refreshToken = generateRefreshToken(customer._id, customer.email, "customer");

    res.cookie("refreshToken", refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production", // Use secure cookies in production
      sameSite: "Strict", // Prevent CSRF attacks
      maxAge: 30 * 24 * 60 * 60 * 1000, // 30 days
    });

    res.status(200).json({
      success: true,
      message: "Login successful",

      customer: {
        fullName: customer.fullName,
        email: customer.email,
        phone: customer.phone,
        role: customer.role.name,
        status: customer.status,
      },
      accessToken: accessToken,
      refreshToken: refreshToken,
    });
  }
});

//POST
// Refresh the access token for an employee or customer

export const RefreshTokenAPI = asyncHandler(async (req, res) => {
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
    // console.log("Decoded Refresh Token:", decoded);
  } catch (error) {
    res.status(401);
    throw new Error("Invalid refresh token");
  }

  let employee, customer, newAccessToken;
  // Check if the employee exists

  if (decoded.role === "employee") {
    employee = await EmployeeModel.findById(decoded.id).select("+password");

    if (!employee) {
      res.status(404);
      throw new Error("Employee not found");
    }

    // Generate a new access token
    newAccessToken = generateAccessToken(employee._id, employee.email, "employee");
  } else if (decoded.role === "customer") {
    customer = await CustomerModel.findById(decoded.id).select("+password");

    if (!customer) {
      res.status(404);
      throw new Error("Customer not found");
    }

    // Generate a new access token
    newAccessToken = generateAccessToken(customer._id, customer.email, "customer");
  }
  res.status(200).json({
    success: true,
    message: "Access token refreshed successfully",
    accessToken: newAccessToken,
  });
});
