import { Router } from 'express';
import { leadsController } from './leads.controller.js';


const router = Router();

router.post('/', leadsController.create);

export default router;
