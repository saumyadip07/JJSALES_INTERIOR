import mongoose from "mongoose";
import dotenv from "dotenv";
dotenv.config();

const { NODE_ENV } = process.env;




const connectDB = async () => {
  try {
    if (NODE_ENV === "production") {
      const connection = await mongoose.connect(process.env.MONGODB_URL_PROD);
      console.log(`MONGODB CONNECTED AT :-> "${NODE_ENV}"`);
      console.log(`MONGODB CONNECTED AT :-> ${connection.connection.host}`);
    }
    else {
      const connection = await mongoose.connect(process.env.MONGODB_URL_DEV);
      console.log(`MONGODB CONNECTED AT :-> "${NODE_ENV}"`);
      console.log(`MONGODB CONNECTED AT :-> ${connection.connection.host}`);
    }
  } catch (error) {
    console.log(` Database connection failed: ${error.message}`);
    process.exit(1);
    
  }
}


mongoose.connection.on("connected", () => {
 console.log(`MONGODB CONNECTED WITH :-> "${NODE_ENV}" Database`);
});

mongoose.connection.on("disconnected", () => {
  console.log(`MONGODB DISCONNECTED WITH :-> "${NODE_ENV}" Database`);
});


export default connectDB;
