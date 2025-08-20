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

  // Assume 'family_members' and 'id' (for created_by) are available

  // Step 1: Sanitize input and check for duplicates within the request itself. This part remains the same.
  const familyPhones = family_members
    .map((m) => m.family_member_phone?.trim())
    .filter(Boolean); // Filter out any empty or null phone numbers

  const uniquePhonesInRequest = new Set(familyPhones);
  if (uniquePhonesInRequest.size !== familyPhones.length) {
    res.status(400);
    throw new Error(
      "Duplicate family member phone numbers found in the request."
    );
  }

  // Step 2: Perform a SINGLE database query to find which of these phones already exist.
  const existingCustomers = await CustomerModel.find({
    phone: { $in: familyPhones },
    isDeleted: false,
  }).select("phone");

  // ✅ Step 3: Identify which family members are NEW by filtering out the existing ones. (THE KEY CHANGE)
  const existingPhones = new Set(existingCustomers.map((c) => c.phone));

  const newFamilyMembersToCreate = family_members
    .filter((member) => !existingPhones.has(member.family_member_phone.trim()))
    .map((member) => ({
      full_name: member.family_member_name,
      phone: member.family_member_phone.trim(),
      type: ["Customer"],
      created_by: id,
      // Add any other required fields for a new customer
    }));

  // Step 4: If there are any truly new members, create them in one efficient bulk operation.
  if (newFamilyMembersToCreate.length > 0) {
    if (newFamilyMembersToCreate.map((m) => {
      if(!m.type.includes("Customer")){
        m.type.push("Customer")
      }
    }))
    await CustomerModel.insertMany(newFamilyMembersToCreate);
  } // Update existing interior designers and references to have "Customer" type

 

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
        type: ["Customer"],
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
    if (existedCustomer) {
      // Ensure 'type' is always an array
      if (!Array.isArray(existedCustomer.type)) {
        existedCustomer.type = [existedCustomer.type].filter(Boolean);
      }

      // Add "Interior Designer" role if missing
      if (!existedCustomer.type.includes("Interior Designer")) {
        existedCustomer.type.push("Interior Designer");
        await existedCustomer.save();
      }
    }
    if (!existedCustomer) {
      await CustomerModel.create({
        full_name: interior_designer_name,
        phone: interior_designer_phone,
        type: ["Interior Designer"],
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
    type: ["Customer"],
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
    type,
  } = req.query;

  const query = { isDeleted: false };

  if (name) {
    query.$or = [
      { full_name: { $regex: name, $options: "i" } },
      { phone: { $regex: `^${name}`, $options: "i" } },
    ];
  }

  if (type) {
    query.type = type;
  }

  const sortCriteria = {};
  sortCriteria[sortField || "createdAt"] = parseInt(sortDirection) || -1;

  const pageNumber = parseInt(page) || 1;
  const pagelimit = parseInt(limit) || 10;
  const skip = (pageNumber - 1) * pagelimit;

  const total = await CustomerModel.countDocuments({ isDeleted: false });

  // Define the common pipeline stages to avoid repetition
  const commonStages = [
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
    //  This is the corrected, stricter filter.
    // It only applies when `isOpen` is present and will exclude customers with 0 quotations.
    ...(isOpen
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
  ];

  // --- Main Pipeline to fetch paginated customers ---
  const customersPipeline = [
    ...commonStages,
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
  ];

  // --- Count Pipeline to get the total count of filtered customers ---
  const countPipeline = [...commonStages, { $count: "count" }];

  // Execute both pipelines
  const customers = await CustomerModel.aggregate(customersPipeline);
  const countResult = await CustomerModel.aggregate(countPipeline);
  const count = countResult[0]?.count || 0;

  res.status(200).json({
    success: true,
    message: "All Customers fetched successfully",
    data: customers,
    total, // This is the total count of ALL customers, ignoring filters.
    count, //  This is the count of customers MATCHING your filters.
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
        family_members: 1,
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

  // Step 1: Sanitize input and check for duplicates within the request payload.
  const familyPhones = family_members
    .map((m) => m.family_member_phone?.trim())
    .filter(Boolean); // This removes any empty or null phone numbers

  const uniquePhonesInRequest = new Set(familyPhones);
  if (uniquePhonesInRequest.size !== family_members.length) {
    res.status(400);
    throw new Error(
      "Duplicate family member phone numbers found in the request."
    );
  }

  if (familyPhones.length > 0) {
    // Step 2: Perform a SINGLE database query to find which of these phones already exist.
    const existingCustomers = await CustomerModel.find({
      phone: { $in: familyPhones },
      isDeleted: false,
    }).select("phone");

    // Step 3: Identify which family members are TRULY NEW by filtering out the existing ones.
    const existingPhones = new Set(existingCustomers.map((c) => c.phone));

    const newFamilyMembersToCreate = family_members
      .filter((member) => {
        const trimmedPhone = member.family_member_phone?.trim();
        // Keep the member only if their phone is not in the existing set
        return trimmedPhone && !existingPhones.has(trimmedPhone);
      })
      .map((member) => ({
        full_name: member.family_member_name,
        phone: member.family_member_phone.trim(),
        type: ["Customer"],
        created_by: id,
        // Add any other required fields for a new customer
      }));

    // Step 4: If there are any new members, create them in one efficient bulk operation.
    if (newFamilyMembersToCreate.length > 0) {
      if (
        newFamilyMembersToCreate.map((m) => {
          if (!m.type.includes("Customer")) {
            m.type.push("Customer");
          }
        })
      )
        await CustomerModel.insertMany(newFamilyMembersToCreate);
      console.log(
        `Created ${newFamilyMembersToCreate.length} new family member(s).`
      );
    } else {
      console.log("No new family members to create.");
    }
  }
  //add reference as a customer
  // if (reference_name && reference_phone) {
  //   const doc = await CustomerModel.findOne({
  //     phone: reference_phone.toLowerCase(),
  //     isDeleted: false,
  //   });
  //   const _id = doc._id;

  //   let existedCustomer = await CustomerModel.findOne({
  //     phone: reference_phone.toLowerCase(),
  //     isDeleted: false,
  //     _id: { $ne: _id },
  //   });
  //   if (!existedCustomer ) {
  //     await CustomerModel.create({
  //       full_name: reference_name,
  //       phone: reference_phone,
  //       created_by: id,
  //     });
  //   }
  // }

  if (
    reference_name &&
    reference_phone &&
    reference_phone.trim() !== customer.reference_phone
  ) {
    let existedCustomer = await CustomerModel.findOne({
      phone: reference_phone.toLowerCase(),
      isDeleted: false,
    });
    if(existedCustomer){
      if(!existedCustomer.type.includes("Customer")){
        existedCustomer.type.push("Customer");
        await existedCustomer.save();
      }
    }
    if (!existedCustomer) {
      await CustomerModel.create({
        full_name: reference_name,
        phone: reference_phone,
        type: ["Customer"],
        created_by: id,
      });
    }
  }

  // // ===== Handle Interior Designer =====
  // let updatedTypes = Array.isArray(customer.type)
  //   ? [...customer.type]
  //   : ["Customer"];

  // // Always make sure "Customer" is there
  // if (!updatedTypes.includes("Customer")) {
  //   updatedTypes.push("Customer");
  // }
  // if (
  //   interior_designer_name &&
  //   interior_designer_phone &&
  //   interior_designer_phone.trim() !== customer.interior_designer_phone
  // ) {
  //   let existedCustomer = await CustomerModel.findOne({
  //     phone: interior_designer_phone.toLowerCase(),
  //     isDeleted: false,
  //   });

  //   console.log("Existing customer", existedCustomer);
  //   if (existedCustomer) {
  //     // Ensure 'type' is always an array
  //     if (!Array.isArray(existedCustomer.type)) {
  //       existedCustomer.type = [existedCustomer.type].filter(Boolean);
  //     }

  //     // Add "Interior Designer" role if missing
  //     console.log("existedCustomer.type", existedCustomer.type);
  //     if (!existedCustomer.type.includes("Interior Designer")) {
  //       existedCustomer.type.push("Interior Designer");
  //       await existedCustomer.save();
  //       console.log("existedCustomer after save", existedCustomer);
  //     }
  //   }
  //   if (!existedCustomer) {
  //     await CustomerModel.create({
  //       full_name: interior_designer_name,
  //       phone: interior_designer_phone,
  //       type: ["Interior Designer"],
  //       created_by: id,
  //     });
  //   }
  // }

  let updatedTypes;

  console.log("interior_designer_phone", interior_designer_phone);
  console.log(
    "customer.interior_designer_phone",
    customer.interior_designer_phone
  );
  if (
    interior_designer_name &&
    interior_designer_phone
    &&interior_designer_phone.trim() !== customer.interior_designer_phone

  ) {
    // updatedTypes = Array.isArray(customer.type)
    //   ? [...customer.type]
    //   : ["Customer"];
    // console.log("updatedTypes", updatedTypes);

    // if (!updatedTypes.includes("Interior Designer")) {
    //   updatedTypes.push("Interior Designer");
    // }

    let existedCustomer = await CustomerModel.findOne({
      phone: interior_designer_phone.trim(),
      isDeleted: false,
    });

    if (existedCustomer) {
      if (!Array.isArray(existedCustomer.type)) {
        existedCustomer.type = [existedCustomer.type].filter(Boolean);
      }
      if (!existedCustomer.type.includes("Interior Designer")) {
        existedCustomer.type.push("Interior Designer");
        await existedCustomer.save();
      }
    } else {
      await CustomerModel.create({
        full_name: interior_designer_name.trim(),
        phone: interior_designer_phone.trim(),
        type: ["Interior Designer"],
        created_by: id,
      });
    }
  } else {
    // If no interior designer info is provided, remove the "Interior Designer" type
    // if it exists, otherwise keep the existing types.
    updatedTypes = Array.isArray(customer.type)
      ? customer.type.filter((type) => type !== "Interior Designer")
      : ["Customer"];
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
      type: updatedTypes,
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
