// Packages
import asyncHandler from "express-async-handler";
// Models
import CustomerModel from "../models/customer.model.js";

// --------------------------------------------------------------

/**
 * @desc    Create a new address for a customer
 * @route   POST /api/addresses/add/:customerId
 * @access  Private
 */
export const createAddress = asyncHandler(async (req, res) => {
  const { customerId } = req.params;

  const address = req.body.address || req.body.delivery_address;
  // address.address_type = address?.address_type?.trim().toLowerCase();
  // address.street_address = address?.street_address?.trim().toLowerCase();
  // address.city = address?.city?.trim().toLowerCase();
  // address.state = address?.state?.trim().toLowerCase();

  const customer = await CustomerModel.findOne({
    _id: customerId,
    isDeleted: false,
  }).select("-password");

  if (!customer) {
    res.status(400);
    throw new Error("Customer not found");
  }

  // if (address) {
  //   let baseType = address?.address_type;
  //   let newType = baseType;
  //   const existingAddress = customer.address.find(
  //     (addr) =>
  //       addr.street_address?.trim().toLowerCase() ===
  //         address.street_address?.trim().toLowerCase() &&
  //       addr.pinCode === address.pinCode &&
  //       addr.city?.trim().toLowerCase() ===
  //         address.city?.trim().toLowerCase() &&
  //       addr.state?.trim().toLowerCase() === address.state?.trim().toLowerCase()
  //   );

  //   if (existingAddress) {
  //     // Reuse the existing address_type
  //     newType = existingAddress.address_type;
  //   } else {
  //     // STEP 2: Ensure unique address_type if this is a new address
  //     let counter = 0;
  //     while (
  //       customer.address.some(
  //         (addr) =>
  //           addr.address_type?.trim().toLowerCase() ===
  //           newType?.trim().toLowerCase()
  //       )
  //     ) {
  //       counter++;
  //       newType = `${baseType}-${counter}`; // <-- hyphen instead of space
  //     }
  //   }
  // }

  // address.address_type =newType;

  if (address) {
    let isDuplicateAddressType = customer?.address?.some((addr) => {
      return (
        addr?.address_type?.trim().toLowerCase() ===
        address?.address_type?.trim().toLowerCase()
      );
    });

    if (isDuplicateAddressType) {
      res.status(400);
      throw new Error("Address type already exists");
    }

    customer.address.push(address);
    await customer.save();
  }

  res.status(200).json({
    success: true,
    message: "Address added successfully",
    data: customer,
  });
});



/**
 * @desc    Get all addresses for a customer
 * @route   GET /api/addresses/:customerId
 * @access  Private
 */
export const getAllAddresses = asyncHandler(async (req, res) => {
  const { customerId } = req.params;
  const customer = await CustomerModel.findOne({
    _id: customerId,
    isDeleted: false,
  }).select("-password");
  if (!customer) {
    res.status(400);
    throw new Error("Customer not found");
  }

  let address = customer?.address;
  if (!customer.address || customer.address.length === 0) {
    address = [];
  }

  res.status(200).json({
    success: true,
    message: "Addresses fetched successfully",
    data: address,
  });
});

/**
 * @desc    Update an address for a customer
 * @route   PUT /api/addresses/update/:customerId/:addressId
 * @access  Private
 */
export const updateAddress = asyncHandler(async (req, res) => {
  const { customerId, addressId } = req.params;
  const updatedAddress = req.body.address || req.body.delivery_address;

  const customer = await CustomerModel.findOne({
    _id: customerId,
    isDeleted: false,
  }).select("-password");

  if (!customer) {
    res.status(400);
    throw new Error("Customer not found");
  }

  // Find the address to update
  const address = customer?.address?.find(
    (addr) => String(addr._id) === String(addressId)
  );
  if (!address) {
    res.status(400);
    throw new Error("Address not found");
  }

  if (
    address.address_type.toLowerCase() === "personal" ||
    address.address_type.toLowerCase() === "site"
  ) {
    res.status(400);
    throw new Error(`Cannot update ${address.address_type} address`);
  }

  // Duplicate check (exclude the current address itself)
  if (updatedAddress?.address_type) {
    const isDuplicateAddressType = customer?.address?.some(
      (addr) =>
        addr.address_type?.trim().toLowerCase() ===
          updatedAddress.address_type?.trim().toLowerCase() &&
        String(addr._id) !== String(addressId) // exclude the current one
    );

    if (isDuplicateAddressType) {
      res.status(400);
      throw new Error("Address type already exists for another address");
    }
  }

  // Update fields
  address.address_type = updatedAddress?.address_type || address.address_type;
  address.street_address =
    updatedAddress?.street_address || address.street_address;
  address.pinCode = updatedAddress?.pinCode || address.pinCode;
  address.map_location = updatedAddress?.map_location || address.map_location;
  address.city = updatedAddress?.city || address.city;
  address.state = updatedAddress?.state || address.state;

  await customer.save();

  res.status(200).json({
    success: true,
    message: "Address updated successfully",
    data: customer,
  });
});

/**
 * @desc    Delete an address for a customer
 * @route   DELETE /api/addresses/delete/:customerId/:addressId
 * @access  Private
 */
export const deleteAddress = asyncHandler(async (req, res) => {
  const { customerId, addressId } = req.params;
  const customer = await CustomerModel.findOne({
    _id: customerId,
    isDeleted: false,
  }).select("-password");
  if (!customer) {
    res.status(400);
    throw new Error("Customer not found");
  }

  const address = customer?.address?.find((addr) => {
    return addr._id == addressId;
  });

  if (!address) {
    res.status(400);
    throw new Error("Address not found");
  }
  if (
    address.address_type.toLowerCase() === "personal" ||
    address.address_type.toLowerCase() === "site"
  ) {
    res.status(400);
    throw new Error(`Cannot delete ${address.address_type} address`);
  }
  customer.address = customer.address.filter((addr) => addr._id != addressId);

  await customer.save();
  res.status(200).json({
    success: true,
    message: "Address deleted successfully",
    data: customer,
  });
});
