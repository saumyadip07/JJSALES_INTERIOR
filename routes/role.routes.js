import express from 'express';
import { createRole } from '../controllers/role.controller.js';

const router = express.Router();

router.post("/create",createRole)

export default router;