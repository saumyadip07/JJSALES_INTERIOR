
//Packages
import express from 'express';

//Controllers
import { createRole } from '../controllers/role.controller.js';

//Routes
const router = express.Router();


//---------------------------------------------------------------------

//POST
// Create a new role
router.post("/create",createRole)

export default router;