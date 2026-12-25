import { leadsRepository } from './leads.repository.js';
import type { CreateLeadInput } from './leads.validation.js';

export const leadsService = {
  async createLead(data: CreateLeadInput) {
    const lead = await leadsRepository.create(data);

    return lead;
  },
};
