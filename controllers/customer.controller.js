//Packages
import asyncHandler from "express-async-handler";
//Helpers
import { hashPassword } from "../helper/passwordHelper.js";

//Models
import CustomerModel from "../models/customer.model.js";
import RoleModel from "../models/role.model.js";

// ---------------------------------------------------------------------

/**
 * @desc    Add a new customer
 * @route   POST /api/v1/customer/add
 * @access  Private
 */
export const addCustomer = asyncHandler(async (req, res) => {
  const { id } = req.user;
  let {
    full_name,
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
    // "    family_member_name,
    //     family_member_phone,

    family_members,
  } = req.body;

  console.log("family_members", family_members);
  
  // Check if the customer already exists
  // const existedCustomer = await CustomerModel.findOne({
  //   email: email,
  //   phone: phone,
  //   isDeleted: false,
  // });

  let query = [];
  if (phone) {
    query.push({ phone: phone, isDeleted: false });
  }

  if (email) {
    query.push({ email: email, isDeleted: false });
  }

  let existedCustomer = null;

  if (query.length > 0) {
    existedCustomer = await CustomerModel.findOne({
      $or: query,
    });
  }

  // check if family member array's any object is empty or not

   if(family_members){
     family_members = family_members.filter((member) => {
       return member.family_member_name || member.family_member_phone
     })
  }



  if (existedCustomer) {
    res.status(400);
    throw new Error("Customer already exists with this email or phone number");
  }

  //hash the password
  let hashedPassword;
  // if (password) {
  hashedPassword = await hashPassword("123456");
  // }

  // Validate family members array
  // if (!Array.isArray(family_members) || family_members.length === 0) {
  //   res.status(400);
  //   throw new Error("Family members must be an array and cannot be empty");
  // }

  // if( family_members.some(member =>
  //   !member.family_member_name ||
  //   !member.family_member_phone ||
  //   !member.family_member_category
  // )){
  //   res.status(400);
  //   throw new Error("Each family member must have a name, phone, and category");
  // }

  // Create a new customer
  let newCustomer = await CustomerModel.create({
    full_name: full_name,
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
    family_members: family_members,
    created_by: id,
  });

  if (!newCustomer) {
    res.status(400);
    throw new Error("Failed to add customer");
  }

  //step : not to send password in response

  newCustomer = await CustomerModel.findById(newCustomer._id).select(
    "-password"
  );
  res.status(200).json({
    success: true,
    message: "Customer added successfully",
    data: newCustomer,
  });
});

/**
 * @desc    Get all customers
 * @route   GET /api/v1/customer/get-all
 * @access  Private
 */

export const getAllCustomers = asyncHandler(async (req, res) => {
  const query = {
    isDeleted: false,
  };

  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 10;
  const skip = (page - 1) * limit;
  const total = await CustomerModel.countDocuments();
  const count = await CustomerModel.countDocuments(query);

  const customers = await CustomerModel.aggregate([
    {
      $match: {
        isDeleted: false,
      },
    },
    {
      $project: {
        _id: 1,
        full_name: 1,
        email: 1,
        phone: 1,
        age: 1,
        address: 1,
        interior_desiger_name: 1,
        reference: 1,
        createdAt: 1,
      },
    },
    {
      $sort: {
        createdAt: -1,
      },
    },
    {
      $skip: skip,
    },
    {
      $limit: limit,
    },
  ]);

  if (customers.length === 0) {
    res.status(400);
    throw new Error("Failed to fetch all customers");
  }

  res.status(200).json({
    success: true,
    message: "All Customers fetched successfully",
    data: customers,
    total: total,
    count: count,
    page: page,
    limit: limit,
    totalPages: Math.ceil(total / limit),
  });
});

/**
 * @desc    Get a single customer
 * @route   GET /api/v1/customer/get/:nameOrphone
 * @access  Private
 */

export const getCustomerBySearch = asyncHandler(async (req, res) => {
  const { nameOrphone } = req.params;
  let limit = 10;
  // console.log("nameOrphone", nameOrphone);
  if (!nameOrphone) {
    res.status(400);
    throw new Error("Name or phone number is required");
  }
  // const customer = await CustomerModel.find({
  //   $or: [
  //     { full_name: { $regex: nameOrphone, $options: "i" } },

  //     { phone: nameOrphone },
  //   ],
  //   isDeleted: false,
  // }).select("_id full_name phone address");

  const customer = await CustomerModel.aggregate([
    {
      $match: {
        $or: [
          { full_name: { $regex: nameOrphone, $options: "i" } },
          { phone: { $regex: `^${nameOrphone}`, $options: "i" } },
        ],
        isDeleted: false,
      },
    },
    {
      $project: {
        _id: 1,
        full_name: 1,
        phone: 1,
        reference: 1,
        address: 1,
      },
    },
    {
      $limit: limit,
    },
  ]);

  if (!customer || customer.length === 0) {
    res.status(400);
    throw new Error("Customer not found with this name or phone number");
  }
  res.status(200).json({
    success: true,
    message: "Customer fetched successfully",
    data: customer,
    limit: limit,
  });
});
