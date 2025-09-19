import CustomerModel from "../models/customer.model.js";
import asyncHandler from "express-async-handler";

export const createAddress = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const address = req.body.address || req.body.delivery_address;

  const customer = await CustomerModel.findOne({ _id: id, isDeleted: false });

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
    let isDuplicateAddressType = customer?.address?.some(addr => {
      return addr?.address_type?.trim().toLowerCase() === address?.address_type?.trim().toLowerCase()
    })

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



export const deleteAddress=asyncHandler(async(req,res)=>{
  
  const {customerId, addressId} = req.params;
  const customer = await CustomerModel.findOne({ _id: customerId, isDeleted: false });
  if (!customer) {
    res.status(400);
    throw new Error("Customer not found");
  }
  
  const address = customer?.address?.find(addr => {
    return addr._id == addressId
  })

  if(!address){
    res.status(400);
    throw new Error("Address not found");
  }
  customer.address = customer.address.filter(addr=>addr._id!=addressId);
  await customer.save();
  res.status(200).json({
    success: true,
    message: "Address deleted successfully",
    data: customer,
  });
})