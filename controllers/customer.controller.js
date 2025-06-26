import { hashPassword } from "../helper/passwordHelper.js";
import CustomerModel from "../models/customer.model.js";
import asyncHandler from "express-async-handler";
import RoleModel from "../models/role.model.js";
//POST
// add customer
export const addCustomer = asyncHandler(async (req, res) => {
  let {
    fullName,
    email,
    phone,
    password,
    street,
    block_no,
    flat_no,
    map_location,
    site_address,
    city,
    state,
    pinCode,
    age,
    reference,
    alternate_phone,
    interior_desiger_name,
    family_member_name,
    family_member_phone,
    family_member_category,
    role
  } = req.body;

  // Check if the customer already exists
  const existedCustomer = await CustomerModel.findOne({
    email: email,
    phone: phone,
    isDeleted: false,
  });
  if (existedCustomer) {
    res.status(400);
    throw new Error("Customer already exists with this email or phone number");
}
  
//hash the password
let hashedPassword;
if (password) {
   hashedPassword = await hashPassword(password);
}
  
  // Create a new customer
const newCustomer = await CustomerModel.create({
  fullName: fullName,
  email: email,
  phone: phone,
  password: hashedPassword,
  address: {
    street: street,
    block_no: block_no,
    flat_no: flat_no,
    map_location: map_location,
    site_address: site_address,
    city: city,
    state: state,
    pinCode: pinCode,
  },
  age: age,
  reference: reference,
  alternate_phone: alternate_phone,
  interior_desiger_name: interior_desiger_name,
  family_members: [
    {
      family_member_name: family_member_name,
      family_member_phone: family_member_phone,
      family_member_category: family_member_category,
    },
  ],
  created_by: req.user.id,
  role: role,
});
  
  if (!newCustomer) {
    res.status(400);
    throw new Error("Failed to add customer");
  }

  res.status(200).json({
    success: true,
    message: "Customer added successfully",
    customer: newCustomer,
  });
});
  
  
  
  
  
  
  
  
