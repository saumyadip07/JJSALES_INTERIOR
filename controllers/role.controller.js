

import asyncHandler from "express-async-handler"; 
import RoleModel from "../models/role.model.js";


//POST
// Create a new role
export const createRole = asyncHandler(async (req, res) => {
  const { name } = req.body;
  
  //create a new role
  const newRole = await RoleModel.create({
    name: name,
  }); 
  if (!newRole) {
    res.status(400);
    throw new Error("Failed to create role");
  }

  res.status(200).json({
    success: true,
    message: "Role created successfully",
    role: newRole,
  });

})