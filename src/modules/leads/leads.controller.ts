import type { Request, Response, NextFunction } from 'express';
import { createLeadSchema } from './leads.validation.js';
import { leadsService } from './leads.service.js';

export const leadsController = {
  async create(req: Request, res: Response, next: NextFunction) {
    try {
      const validation = createLeadSchema.safeParse(req.body);

      if (!validation.success) {
        return res.status(400).json({
          success: false,
          message: 'Invalid enquiry details.',
          errors: validation.error.flatten(),
        });
      }

      const lead = await leadsService.createLead(validation.data);

      return res.status(201).json({
        success: true,
        message: 'Enquiry submitted successfully.',
        data: lead,
      });
    } catch (error) {
      next(error);
    }
  },
};
