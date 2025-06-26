import EmployeeModel from "../models/employee.model.js";
import jwt from "jsonwebtoken";
import asyncHandler from "express-async-handler";
import { verifyToken } from "../helper/authHelper.js";
import CustomerModel from "../models/customer.model.js";
import RoleModel from "../models/role.model.js";

export const isAuthenticated = asyncHandler(async (req, res, next) => {
  let token;

  if (req.headers.authorization && req.headers.authorization.startsWith("Bearer")) {
    try {
      
      token = req.headers.authorization.split(" ")[1];
     
      const decoded = verifyToken(token);
      console.log("Decoded token:", decoded);
      req.user =
        (await EmployeeModel.findById(decoded.id).select("-password -__v -createdAt -updatedAt")
        ) ||
        (await CustomerModel.findById(decoded.id).select("-password -__v -createdAt -updatedAt"));
      if(!req.user) {
        res.status(401);
        throw new Error("Not authorized, no user found with this token");
      }
      next();
    } catch (error) {
      
      res.status(401);
      throw new Error("Not authorized, token failed");

    }



  }

  if(!token) {
    res.status(401);
    throw new Error("Not authorized, no token");
  }

})


export const isEmployee = asyncHandler(async (req, res, next) => {
  //role has to aggregate from role model

  
let role = await RoleModel.findById(req.user.role);

  if(req.user && role.name === "employee") {
    next();
  } else {
    res.status(403);
    throw new Error("Access denied, not an employee");
  }
})

export const isCustomer = asyncHandler(async (req, res, next) => {
  //role has to aggregate from role model
let role = await RoleModel.findById(req.user.role);
  if(req.user && role.name === "customer") {
    next();
  } else {
    res.status(403);
    throw new Error("Access denied, not a customer");
  }
})


