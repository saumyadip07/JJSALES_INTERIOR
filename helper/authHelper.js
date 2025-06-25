import jwt from "jsonwebtoken";
import dotenv from "dotenv";

dotenv.config();


export const generateAccessToken = (id, password, role) => {
  return jwt.sign({ id, password , role}, process.env.JWT_SECRET, { expiresIn: "1d" });
}

export const generateRefreshToken = (id, password, role) => {
  return jwt.sign({ id, password, role }, process.env.JWT_SECRET, { expiresIn: "30d" });
}


export const verifyToken = (token) => {
  try {
    return jwt.verify(token, process.env.JWT_SECRET);
  } catch (error) {
    throw new Error("Invalid token");
  }
}