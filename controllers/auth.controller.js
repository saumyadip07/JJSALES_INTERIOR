//Packages
import mongoose from "mongoose";

import asyncHandler from "express-async-handler";
import dotenv from "dotenv";
dotenv.config();

//Helpers
import { hashPassword, comparePassword } from "../helper/passwordHelper.js";
import {
  generateAccessToken,
  generateRefreshToken,
  verifyToken,
} from "../helper/authHelper.js";

//Models
import EmployeeModel from "../models/employee.model.js";
import CustomerModel from "../models/customer.model.js";
import RoleModel from "../models/role.model.js";

// ---------------------------------------------------------------------------

/**
 * @desc    Login API
 * @route   POST /api/v1/auth/login?role=employee||customer
 * @access  Public
 */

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
      res.status(400);
      throw new Error("Either email or phone number is incorrect");
    }

    // Generate JWT token
    const accessToken = generateAccessToken(
      employee._id,
      employee.email,
      "employee"
    );

    // Optionally, you can generate a refresh token here as well
    const refreshToken = generateRefreshToken(
      employee._id,
      employee.email,
      "employee"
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

      data: {
        full_name: employee.full_name,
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
    }).select("+password");
    // .populate("role");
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
      res.status(400);
      throw new Error("Either email or phone number is incorrect");
    }

    // Generate JWT token
    const accessToken = generateAccessToken(
      customer._id,
      customer.email,
      "customer"
    );

    // Optionally, you can generate a refresh token here as well
    const refreshToken = generateRefreshToken(
      customer._id,
      customer.email,
      "customer"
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

      data: {
        full_name: customer.full_name,
        email: customer.email,
        phone: customer.phone,
        // role: customer.role.name,
        status: customer.status,
      },
      accessToken: accessToken,
      refreshToken: refreshToken,
    });
  }
});

/**
 * @desc    Refresh Token API
 * @route   POST /api/v1/auth/access-token
 * @access  Public
 */

export const accessTokenAPI = asyncHandler(async (req, res) => {
  const { refreshToken } = req.body;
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
    newAccessToken = generateAccessToken(
      employee._id,
      employee.email,
      "employee"
    );
  } else if (decoded.role === "customer") {
    customer = await CustomerModel.findById(decoded.id).select("+password");

    if (!customer) {
      res.status(404);
      throw new Error("Customer not found");
    }

    // Generate a new access token
    newAccessToken = generateAccessToken(
      customer._id,
      customer.email,
      "customer"
    );
  }
  res.status(200).json({
    success: true,
    message: "Access token refreshed successfully",
    data: newAccessToken,
  });
});

/**
 * @desc    Change Password API
 * @route   POST /api/v1/auth/password/change?role=employee||customer
 * @access  Private
 */

export const changePassword = asyncHandler(async (req, res) => {
  const { role } = req.query;
  if (!role) {
    res.status(400);
    throw new Error("Role is required for changing password");
  }
  const { oldPassword, newPassword } = req.body;

  if (!oldPassword || !newPassword) {
    res.status(400);
    throw new Error("Old password and new password are required");
  }

  if (role === "employee") {
    //finding employee
    // console.log("req.user.id", req.user._id);
    const employee = await EmployeeModel.findById(req.user.id).select(
      "+password"
    );
    if (!employee) {
      res.status(404);
      throw new Error("Employee not found");
    }

    //checking if old password is correct
    const isPasswordCorrect = await comparePassword(
      oldPassword,
      employee.password
    );
    if (!isPasswordCorrect) {
      res.status(400);
      throw new Error("Old password is incorrect");
    }

    //saving new password by hashing it
    employee.password = await hashPassword(newPassword);
    await employee.save();

    res.status(200).json({
      success: true,
      message: "Password changed successfully",
    });
  } else if (role === "customer") {
    const { oldPassword, newPassword } = req.body;

    if (!oldPassword || !newPassword) {
      res.status(400);
      throw new Error("Old password and new password are required");
    }

    //finding customer
    const customer = await CustomerModel.findById(req.user.id).select(
      "+password"
    );
    if (!customer) {
      res.status(404);
      throw new Error("Customer not found");
    }

    //checking if old password is correct
    const isPasswordCorrect = await comparePassword(
      oldPassword,
      customer.password
    );
    if (!isPasswordCorrect) {
      res.status(400);
      throw new Error("Old password is incorrect");
    }

    //saving new password by hashing it
    customer.password = await hashPassword(newPassword);
    await customer.save();

    res.status(200).json({
      success: true,
      message: "Password changed successfully",
    });
  } else {
    res.status(400);
    throw new Error("Invalid role");
  }
});

//POST
// Forgot password for an employee or customer
// export const forgotPassword = asyncHandler(async (req, res) => {
//   const { role } = req.query;
//   if (!role) {
//     res.status(400);
//     throw new Error("Role is required for forgot password");
//   }

//   const { email } = req.body;
//   if (!email) {
//     res.status(400);
//     throw new Error("Email is required for forgot password");
//   }

//   if (role === "employee") {
//     //finding employee
//     const employee = await EmployeeModel.findOne({
//       email: email,
//       isDeleted: false,
//     }).select("+password");

//     if(!employee) {
//       res.status(404);
//       throw new Error("Employee not found with this email");
//     }

//     //generating reset password token
//     const resetToken = await employee.getResetPasswordToken();
//     console.log("Reset Token:", resetToken);

//     //frontend url
//     let resetURL = `${process.env.FRONTEND_URL}/reset-password/${resetToken}`;

//     const data = {
//       to: employee.email,
//       resetURL: resetURL,
//     };

//     await sendResetPasswordEmail(data);
//     await employee.save();
//     res.status(200).json({
//       success: true,
//       message: `Reset password link sent to ${employee.email}`,
//     });
//   }

// })
