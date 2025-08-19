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
// export const addCustomer = asyncHandler(async (req, res) => {
//   const { id } = req.user;
//   let {
//     full_name,
//     email,
//     phone,
//     password,
//     address,
//     age,
//     reference,
//     alternate_phone,
//     interior_desiger_name,

//     family_members,
//   } = req.body;

//   if (email && email !== "") {
//     let existedCustomer = await CustomerModel.findOne({
//       email: email,
//       isDeleted: false,
//     });

//     if (existedCustomer) {
//       res.status(400);
//       throw new Error("Customer already exists with this email ");
//     }
//   }

//   if (phone && phone !== "") {
//     let existedCustomer = await CustomerModel.findOne({
//       phone: phone,
//       isDeleted: false,
//     });

//     if (existedCustomer) {
//       res.status(400);
//       throw new Error("Customer already exists with this phone number");
//     }
//   }

//   //address

//   // check if family member array's any object is empty or not

//   if (family_members) {
//     family_members = family_members.filter((member) => {
//       return member.family_member_name || member.family_member_phone;
//     });
//   }

//   //hash the password
//   let hashedPassword;
//   // if (password) {
//   hashedPassword = await hashPassword("123456");
//   // }

//   // Create a new customer
//   let newCustomer = await CustomerModel.create({
//     full_name: full_name,
//     email: email,
//     phone: phone,
//     password: hashedPassword,
//     address: {
//       street: street,
//       block_no: block_no,
//       flat_no: flat_no,
//       map_location: map_location,
//       site_address: site_address,
//       city: city,
//       state: state,
//       pinCode: pinCode,
//     },
//     age: age,
//     reference: reference,
//     alternate_phone: alternate_phone,
//     interior_desiger_name: interior_desiger_name,
//     family_members: family_members,
//     created_by: id,
//   });

//   if (!newCustomer) {
//     res.status(400);
//     throw new Error("Failed to add customer");
//   }

//   //step : not to send password in response

//   newCustomer = await CustomerModel.findById(newCustomer._id).select(
//     "-password"
//   );
//   res.status(200).json({
//     success: true,
//     message: "Customer added successfully",
//     data: newCustomer,
//   });
// });

export const addCustomer = asyncHandler(async (req, res) => {
  const { id } = req.user; // employee ID (created_by)
  let {
    full_name,
    email,
    phone,
    password,
    address = [], // expecting array of address objects
    age,
    reference_name,
    reference_phone,
    alternate_phone,
    interior_designer_name,
    interior_designer_phone,
    family_members = [],
    isSameAddress,
  } = req.body;

  // ===== Check for existing email =====
  if (email && email.trim() !== "") {
    const existedCustomer = await CustomerModel.findOne({
      email: email.toLowerCase(),
      isDeleted: false,
    });
    if (existedCustomer) {
      res.status(400);
      throw new Error("Customer already exists with this email");
    }
  }

  // ===== Check for existing phone =====
  if (phone && phone.trim() !== "") {
    const existedCustomer = await CustomerModel.findOne({
      phone: phone.trim(),
      isDeleted: false,
    });
    if (existedCustomer) {
      res.status(400);
      throw new Error("Customer already exists with this phone number");
    }
  }

  // ===== Filter family members with at least one field filled =====
  if (family_members) {
    family_members = family_members.filter(
      (member) =>
        member.family_member_name?.trim() && member.family_member_phone?.trim()
    );
  }

  // ✅ Step 1: Check duplicate family phones within same request
  const familyPhones = family_members.map((m) => m.family_member_phone.trim());
  const uniquePhones = new Set(familyPhones);
  if (uniquePhones.size !== familyPhones.length) {
    res.status(400);
    throw new Error("Duplicate family member phone numbers in request");
  }

  // ✅ Step 2: Check if any family phone already exists in DB
  for (let i = 0; i < family_members.length; i++) {
    const { family_member_name, family_member_phone } = family_members[i];

    if (family_member_phone && family_member_phone.trim() !== "") {
  
      const existedCustomer = await CustomerModel.findOne({
        phone: family_member_phone.trim(),
        isDeleted: false,
     
      });
      if (existedCustomer) {
        res.status(400);
        throw new Error(
          `Family member with phone ${family_member_phone} already exists as a customer`
        );
      }
    }
  }

  // add family member as a customer if they not register as a customer
  if (family_members) {
    for (let i = 0; i < family_members.length; i++) {
      let { family_member_name, family_member_phone } = family_members[i];

      if (family_member_phone && family_member_phone.trim() !== "") {
        let existedCustomer = await CustomerModel.findOne({
          phone: family_member_phone.toLowerCase(),
          isDeleted: false,
        });
        if (!existedCustomer) {
          await CustomerModel.create({
            full_name: family_member_name,

            phone: family_member_phone,
            created_by: id,
          });
        }
      }
    }
  }

  //add reference as a customer
  if (reference_name && reference_phone) {
    let existedCustomer = await CustomerModel.findOne({
      phone: reference_phone.toLowerCase(),
      isDeleted: false,
    });
    if (!existedCustomer) {
      await CustomerModel.create({
        full_name: reference_name,
        phone: reference_phone,
        created_by: id,
      });
    }
  }

  //add interior designer as a customer
  if (interior_designer_name && interior_designer_phone) {
    let existedCustomer = await CustomerModel.findOne({
      phone: interior_designer_phone.toLowerCase(),
      isDeleted: false,
    });
    if (!existedCustomer) {
      await CustomerModel.create({
        full_name: interior_designer_name,
        phone: interior_designer_phone,
        type: "Interior Designer",
        created_by: id,
      });
    }
  }

  // ===== Ensure address is an array of valid objects =====
  if (address) {
    if (!Array.isArray(address)) {
      address = [address]; // wrap single object into array
    }
    address = address.filter(
      (addr) =>
        addr.address_type?.trim() ||
        addr.street_address?.trim() ||
        addr.city?.trim()
    );
  }

  // ===== Hash password (use provided or default) =====
  const hashedPassword = await hashPassword(password || "123456");

  // ===== Create customer =====
  let newCustomer = await CustomerModel.create({
    full_name: full_name?.trim(),
    email: email?.trim().toLowerCase() || null,
    phone: phone?.trim() || null,
    password: hashedPassword,
    address,
    isSameAddress,
    age: age || null,
    reference_name: reference_name?.trim() || null,
    reference_phone: reference_phone || null,
    alternate_phone: alternate_phone || null,
    interior_designer_name: interior_designer_name?.trim() || null,
    interior_designer_phone: interior_designer_phone || null,
    family_members,
    created_by: id,
  });

  if (!newCustomer) {
    res.status(400);
    throw new Error("Failed to add customer");
  }

  // ===== Remove password in response =====
  newCustomer = await CustomerModel.findById(newCustomer._id).select(
    "-password"
  );

  res.status(201).json({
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
  const {
    page,
    limit,
    name,
    sortField,
    sortDirection = -1,
    isOpen,
    type
  } = req.query;
   console.log("type", type);
  const query = { isDeleted: false };

  if (name) {
    query.$or = [
      { full_name: { $regex: name, $options: "i" } },
      { phone: { $regex: `^${name}`, $options: "i" } },
    ];
  }

  if (type !== "undefined") {
    query.type = type;
  }

  const sortCriteria = {};
  sortCriteria[sortField || "createdAt"] = parseInt(sortDirection) || -1;

  const pageNumber = parseInt(page) || 1;
  const pagelimit = parseInt(limit) || 10;
  const skip = (pageNumber - 1) * pagelimit;

  const total = await CustomerModel.countDocuments({ isDeleted: false });

  // Main pipeline (with pagination)
  const customers = await CustomerModel.aggregate([
    { $match: query },
 
    {
      $lookup: {
        from: "quotations",
        let: { customerId: "$_id" },
        pipeline: [
          {
            $match: {
              $expr: { $eq: ["$customer_id", "$$customerId"] },
              isDeleted: false,
            },
          },
        ],
        as: "quotation",
      },
    },
    {
      $addFields: {
        openQuotation: {
          $size: {
            $filter: {
              input: "$quotation",
              as: "q",
              cond: { $eq: ["$$q.isOpen", true] },
            },
          },
        },
        closedQuotation: {
          $size: {
            $filter: {
              input: "$quotation",
              as: "q",
              cond: { $eq: ["$$q.isOpen", false] },
            },
          },
        },
      },
    },
    ...(isOpen !== undefined
      ? [
          {
            $match: {
              $expr:
                isOpen === "true"
                  ? { $gt: ["$openQuotation", 0] }
                  : { $gt: ["$closedQuotation", 0] },
            },
          },
        ]
      : []),
    {
      $project: {
        _id: 1,
        full_name: 1,
        type: 1,  
        email: 1,
        phone: 1,
        age: 1,
        alternate_phone: 1,
        reference_name: 1,
        createdAt: 1,
        openQuotation: 1,
        closedQuotation: 1,
      },
    },
    { $sort: sortCriteria },
    { $skip: skip },
    { $limit: pagelimit },
  ]);

  // Count matching customers (without skip/limit)
  const countPipeline = [
    { $match: query },
    {
      $lookup: {
        from: "quotations",
        let: { customerId: "$_id" },
        pipeline: [
          {
            $match: {
              $expr: { $eq: ["$customer_id", "$$customerId"] },
              isDeleted: false,
            },
          },
        ],
        as: "quotation",
      },
    },
    {
      $addFields: {
        openQuotation: {
          $size: {
            $filter: {
              input: "$quotation",
              as: "q",
              cond: { $eq: ["$$q.isOpen", true] },
            },
          },
        },
        closedQuotation: {
          $size: {
            $filter: {
              input: "$quotation",
              as: "q",
              cond: { $eq: ["$$q.isOpen", false] },
            },
          },
        },
      },
    },
    ...(isOpen !== undefined
      ? [
          {
            $match: {
              $expr:
                isOpen === "true"
                  ? { $gt: ["$openQuotation", 0] }
                  : { $gt: ["$closedQuotation", 0] },
            },
          },
        ]
      : []),
    { $count: "count" },
  ];

  const countResult = await CustomerModel.aggregate(countPipeline);
  const count = countResult[0]?.count || 0;

  res.status(200).json({
    success: true,
    message: "All Customers fetched successfully",
    data: customers,
    total, // total customers (ignoring isOpen filter)
    count, // filtered customers (with isOpen filter applied)
    page: pageNumber,
    limit: pagelimit,
    totalPages: Math.ceil(count / pagelimit),
  });
});

/**
 * @desc    Get a single customer
 * @route   GET /api/v1/customer/search
 * @access  Private
 */
export const getCustomerBySearch = asyncHandler(async (req, res) => {
  const { name } = req.query;
  let limit = 5;

  const query = {
    isDeleted: false,
  };

  if (name) {
    query.$or = [
      { full_name: { $regex: name, $options: "i" } },
      { phone: { $regex: `^${name}`, $options: "i" } },
    ];
  }

  const customer = await CustomerModel.aggregate([
    {
      $match: query,
    },
    {
      $lookup: {
        from: "quotations", // actual MongoDB collection name
        let: { customerId: "$_id" },
        pipeline: [
          {
            $match: {
              $expr: { $eq: ["$customer_id", "$$customerId"] },
              isDeleted: false,
            },
          },
        ],
        as: "quotation",
      },
    },

    {
      $addFields: {
        openQuotation: { $size: "$quotation" },
      },
    },
    {
      $project: {
        _id: 1,
        full_name: 1,
        phone: 1,
        reference_name: 1,
        address: 1,
        isSameAddress: 1,
        openQuotation: 1,
      },
    },
    {
      $limit: limit,
    },
  ]);

  res.status(200).json({
    success: true,
    message: "Customer fetched successfully",
    data: customer,
    limit: limit,
  });
});

/**
 * @desc    Get a single customer
 * @route   GET /api/v1/customer/:id
 * @access  Private
 */

export const getSingleCustomer = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const customer = await CustomerModel.findOne({
    _id: id,
    isDeleted: false,
  }).select("-password");

  if (!customer) {
    res.status(400);
    throw new Error("Customer not found");
  }
  res.status(200).json({
    success: true,
    message: "Customer fetched successfully",
    data: customer,
  });
});
/**
 * @desc update customer
 * @route PUT /api/v1/customer/update/:id
 * @access Private
 */

export const updateCustomer = asyncHandler(async (req, res) => {
  const { id } = req.params;
  let {
    full_name,
    email,
    phone,
    password,
    address = [], // expecting array of address objects
    isSameAddress,
    age,
    reference_name,
    reference_phone,
    alternate_phone,
    interior_designer_name,
    interior_designer_phone,
    family_members = [],
  } = req.body;

  const customer = await CustomerModel.findOne({ _id: id, isDeleted: false });
  if (!customer) {
    res.status(400);
    throw new Error("Customer not found");
  }

  // ===== Check for existing email =====
  if (email && email.trim() !== "") {
    const existedEmail = await CustomerModel.find({
      email: email.toLowerCase(),
      isDeleted: false,
      _id: { $ne: id },
    });
    if (existedEmail.length > 0) {
      res.status(400);
      throw new Error("Customer already exists with this email");
    }
  }

  // ===== Check for existing phone =====
  if (phone && phone.trim() !== "") {
    const existedPhone = await CustomerModel.find({
      phone: phone.trim(),
      isDeleted: false,
      _id: { $ne: id },
    });
    if (existedPhone.length > 0) {
      res.status(400);
      throw new Error("Customer already exists with this phone number");
    }
  }

  // ===== Filter family members with at least one field filled =====
  if (family_members) {
    family_members = family_members.filter(
      (member) =>
        member.family_member_name?.trim() || member.family_member_phone?.trim()
    );
  }

  // ✅ Step 1: Check duplicate family phones within same request
  const familyPhones = family_members.map((m) => m.family_member_phone.trim());
  const uniquePhones = new Set(familyPhones);
  if (uniquePhones.size !== familyPhones.length) {
    res.status(400);
    throw new Error("Duplicate family member phone numbers in request");
  }

  // ✅ Step 2: Check if any family phone already exists in DB
  for (let i = 0; i < family_members.length; i++) {
    const { family_member_name, family_member_phone } = family_members[i];

    if (family_member_phone && family_member_phone.trim() !== "") {

      const doc = await CustomerModel.findOne({
        phone: family_member_phone.trim(),
        isDeleted: false,
      });
      const _id = doc._id;
      const existedCustomer = await CustomerModel.findOne({
        phone: family_member_phone.trim(),
        isDeleted: false,
        _id: { $ne: _id },
      });
      if (existedCustomer) {
        res.status(400);
        throw new Error(
          `Family member with phone ${family_member_phone} already exists as a customer ggtgtgtgtg`
        );
      }
    }
  }

  //add family member as a customer
  for (let i = 0; i < family_members.length; i++) {
    const { family_member_name, family_member_phone } = family_members[i];

    if (family_member_phone && family_member_phone.trim() !== "") {
      const doc = await CustomerModel.findOne({
        phone: family_member_phone.trim(),
        isDeleted: false,
      });
      const _id = doc._id;

      let existedCustomer = await CustomerModel.findOne({
        phone: family_member_phone.toLowerCase(),
        isDeleted: false,
        _id: { $ne: _id },
      });
      if (!existedCustomer) {
        await CustomerModel.create({
          full_name: family_member_name,
          phone: family_member_phone,
          created_by: id,
        });
      }
    }
  }

  //add reference as a customer
  if (reference_name && reference_phone) {
    const doc = await CustomerModel.findOne({
      phone: reference_phone.toLowerCase(),
      isDeleted: false,
    });
    const _id = doc._id;
    let existedCustomer = await CustomerModel.findOne({
      phone: reference_phone.toLowerCase(),
      isDeleted: false,
      _id: { $ne: _id },
    });
    if (!existedCustomer) {
      await CustomerModel.create({
        full_name: reference_name,
        phone: reference_phone,
        created_by: id,
      });
    }
  }

  //add interior designer as a customer
  if (interior_designer_name && interior_designer_phone) {
    const doc = await CustomerModel.findOne({
      phone: interior_designer_phone.toLowerCase(),
      isDeleted: false,
    });
    const _id = doc._id;
    let existedCustomer = await CustomerModel.findOne({
      phone: interior_designer_phone.toLowerCase(),
      isDeleted: false,
      _id: { $ne: _id },
    });
    if (!existedCustomer) {
      await CustomerModel.create({
        full_name: interior_designer_name,
        phone: interior_designer_phone,
        type: "Interior Designer",
        created_by: id,
      });
    }
  }

  // ===== Ensure address is an array of valid objects =====
  if (address) {
    if (!Array.isArray(address)) {
      address = [address]; // wrap single object into array
    }
    address = address.filter(
      (addr) =>
        addr.address_type?.trim() ||
        addr.street_address?.trim() ||
        addr.city?.trim()
    );
  }

  const updatedCustomer = await CustomerModel.findByIdAndUpdate(
    id,
    {
      full_name: full_name?.trim(),
      email: email?.trim().toLowerCase() || null,
      phone: phone?.trim() || null,

      address,
      isSameAddress,
      age: age || null,
      reference_name: reference_name?.trim() || null,
      reference_phone: reference_phone || null,
      alternate_phone: alternate_phone || null,
      interior_designer_name: interior_designer_name?.trim() || null,
      interior_designer_phone: interior_designer_phone || null,
      family_members,
    },
    { new: true }
  );
  if (!updatedCustomer) {
    res.status(400);
    throw new Error("Failed to update customer");
  }
  res.status(200).json({
    success: true,
    message: "Customer updated successfully",
    data: updatedCustomer,
  });
});

/**
 * @desc delete customer
 * @route DELETE /api/v1/customer/delete/:id
 * @access Private
 */

export const deleteCustomer = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const customer = await CustomerModel.findOne({ _id: id, isDeleted: false });
  if (!customer) {
    res.status(400);
    throw new Error("Customer not found");
  }
  const updatedCustomer = await CustomerModel.findByIdAndUpdate(
    id,
    { isDeleted: true },
    { new: true }
  );
  if (!updatedCustomer) {
    res.status(400);
    throw new Error("Failed to delete customer");
  }
  res.status(200).json({
    success: true,
    message: "Customer deleted successfully",
  });
});
