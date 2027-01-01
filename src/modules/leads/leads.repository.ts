

import { db } from '../../config/database.js';
import { leads } from '../../db/schema/leads/leads.schema.js';
import type { CreateLeadInput } from './leads.validation.js';




export const leadsRepository = {
  async create(data: CreateLeadInput) {
    const [lead] = await db
      .insert(leads)
      .values({
        mobile: data.mobile,
        source: data.source,
      })
      .returning({
        id: leads.id,
        mobile: leads.mobile,
        source: leads.source,
        createdAt: leads.createdAt,
      });

    return lead;
  },
};
