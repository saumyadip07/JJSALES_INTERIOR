# JJ Sales Backend

JJ Sales Backend is a Node.js + Express + MongoDB REST API for managing sales operations such as authentication, employee/customer management, product and category data, quotations, invoices, file uploads, and delivery addresses.

This backend is designed to support a sales workflow for a business dealing with quotations, room-based product configurations, and invoicing.

## Tech Stack

- Node.js
- Express.js
- MongoDB with Mongoose
- JWT authentication
- Cookie-based refresh tokens
- Cloudinary for image uploads
- Multer for multipart/form-data handling
- Joi for request validation

## Features

- User authentication for employees and customers
- JWT access token and refresh token flow
- Role-based authorization
- Employee and customer management
- Category, brand, type, and product management
- Quotation creation, update, deletion, and overview
- Room-based quotation structure with product/category data
- Invoice generation from quotations
- File upload and Cloudinary integration
- Address management
- Error handling middleware and validation middleware

## Project Structure

```bash
.
├── config/
├── connection/
├── controllers/
├── helper/
├── middlewares/
├── models/
├── routes/
├── schemas/
├── utils/
├── validators/
├── package.json
├── server.js
```

## Prerequisites

Make sure you have the following installed:

- Node.js (v18 or higher recommended)
- MongoDB instance
- Cloudinary account

## Installation

1. Clone the repository
2. Install dependencies:

```bash
npm install
```

3. Create a `.env` file in the project root with the following variables:

```env
NODE_ENV=development
PORT=5000

MONGODB_URL_DEV=mongodb://localhost:27017/jj-sales
MONGODB_URL_PROD=your_production_mongodb_uri

JWT_SECRET=your_jwt_secret
JWT_REFRESH_SECRET=your_refresh_secret

CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret
```

## Running the Server

### Development mode

```bash
npm run dev
```

### Production mode

```bash
npm start
```

The server will start on the port defined in `PORT` or default to `5000`.

## API Base URL

All APIs are served under:

```bash
/api/v1
```

## Main API Modules

### Authentication

- `POST /api/v1/auth/login`
- `POST /api/v1/auth/access-token`
- `PUT /api/v1/auth/password/change`

### Roles

- Role management endpoints under `/api/v1/role`

### Employees

- Employee CRUD and management endpoints under `/api/v1/employee`

### Customers

- Customer CRUD and management endpoints under `/api/v1/customer`

### Categories / Brands / Types

- Category management: `/api/v1/category`
- Brand management: `/api/v1/brand`
- Type management: `/api/v1/type`

### Products

- Product save and fetch endpoints under `/api/v1/product`

### Quotations

- Create, update, delete, fetch, and overview endpoints under `/api/v1/quotation`
- Supports room-based quotation data and category-specific content

### Invoices

- Invoice creation and retrieval under `/api/v1/invoice`

### Files

- File upload and management under `/api/v1/file`

### Addresses

- Address-related endpoints under `/api/v1/address`

## Authentication

The API uses JWT-based authentication. After login, the server returns:

- `accessToken`
- `refreshToken`

Access tokens are usually sent in the `Authorization` header as a Bearer token.

## File Uploads

The project uses Cloudinary for storing images associated with quotations, products, and related catalog data. Uploaded files are handled through Multer configuration in the `config/` folder.

## Notes

- The application uses `express-async-handler` to simplify async route handling.
- Validation is enforced through Joi validators in the `validators/` folder.
- The quotation module contains complex embedded room/category structures and supports multiple product/category types.

## License

This project is licensed under the ISC license.
