//Packages
import asyncHandler from "express-async-handler";
import mongoose from "mongoose";
//Helpers
import { hashPassword } from "../helper/passwordHelper.js";
//Models
import CustomerModel from "../models/customer.model.js";
import QuotationModel from "../models/quotation.model.js";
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

// export const addCustomer = asyncHandler(async (req, res) => {
//   const { id } = req.user; // employee ID (created_by)
//   let {
//     full_name,
//     email,
//     phone,
//     password,
//     address = [], // expecting array of address objects
//     age,
//     reference_name,
//     reference_phone,
//     alternate_phone,
//     interior_designer_name,
//     interior_designer_phone,
//     family_members = [],
//     isSameAddress,
//   } = req.body;

//   // ===== Check for existing email =====
//   if (email && email.trim() !== "") {
//     const existedCustomer = await CustomerModel.findOne({
//       email: email.toLowerCase(),
//       isDeleted: false,
//     });
//     if (existedCustomer) {
//       res.status(400);
//       throw new Error("Customer already exists with this email");
//     }
//   }

//   // ===== Check for existing phone =====
//   if (phone && phone.trim() !== "") {
//     const existedCustomer = await CustomerModel.findOne({
//       phone: phone.trim(),
//       isDeleted: false,
//     });
//     if (existedCustomer) {
//       res.status(400);
//       throw new Error("Customer already exists with this phone number");
//     }
//   }

//   // ===== Filter family members with at least one field filled =====
//   if (family_members) {
//     family_members = family_members.filter(
//       (member) =>
//         member.family_member_name?.trim() && member.family_member_phone?.trim()
//     );
//   }

//   // Assume 'family_members' and 'id' (for created_by) are available

//   // Step 1: Sanitize input and check for duplicates within the request itself. This part remains the same.
//   const familyPhones = family_members
//     .map((m) => m.family_member_phone?.trim())
//     .filter(Boolean); // Filter out any empty or null phone numbers

//   const uniquePhonesInRequest = new Set(familyPhones);
//   if (uniquePhonesInRequest.size !== familyPhones.length) {
//     res.status(400);
//     throw new Error(
//       "Duplicate family member phone numbers found in the request."
//     );
//   }

//   // Step 2: Perform a SINGLE database query to find which of these phones already exist.
//   const existingCustomers = await CustomerModel.find({
//     phone: { $in: familyPhones },
//     isDeleted: false,
//   }).select("phone");

//   // ✅ Step 3: Identify which family members are NEW by filtering out the existing ones. (THE KEY CHANGE)
//   const existingPhones = new Set(existingCustomers.map((c) => c.phone));

//   const newFamilyMembersToCreate = family_members
//     .filter((member) => !existingPhones.has(member.family_member_phone.trim()))
//     .map((member) => ({
//       full_name: member.family_member_name,
//       phone: member.family_member_phone.trim(),
//       type: ["Customer"],
//       created_by: id,
//       // Add any other required fields for a new customer
//     }));

//   // Step 4: If there are any truly new members, create them in one efficient bulk operation.
//   if (newFamilyMembersToCreate.length > 0) {
//     if (newFamilyMembersToCreate.map((m) => {
//       if(!m.type.includes("Customer")){
//         m.type.push("Customer")
//       }
//     }))
//     await CustomerModel.insertMany(newFamilyMembersToCreate);
//   } // Update existing interior designers and references to have "Customer" type

//   //add reference as a customer
//   let reference_id = null;
//   if (reference_name && reference_phone) {
//     let existedCustomer = await CustomerModel.findOne({
//       phone: reference_phone.toLowerCase(),
//       isDeleted: false,
//     });
//     if (!existedCustomer) {
//       await CustomerModel.create({
//         full_name: reference_name,
//         phone: reference_phone,
//         type: ["Customer"],
//         created_by: id,
//       });

//     }
//   }

//   //add interior designer as a customer
//   if (interior_designer_name && interior_designer_phone) {
//     let existedCustomer = await CustomerModel.findOne({
//       phone: interior_designer_phone.toLowerCase(),
//       isDeleted: false,
//     });
//     if (existedCustomer) {
//       // Ensure 'type' is always an array
//       if (!Array.isArray(existedCustomer.type)) {
//         existedCustomer.type = [existedCustomer.type].filter(Boolean);
//       }

//       // Add "Interior Designer" role if missing
//       if (!existedCustomer.type.includes("Interior Designer")) {
//         existedCustomer.type.push("Interior Designer");
//         await existedCustomer.save();
//       }
//     }
//     if (!existedCustomer) {
//       await CustomerModel.create({
//         full_name: interior_designer_name,
//         phone: interior_designer_phone,
//         type: ["Interior Designer"],
//         created_by: id,
//       });
//     }
//   }

//   // ===== Ensure address is an array of valid objects =====
//   if (address) {
//     if (!Array.isArray(address)) {
//       address = [address]; // wrap single object into array
//     }
//     address = address.filter(
//       (addr) =>
//         addr.address_type?.trim() ||
//         addr.street_address?.trim() ||
//         addr.city?.trim()
//     );
//   }

//   // ===== Hash password (use provided or default) =====
//   const hashedPassword = await hashPassword(password || "123456");

//   // ===== Create customer =====
//   let newCustomer = await CustomerModel.create({
//     full_name: full_name?.trim(),
//     email: email?.trim().toLowerCase() || null,
//     phone: phone?.trim() || null,
//     password: hashedPassword,
//     address,
//     isSameAddress,
//     age: age || null,
//     type: ["Customer"],
//     reference_name: reference_name?.trim() || null,
//     reference_phone: reference_phone || null,
//     alternate_phone: alternate_phone || null,
//     interior_designer_name: interior_designer_name?.trim() || null,
//     interior_designer_phone: interior_designer_phone || null,
//     family_members,
//     created_by: id,
//   });

//   if (!newCustomer) {
//     res.status(400);
//     throw new Error("Failed to add customer");
//   }

//   // ===== Remove password in response =====
//   newCustomer = await CustomerModel.findById(newCustomer._id).select(
//     "-password"
//   );

//   res.status(201).json({
//     success: true,
//     message: "Customer added successfully",
//     data: newCustomer,
//   });
// });

export const addCustomer = asyncHandler(async (req, res) => {
  const { id: created_by_id } = req.user; // Employee ID from authenticated user

  let {
    full_name,
    email,
    phone,
    password,
    address = [],
    isSameAddress,
    age,
    reference_name, // Comes in as a String
    reference_phone,
    alternate_phone,
    interior_designer_name, // Comes in as a String
    interior_designer_phone,
    family_members = [], // Array of objects with String names
  } = req.body;

  // ===== 0. Check for duplicate phones inside the request itself =====
  const requestPhones = [];
  if (phone) requestPhones.push(String(phone).trim());
  if (reference_phone) requestPhones.push(String(reference_phone).trim());
  if (interior_designer_phone)
    requestPhones.push(String(interior_designer_phone).trim());
  family_members.forEach((m) => {
    if (m.family_member_phone)
      requestPhones.push(String(m.family_member_phone).trim());
  });

  const uniquePhones = new Set(requestPhones);
  if (uniquePhones.size !== requestPhones.length) {
    res.status(400);
    throw new Error(
      "Duplicate phone numbers found in request (customer, reference, interior designer, or family members must all be unique)."
    );
  }

  // ===== 1. Validate Main Customer's Phone and Email (No change in this part) =====
  if (email?.trim()) {
    const existingByEmail = await CustomerModel.findOne({
      email: email.toLowerCase(),
      isDeleted: false,
    });
    if (existingByEmail) {
      res.status(400);
      throw new Error("A customer with this email already exists.");
    }
  }

  if (phone?.trim()) {
    const existingByPhone = await CustomerModel.findOne({
      phone: String(phone).trim(),
      isDeleted: false,
    });
    if (existingByPhone) {
      res.status(400);
      throw new Error("A customer with this phone number already exists.");
    }
  }

  //check reference phone in db

  if (reference_phone?.trim()) {
    const existingReference = await CustomerModel.findOne({
      phone: String(reference_phone).trim(),
      isDeleted: false,
    });

    if (existingReference &&
      existingReference.full_name.trim().toLowerCase() !== reference_name.trim().toLowerCase()
    ) {
      res.status(400);
      throw new Error(
        "In Reference already a customer with this phone number exists . So you can't add this reference."
      );
    }
    let id = existingReference?._id;

    const newExistingReference = await CustomerModel.findOne({
      phone: String(reference_phone).trim(),
      isDeleted: false,
      _id: { $ne: id },
    });
    if (newExistingReference) {
      res.status(400);
      throw new Error(
        "In Reference already a customer with this phone number exists . So you can't add this reference."
      );
    }
  }

  //check interior designer phone in db
  if (interior_designer_phone?.trim()) {
    const existingInteriorDesigner = await CustomerModel.findOne({
      phone: String(interior_designer_phone).trim(),
      isDeleted: false,
    });
   
    if (existingInteriorDesigner &&
      existingInteriorDesigner.full_name.trim().toLowerCase() !==
      interior_designer_name.trim().toLowerCase()
    ) {
      res.status(400);
      throw new Error(
        "In Interior Designer already a customer with this phone number exists . So you can't add this interior designer."
      );
    }
    let id = existingInteriorDesigner?._id;
    const newExistingInteriorDesigner = await CustomerModel.findOne({
      phone: String(interior_designer_phone).trim(),
      isDeleted: false,
      _id: { $ne: id },
    });
    if (newExistingInteriorDesigner) {
      res.status(400);
      throw new Error(
        "In Interior Designer already a customer with this phone number exists . So you can't add this interior designer."
      );
    }
  }

  //check family member phone in db

  for (const member of family_members) {
    if (member.family_member_phone?.trim()) {
      const existingFamilyMember = await CustomerModel.findOne({
        phone: String(member.family_member_phone).trim(),
        isDeleted: false,
      });
      if (existingFamilyMember &&
        existingFamilyMember.full_name.trim().toLowerCase() !==
        member.family_member_name.trim().toLowerCase()
      ) {
        res.status(400);
        throw new Error(
          "In Family Member already a customer with this phone number exists . So you can't add this family member."
        );
      }
      let id = existingFamilyMember?._id;
      const newExistingFamilyMember = await CustomerModel.findOne({
        phone: String(member.family_member_phone).trim(),
        isDeleted: false,
        _id: { $ne: id },
      });
      if (newExistingFamilyMember) {
        res.status(400);
        throw new Error(
          "In Family Member already a customer with this phone number exists . So you can't add this family member."
        );
      }
    }
  }

  // ===== 2. Process and Consolidate Related Contacts =====
  const existingCustomersByPhone = new Map();
  const allRelatedPhones = new Set();
  if (reference_phone) allRelatedPhones.add(String(reference_phone).trim());
  if (interior_designer_phone)
    allRelatedPhones.add(String(interior_designer_phone).trim());

  const validFamilyMembers = family_members.filter(
    (member) =>
      member.family_member_name?.trim() && member.family_member_phone?.trim()
  );
  validFamilyMembers.forEach((member) =>
    allRelatedPhones.add(String(member.family_member_phone).trim())
  );

  if (allRelatedPhones.size > 0) {
    const foundCustomers = await CustomerModel.find({
      phone: { $in: Array.from(allRelatedPhones) },
      isDeleted: false,
    });
    foundCustomers.forEach((customer) =>
      existingCustomersByPhone.set(customer.phone, customer)
    );
  }

  // ===== 3. LOGIC FOR REFERENCE =====
  // This variable will hold the final ObjectId for the reference.
  let referenceId = null;
  if (reference_name && reference_phone) {
    const phoneStr = String(reference_phone).trim();
    // Step 3a: Check if a customer exists with this phone number.
    let referenceCustomer = existingCustomersByPhone.get(phoneStr);

    // Step 3b: If the customer does NOT exist, create one.
    if (!referenceCustomer) {
      referenceCustomer = await CustomerModel.create({
        full_name: reference_name.trim(), // Use the string name from the request
        phone: phoneStr,
        type: ["Customer"],
        created_by: created_by_id,
      });
    }
    // Step 3c: Store the ObjectId (either from the existing or new customer).
    referenceId = referenceCustomer._id;
  }

  // ===== 4. LOGIC FOR INTERIOR DESIGNER =====
  // This variable will hold the final ObjectId for the designer.
  let interiorDesignerId = null;
  if (interior_designer_name && interior_designer_phone) {
    const phoneStr = String(interior_designer_phone).trim();
    // Step 4a: Check if a customer exists with this phone number.
    let designerCustomer = existingCustomersByPhone.get(phoneStr);

    if (designerCustomer) {
      if (!designerCustomer.type.includes("Interior Designer")) {
        designerCustomer.type.push("Interior Designer");
        await designerCustomer.save();
      }
    } else {
      // Step 4b: If the customer does NOT exist, create one.
      designerCustomer = await CustomerModel.create({
        full_name: interior_designer_name.trim(), // Use the string name from the request
        phone: phoneStr,
        type: ["Interior Designer"],
        created_by: created_by_id,
      });
    }
    // Step 4c: Store the ObjectId.
    interiorDesignerId = designerCustomer._id;
  }

  // ===== 5. LOGIC FOR FAMILY MEMBERS =====
  const newFamilyMembersToCreate = validFamilyMembers
    .filter(
      (member) =>
        !existingCustomersByPhone.has(String(member.family_member_phone).trim())
    )
    .map((member) => ({
      full_name: member.family_member_name.trim(),
      phone: String(member.family_member_phone).trim(),
      type: ["Customer"],
      created_by: created_by_id,
    }));

  if (newFamilyMembersToCreate.length > 0) {
    const createdMembers = await CustomerModel.insertMany(
      newFamilyMembersToCreate
    );
    createdMembers.forEach((user) =>
      existingCustomersByPhone.set(user.phone, user)
    );
  }

  // Create the final array with ObjectIds to be stored in the database.
  const familyMembersForDB = validFamilyMembers
    .map((member) => {
      const customerDoc = existingCustomersByPhone.get(
        String(member.family_member_phone).trim()
      );
      return {
        family_member_name: customerDoc ? customerDoc._id : null, // Store the ObjectId
        // family_member_phone: String(member.family_member_phone).trim(),
      };
    })
    .filter((member) => member.family_member_name);

  // ===== 6. Create the Main Customer Document =====
  const hashedPassword = await hashPassword(password || "123456");
  const validAddress = Array.isArray(address)
    ? address.filter(
        (addr) =>
          addr.address_type?.trim() ||
          addr.street_address?.trim() ||
          addr.city?.trim()
      )
    : [];

  let newCustomer = await CustomerModel.create({
    full_name: full_name?.trim(),
    email: email?.trim().toLowerCase() || null,
    phone: phone?.trim() || null,
    password: hashedPassword,
    address: validAddress,
    isSameAddress,
    age: age || null,
    type: ["Customer"],
    alternate_phone: alternate_phone || null,
    created_by: created_by_id,

    // ** Here we use the ObjectIds we prepared earlier **
    reference_name: referenceId, // Storing the ID, not the string name
    // reference_phone: reference_phone?String(reference_phone).trim() : null,
    interior_designer_name: interiorDesignerId, // Storing the ID, not the string name
    // interior_designer_phone: interior_designer_phone?String(interior_designer_phone).trim() : null,
    family_members: familyMembersForDB, // Storing the array with IDs
  });

  if (!newCustomer) {
    res.status(400);
    throw new Error("Failed to add customer. Please check your input.");
  }

  // ===== 7. Respond to the Client =====
  let customerData = await CustomerModel.findById(newCustomer._id)
    .select("-password")
    .populate("reference_name", "full_name phone") // show name & phone
    .populate("interior_designer_name", "full_name phone")
    .populate("family_members.family_member_name", "full_name phone");

  // Convert to plain JS object
  customerData = customerData.toObject();

  // Flatten reference
  const formattedCustomer = {
    ...customerData,
    reference_name: customerData.reference_name?.full_name || null,
    reference_phone: customerData.reference_name?.phone || null,
    interior_designer_name:
      customerData.interior_designer_name?.full_name || null,
    interior_designer_phone: customerData.interior_designer_name?.phone || null,
    family_members: (customerData.family_members || []).map((fm) => ({
      family_member_name: fm.family_member_name?.full_name || null,
      family_member_phone: fm.family_member_name?.phone || null,
    })),
  };

  res.status(201).json({
    success: true,
    message: "Customer added successfully",
    data: formattedCustomer,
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
      $lookup: {
        from: "customers",
        localField: "reference_name", // field in customer
        foreignField: "_id", // target in customers
        as: "reference",
      },
    },
    {
      $unwind: {
        path: "$reference",
        preserveNullAndEmptyArrays: true, // keep even if no reference exists
      },
    },
    {
      $project: {
        _id: 1,
        full_name: 1,
        type: 1,
        email: 1,
        phone: 1,
        age: 1,
        alternate_phone: 1,
        reference_name: "$reference.full_name",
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

  // const customer = await CustomerModel.aggregate([
  //   {
  //     $match: query,
  //   },
  //   {
  //     $lookup: {
  //       from: "quotations", // actual MongoDB collection name
  //       let: { customerId: "$_id" },
  //       pipeline: [
  //         {
  //           $match: {
  //             $expr: { $eq: ["$customer_id", "$$customerId"] },
  //             isDeleted: false,
  //           },
  //         },
  //       ],
  //       as: "quotation",
  //     },
  //   },

  //   {
  //     $addFields: {
  //       openQuotation: { $size: "$quotation" },
  //     },
  //   },
  //   {
  //     $project: {
  //       _id: 1,
  //       full_name: 1,
  //       phone: 1,
  //       reference_name: 1,
  //       address: 1,
  //       family_members: 1,
  //       isSameAddress: 1,
  //       openQuotation: 1,
  //     },
  //   },
  //   {
  //     $limit: limit,
  //   },
  // ]);

  const customer = await CustomerModel.aggregate([
    {
      $match: query,
    },

    // Lookup quotations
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

    // Lookup reference_name
    {
      $lookup: {
        from: "customers", // assuming reference_name points to Customer
        localField: "reference_name",
        foreignField: "_id",
        as: "reference",
      },
    },
    {
      $unwind: {
        path: "$reference",
        preserveNullAndEmptyArrays: true,
      },
    },

    // Lookup interior_designer_name
    {
      $lookup: {
        from: "customers", // assuming interior_designer_name also points to Customer
        localField: "interior_designer_name",
        foreignField: "_id",
        as: "interior_designer",
      },
    },
    {
      $unwind: {
        path: "$interior_designer",
        preserveNullAndEmptyArrays: true,
      },
    },

    // Lookup family members (array of objects -> family_member_name is ObjectId)
    {
      $lookup: {
        from: "customers",
        localField: "family_members.family_member_name",
        foreignField: "_id",
        as: "family_members_details",
      },
    },
    // Merge family_members with details
    {
      $addFields: {
        family_members: {
          $map: {
            input: "$family_members",
            as: "fm",
            in: {
              _id: "$$fm._id",
              relation: "$$fm.relation",
              family_member_name: {
                $let: {
                  vars: {
                    match: {
                      $arrayElemAt: [
                        {
                          $filter: {
                            input: "$family_members_details",
                            cond: {
                              $eq: ["$$this._id", "$$fm.family_member_name"],
                            },
                          },
                        },
                        0,
                      ],
                    },
                  },
                  in: "$$match.full_name",
                },
              },
              family_member_phone: {
                $let: {
                  vars: {
                    match: {
                      $arrayElemAt: [
                        {
                          $filter: {
                            input: "$family_members_details",
                            cond: {
                              $eq: ["$$this._id", "$$fm.family_member_name"],
                            },
                          },
                        },
                        0,
                      ],
                    },
                  },
                  in: "$$match.phone",
                },
              },
            },
          },
        },
      },
    },

    // Add fields
    {
      $addFields: {
        openQuotation: { $size: "$quotation" },
        reference_name: "$reference.full_name",
        reference_phone: "$reference.phone",
        interior_designer_name: "$interior_designer.full_name",
        interior_designer_phone: "$interior_designer.phone",
      },
    },

    // Final projection
    {
      $project: {
        _id: 1,
        full_name: 1,
        phone: 1,
        address: 1,
        isSameAddress: 1,
        openQuotation: 1,
        reference_name: 1,
        reference_phone: 1,
        interior_designer_name: 1,
        interior_designer_phone: 1,
        family_members: 1,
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
  // const customer = await CustomerModel.findOne({
  //   _id: id,
  //   isDeleted: false,
  // }).select("-password");

  const customer = await CustomerModel.aggregate([
    {
      $match: { _id: new mongoose.Types.ObjectId(id), isDeleted: false },
    },
    {
      $lookup: {
        from: "customers", // assuming reference_name points to Customer
        localField: "reference_name",
        foreignField: "_id",
        as: "reference",
      },
    },
    {
      $unwind: {
        path: "$reference",
        preserveNullAndEmptyArrays: true,
      },
    },
    {
      $lookup: {
        from: "customers", // assuming interior_designer_name also points to Customer
        localField: "interior_designer_name",
        foreignField: "_id",
        as: "interior_designer",
      },
    },
    {
      $unwind: {
        path: "$interior_designer",
        preserveNullAndEmptyArrays: true,
      },
    },
    {
      $lookup: {
        from: "customers",
        localField: "family_members.family_member_name",
        foreignField: "_id",
        as: "family_members_details",
      },
    },
    {
      $addFields: {
        family_members: {
          $map: {
            input: "$family_members",
            as: "fm",
            in: {
              _id: "$$fm._id",
              relation: "$$fm.relation",
              family_member_name: {
                $let: {
                  vars: {
                    match: {
                      $arrayElemAt: [
                        {
                          $filter: {
                            input: "$family_members_details",
                            cond: {
                              $eq: ["$$this._id", "$$fm.family_member_name"],
                            },
                          },
                        },
                        0,
                      ],
                    },
                  },
                  in: "$$match.full_name",
                },
              },
              family_member_phone: {
                $let: {
                  vars: {
                    match: {
                      $arrayElemAt: [
                        {
                          $filter: {
                            input: "$family_members_details",
                            cond: {
                              $eq: ["$$this._id", "$$fm.family_member_name"],
                            },
                          },
                        },
                        0,
                      ],
                    },
                  },
                  in: "$$match.phone",
                },
              },
            },
          },
        },
      },
    },
    {
      $addFields: {
        reference_name: "$reference.full_name",
        reference_phone: "$reference.phone",
        interior_designer_name: "$interior_designer.full_name",
        interior_designer_phone: "$interior_designer.phone",
      },
    },
    {
      $project: {
        _id: 1,
        full_name: 1,
        age: 1,
        phone: 1,
        address: 1,
        isSameAddress: 1,
        openQuotation: 1,
        reference_name: 1,
        reference_phone: 1,
        interior_designer_name: 1,
        interior_designer_phone: 1,
        family_members: 1,
      },
    },
  ]);

  if (!customer || customer.length === 0) {
    res.status(400);
    throw new Error("Customer not found");
  }
  res.status(200).json({
    success: true,
    message: "Customer fetched successfully",
    data: customer[0],
  });
});
/**
 * @desc update customer
 * @route PUT /api/v1/customer/update/:id
 * @access Private
 */

// export const updateCustomer = asyncHandler(async (req, res) => {
//   const { id } = req.params;
//   let {
//     full_name,
//     email,
//     phone,
//     password,
//     address = [], // expecting array of address objects
//     isSameAddress,
//     age,
//     reference_name,
//     reference_phone,
//     alternate_phone,
//     interior_designer_name,
//     interior_designer_phone,
//     family_members = [],
//   } = req.body;

//   const customer = await CustomerModel.findOne({ _id: id, isDeleted: false });
//   if (!customer) {
//     res.status(400);
//     throw new Error("Customer not found");
//   }

//   // ===== Check for existing email =====
//   if (email && email.trim() !== "") {
//     const existedEmail = await CustomerModel.find({
//       email: email.toLowerCase(),
//       isDeleted: false,
//       _id: { $ne: id },
//     });
//     if (existedEmail.length > 0) {
//       res.status(400);
//       throw new Error("Customer already exists with this email");
//     }
//   }

//   // ===== Check for existing phone =====
//   if (phone && phone.trim() !== "") {
//     const existedPhone = await CustomerModel.find({
//       phone: phone.trim(),
//       isDeleted: false,
//       _id: { $ne: id },
//     });
//     if (existedPhone.length > 0) {
//       res.status(400);
//       throw new Error("Customer already exists with this phone number");
//     }
//   }

//   // ===== Filter family members with at least one field filled =====
//   if (family_members) {
//     family_members = family_members.filter(
//       (member) =>
//         member.family_member_name?.trim() || member.family_member_phone?.trim()
//     );
//   }

//   // Step 1: Sanitize input and check for duplicates within the request payload.
//   const familyPhones = family_members
//     .map((m) => m.family_member_phone?.trim())
//     .filter(Boolean); // This removes any empty or null phone numbers

//   const uniquePhonesInRequest = new Set(familyPhones);
//   if (uniquePhonesInRequest.size !== family_members.length) {
//     res.status(400);
//     throw new Error(
//       "Duplicate family member phone numbers found in the request."
//     );
//   }

//   if (familyPhones.length > 0) {
//     // Step 2: Perform a SINGLE database query to find which of these phones already exist.
//     const existingCustomers = await CustomerModel.find({
//       phone: { $in: familyPhones },
//       isDeleted: false,
//     }).select("phone");

//     // Step 3: Identify which family members are TRULY NEW by filtering out the existing ones.
//     const existingPhones = new Set(existingCustomers.map((c) => c.phone));

//     const newFamilyMembersToCreate = family_members
//       .filter((member) => {
//         const trimmedPhone = member.family_member_phone?.trim();
//         // Keep the member only if their phone is not in the existing set
//         return trimmedPhone && !existingPhones.has(trimmedPhone);
//       })
//       .map((member) => ({
//         full_name: member.family_member_name,
//         phone: member.family_member_phone.trim(),
//         type: ["Customer"],
//         created_by: id,
//         // Add any other required fields for a new customer
//       }));

//     // Step 4: If there are any new members, create them in one efficient bulk operation.
//     if (newFamilyMembersToCreate.length > 0) {
//       if (
//         newFamilyMembersToCreate.map((m) => {
//           if (!m.type.includes("Customer")) {
//             m.type.push("Customer");
//           }
//         })
//       )
//         await CustomerModel.insertMany(newFamilyMembersToCreate);
//       console.log(
//         `Created ${newFamilyMembersToCreate.length} new family member(s).`
//       );
//     } else {
//       console.log("No new family members to create.");
//     }
//   }
//   //add reference as a customer
//   // if (reference_name && reference_phone) {
//   //   const doc = await CustomerModel.findOne({
//   //     phone: reference_phone.toLowerCase(),
//   //     isDeleted: false,
//   //   });
//   //   const _id = doc._id;

//   //   let existedCustomer = await CustomerModel.findOne({
//   //     phone: reference_phone.toLowerCase(),
//   //     isDeleted: false,
//   //     _id: { $ne: _id },
//   //   });
//   //   if (!existedCustomer ) {
//   //     await CustomerModel.create({
//   //       full_name: reference_name,
//   //       phone: reference_phone,
//   //       created_by: id,
//   //     });
//   //   }
//   // }

//   if (
//     reference_name &&
//     reference_phone &&
//     reference_phone.trim() !== customer.reference_phone
//   ) {
//     let existedCustomer = await CustomerModel.findOne({
//       phone: reference_phone.toLowerCase(),
//       isDeleted: false,
//     });
//     if(existedCustomer){
//       if(!existedCustomer.type.includes("Customer")){
//         existedCustomer.type.push("Customer");
//         await existedCustomer.save();
//       }
//     }
//     if (!existedCustomer) {
//       await CustomerModel.create({
//         full_name: reference_name,
//         phone: reference_phone,
//         type: ["Customer"],
//         created_by: id,
//       });
//     }
//   }

//   // // ===== Handle Interior Designer =====
//   // let updatedTypes = Array.isArray(customer.type)
//   //   ? [...customer.type]
//   //   : ["Customer"];

//   // // Always make sure "Customer" is there
//   // if (!updatedTypes.includes("Customer")) {
//   //   updatedTypes.push("Customer");
//   // }
//   // if (
//   //   interior_designer_name &&
//   //   interior_designer_phone &&
//   //   interior_designer_phone.trim() !== customer.interior_designer_phone
//   // ) {
//   //   let existedCustomer = await CustomerModel.findOne({
//   //     phone: interior_designer_phone.toLowerCase(),
//   //     isDeleted: false,
//   //   });

//   //   console.log("Existing customer", existedCustomer);
//   //   if (existedCustomer) {
//   //     // Ensure 'type' is always an array
//   //     if (!Array.isArray(existedCustomer.type)) {
//   //       existedCustomer.type = [existedCustomer.type].filter(Boolean);
//   //     }

//   //     // Add "Interior Designer" role if missing
//   //     console.log("existedCustomer.type", existedCustomer.type);
//   //     if (!existedCustomer.type.includes("Interior Designer")) {
//   //       existedCustomer.type.push("Interior Designer");
//   //       await existedCustomer.save();
//   //       console.log("existedCustomer after save", existedCustomer);
//   //     }
//   //   }
//   //   if (!existedCustomer) {
//   //     await CustomerModel.create({
//   //       full_name: interior_designer_name,
//   //       phone: interior_designer_phone,
//   //       type: ["Interior Designer"],
//   //       created_by: id,
//   //     });
//   //   }
//   // }

//   let updatedTypes;

//   if (
//     interior_designer_name &&
//     interior_designer_phone
//     &&interior_designer_phone.trim() !== customer.interior_designer_phone

//   ) {

//     let existedCustomer = await CustomerModel.findOne({
//       phone: interior_designer_phone.trim(),
//       isDeleted: false,
//     });

//     if (existedCustomer) {
//       if (!Array.isArray(existedCustomer.type)) {
//         existedCustomer.type = [existedCustomer.type].filter(Boolean);
//       }
//       if (!existedCustomer.type.includes("Interior Designer")) {
//         existedCustomer.type.push("Interior Designer");
//         await existedCustomer.save();
//       }
//     } else {
//       await CustomerModel.create({
//         full_name: interior_designer_name.trim(),
//         phone: interior_designer_phone.trim(),
//         type: ["Interior Designer"],
//         created_by: id,
//       });
//     }
//   } else {
//     // If no interior designer info is provided, remove the "Interior Designer" type
//     // if it exists, otherwise keep the existing types.
//     updatedTypes = Array.isArray(customer.type)
//       ? customer.type.filter((type) => type !== "Interior Designer")
//       : ["Customer"];
//   }

//   // ===== Ensure address is an array of valid objects =====
//   if (address) {
//     if (!Array.isArray(address)) {
//       address = [address]; // wrap single object into array
//     }
//     address = address.filter(
//       (addr) =>
//         addr.address_type?.trim() ||
//         addr.street_address?.trim() ||
//         addr.city?.trim()
//     );
//   }

//   const updatedCustomer = await CustomerModel.findByIdAndUpdate(
//     id,
//     {
//       full_name: full_name?.trim(),
//       email: email?.trim().toLowerCase() || null,
//       phone: phone?.trim() || null,
//       type: updatedTypes,
//       address,
//       isSameAddress,
//       age: age || null,
//       reference_name: reference_name?.trim() || null,
//       reference_phone: reference_phone || null,
//       alternate_phone: alternate_phone || null,
//       interior_designer_name: interior_designer_name?.trim() || null,
//       interior_designer_phone: interior_designer_phone || null,
//       family_members,
//     },
//     { new: true }
//   );
//   if (!updatedCustomer) {
//     res.status(400);
//     throw new Error("Failed to update customer");
//   }
//   res.status(200).json({
//     success: true,
//     message: "Customer updated successfully",
//     data: updatedCustomer,
//   });
// });

export const updateCustomer = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const {
    full_name,
    email,
    phone,
    address,
    isSameAddress,
    age,
    reference_name,
    reference_phone,
    alternate_phone,
    interior_designer_name,
    interior_designer_phone,
    family_members,
  } = req.body;

  // ===== 0. Check for duplicate phones inside the request itself =====
  const requestPhones = [];
  if (phone) requestPhones.push(phone.trim());
  if (reference_phone) requestPhones.push(reference_phone.trim());
  if (interior_designer_phone)
    requestPhones.push(interior_designer_phone.trim());
  if (Array.isArray(family_members)) {
    family_members.forEach((m) => {
      if (m.family_member_phone)
        requestPhones.push(m.family_member_phone.trim());
    });
  }

  const uniquePhones = new Set(requestPhones);
  if (uniquePhones.size !== requestPhones.length) {
    res.status(400);
    throw new Error(
      "Duplicate phone numbers found in request (customer, reference, interior designer, or family members must all be unique)."
    );
  }

  // ===== 1. Find the customer to update =====
  const customer = await CustomerModel.findOne({ _id: id, isDeleted: false });
  if (!customer) {
    res.status(404);
    throw new Error("Customer not found");
  }

  // ===== 2. Validate uniqueness for new email or phone =====
  if (email) {
    const existingByEmail = await CustomerModel.findOne({
      email: email.toLowerCase(),
      isDeleted: false,
      _id: { $ne: id },
    });
    if (existingByEmail) {
      res.status(400);
      throw new Error("Another customer already exists with this email.");
    }
  }

  if (phone) {
    const existingByPhone = await CustomerModel.findOne({
      phone: phone.trim(),
      isDeleted: false,
      _id: { $ne: id },
    });
    if (existingByPhone) {
      res.status(400);
      throw new Error(
        "Another customer already exists with this phone number."
      );
    }
  }

  // Check reference phone in db
  if (reference_phone) {
    const existingReference = await CustomerModel.findOne({
      phone: reference_phone.trim(),
      isDeleted: false,
    });

    if (
      existingReference && existingReference.full_name.trim().toLowerCase() !==
      String(reference_name).trim().toLowerCase()
    ) {
      res.status(400);
      throw new Error(
        "Reference name does not match the existing customer's name with this phone number."
      );
    }

    let id = existingReference?._id;
    if (id) {
      const existingRef = await CustomerModel.findOne({
        phone: reference_phone.trim(),
        isDeleted: false,
        _id: { $ne: id },
      });
      if (existingRef) {
        res.status(400);
        throw new Error(
          "Another customer already exists with this reference phone number."
        );
      }
    }
  }

  // Check interior designer phone in db
  if (interior_designer_phone) {
    const existingInteriorDesigner = await CustomerModel.findOne({
      phone: interior_designer_phone.trim(),
      isDeleted: false,
    });

    if (
      existingInteriorDesigner && existingInteriorDesigner.full_name
        .trim()
        .toLowerCase() !== String(interior_designer_name).trim().toLowerCase()
    ) {
      res.status(400);
      throw new Error(
        "Interior designer name does not match the existing customer's name with this phone number."
      );
    }
    let id = existingInteriorDesigner?._id;
    if (id) {
      const existingDesigner = await CustomerModel.findOne({
        phone: interior_designer_phone.trim(),
        isDeleted: false,
        _id: { $ne: id },
      });
      if (existingDesigner) {
        res.status(400);
        throw new Error(
          "Another customer already exists with this interior designer phone number."
        );
      }
    }
  }

  // Check family member phones in db
  if (Array.isArray(family_members)) {
    for (const member of family_members) {
      if (member.family_member_phone) {
        const existingFamilyMember = await CustomerModel.findOne({
          phone: member.family_member_phone.trim(),
          isDeleted: false,
        });
        if (
          existingFamilyMember && existingFamilyMember.full_name
            .trim()
            .toLowerCase() !==
          String(member.family_member_name).trim().toLowerCase()
        ) {
          res.status(400);
          throw new Error(
            "Family member name does not match the existing customer's name with this phone number."
          );
        }
        let id = existingFamilyMember?._id;
        if (id) {
          const existingMember = await CustomerModel.findOne({
            phone: member.family_member_phone.trim(),
            isDeleted: false,
            _id: { $ne: id },
          });
          if (existingMember) {
            res.status(400);
            throw new Error(
              "Another customer already exists with this family member phone number."
            );
          }
        }
      }
    }
  }

  // ===== 3. Process All Related Contacts (Reference, Designer, Family) =====
  const existingCustomersByPhone = new Map();
  const allRelatedPhones = new Set();

  if (reference_phone) allRelatedPhones.add(String(reference_phone).trim());
  if (interior_designer_phone)
    allRelatedPhones.add(String(interior_designer_phone).trim());

  const validFamilyMembers = family_members
    ? family_members.filter(
        (member) =>
          member.family_member_name?.trim() &&
          member.family_member_phone?.trim()
      )
    : [];
  validFamilyMembers.forEach((member) =>
    allRelatedPhones.add(member.family_member_phone.trim())
  );

  if (allRelatedPhones.size > 0) {
    const foundCustomers = await CustomerModel.find({
      phone: { $in: Array.from(allRelatedPhones) },
      isDeleted: false,
    });
    foundCustomers.forEach((c) => existingCustomersByPhone.set(c.phone, c));
  }

  // ===== 4. Build the Update Payload =====
  const updateData = {};

  // Conditionally add fields to the payload if they exist in the request
  if (full_name !== undefined) updateData.full_name = full_name?.trim();
  if (email !== undefined)
    updateData.email = email?.trim().toLowerCase() || null;
  if (phone !== undefined) updateData.phone = phone?.trim() || null;
  if (age !== undefined) updateData.age = age || null;
  if (alternate_phone !== undefined)
    updateData.alternate_phone = alternate_phone || null;
  if (isSameAddress !== undefined) updateData.isSameAddress = isSameAddress;

  if (address !== undefined) {
    let validAddress = [];
    if (Array.isArray(address)) {
      validAddress = address.filter(
        (addr) =>
          addr.address_type?.trim() ||
          addr.street_address?.trim() ||
          addr.city?.trim()
      );
    }
    updateData.address = validAddress;
  }

  // ===== 5. Find/Create Reference and prepare its ObjectId =====
  if (reference_name !== undefined || reference_phone !== undefined) {
    let referenceId = null;
    if (reference_name && reference_phone) {
      const phoneStr = String(reference_phone).trim();
      let referenceCustomer = existingCustomersByPhone.get(phoneStr);
      // console.log("first",referenceCustomer);
      if (!referenceCustomer) {
        referenceCustomer = await CustomerModel.create({
          full_name: reference_name.trim(),
          phone: phoneStr,
          type: ["Customer"],
          created_by: customer.created_by,
        });
        existingCustomersByPhone.set(phoneStr, referenceCustomer);
        // console.log("second",referenceCustomer);
      }
      // console.log("third",referenceCustomer);
      referenceId = referenceCustomer?._id;
    }
    // console.log("referenceId",referenceId);
    updateData.reference_name = referenceId;
    // updateData.reference_phone = reference_phone || null;
  }

  // ===== 6. Find/Create Designer and prepare its ObjectId =====
  if (
    interior_designer_name !== undefined ||
    interior_designer_phone !== undefined
  ) {
    let interiorDesignerId = null;
    if (interior_designer_name && interior_designer_phone) {
      const phoneStr = String(interior_designer_phone).trim();
      let designerCustomer = existingCustomersByPhone.get(phoneStr);
      if (designerCustomer) {
        if (!designerCustomer.type.includes("Interior Designer")) {
          designerCustomer.type.push("Interior Designer");
          await designerCustomer.save();
        }
      } else {
        designerCustomer = await CustomerModel.create({
          full_name: interior_designer_name.trim(),
          phone: phoneStr,
          type: ["Interior Designer"],
          created_by: customer.created_by,
        });
        existingCustomersByPhone.set(phoneStr, designerCustomer);
      }
      interiorDesignerId = designerCustomer._id;
    }
    updateData.interior_designer_name = interiorDesignerId;
    // updateData.interior_designer_phone = interior_designer_phone || null;
  }

  // ===== 7. Find/Create Family Members and prepare their ObjectIds =====
  if (family_members !== undefined) {
    const newFamilyMembersToCreate = validFamilyMembers
      .filter(
        (member) =>
          !existingCustomersByPhone.has(member.family_member_phone.trim())
      )
      .map((member) => ({
        full_name: member.family_member_name.trim(),
        phone: member.family_member_phone.trim(),
        type: ["Customer"],
        created_by: customer.created_by,
      }));

    if (newFamilyMembersToCreate.length > 0) {
      const createdMembers = await CustomerModel.insertMany(
        newFamilyMembersToCreate
      );
      createdMembers.forEach((user) =>
        existingCustomersByPhone.set(user.phone, user)
      );
    }

    const familyMembersForDB = validFamilyMembers
      .map((member) => {
        const customerDoc = existingCustomersByPhone.get(
          member.family_member_phone.trim()
        );
        return {
          family_member_name: customerDoc ? customerDoc._id : null,
          // family_member_phone: member.family_member_phone.trim(),
        };
      })
      .filter((member) => member.family_member_name);

    updateData.family_members = familyMembersForDB;
  }

  // ===== 8. Execute the Update =====
  const updatedCustomer = await CustomerModel.findByIdAndUpdate(
    id,
    { $set: updateData },
    { new: true, runValidators: true }
  ).select("-password");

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

  //check if customer has any quotations
  const linkedQuotations = await QuotationModel.find({
    customer_id: id,
    isDeleted: false,
  });
  if (linkedQuotations.length > 0) {
    res.status(400);
    throw new Error("Cannot delete customer with existing linked quotations.");
  }
  //check if customer is referenced as reference_name or interior_designer_name or family member in other customers
  const referencingCustomers = await CustomerModel.find({
    isDeleted: false,
    $or: [
      { reference_name: id },
      { interior_designer_name: id },
      { "family_members.family_member_name": id },
    ],
  });
  if (referencingCustomers.length > 0) {
    res.status(400);
    throw new Error(
      "Cannot delete customer who is referenced in other customers (as reference, interior designer, or family member)."
    );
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
