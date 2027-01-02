import { randomBytes } from 'node:crypto';
import { HTTP_STATUS } from '../../constants/httpStatus.js';
import type {
  JobNotificationRecord,
  NotificationCategory,
  NotificationStatus,
} from '../../db/schema/notifications/notifications.schema.js';
import { ApiError } from '../../utils/ApiError.js';
import { notificationsRepository } from './notifications.repository.js';
import type {
  CreateNotificationInput,
  UpdateNotificationInput,
} from './notifications.validation.js';

function createUniqueSlug(title: string): string {
  const base = title
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
  const suffix = randomBytes(3).toString('hex');
  return `${base || 'notification'}-${suffix}`;
}

export const notificationsService = {
  listPublic(filters: {
    search?: string | undefined;
    category?: NotificationCategory | undefined;
    includeClosed?: boolean | undefined;
  }): Promise<JobNotificationRecord[]> {
    return notificationsRepository.listPublic(filters);
  },

  listRibbon() {
    return notificationsRepository.listRibbon();
  },

  async getPublicByIdOrSlug(idOrSlug: string): Promise<JobNotificationRecord> {
    const found = await notificationsRepository.findPublicByIdOrSlug(idOrSlug);
    if (!found) {
      throw new ApiError(
        HTTP_STATUS.NOT_FOUND,
        'Notification not found',
        'NOT_FOUND',
      );
    }
    return found;
  },

  listAdmin(filters: {
    search?: string | undefined;
    category?: NotificationCategory | undefined;
    status?: NotificationStatus | undefined;
  }): Promise<JobNotificationRecord[]> {
    return notificationsRepository.listAdmin(filters);
  },

  async getAdminById(id: string): Promise<JobNotificationRecord> {
    const found = await notificationsRepository.findById(id);
    if (!found) {
      throw new ApiError(
        HTTP_STATUS.NOT_FOUND,
        'Notification not found',
        'NOT_FOUND',
      );
    }
    return found;
  },

  create(
    input: CreateNotificationInput,
    actorId: string | null,
  ): Promise<JobNotificationRecord> {
    return notificationsRepository.create({
      slug: createUniqueSlug(input.title),
      title: input.title,
      organization: input.organization,
      category: input.category,
      status: input.status,
      summary: input.summary,
      description: input.description,
      vacancies: input.vacancies ?? null,
      qualification: input.qualification ?? null,
      ageLimit: input.ageLimit ?? null,
      salary: input.salary ?? null,
      location: input.location ?? null,
      applicationFee: input.applicationFee ?? null,
      selectionProcess: input.selectionProcess ?? null,
      requirements: input.requirements,
      startDate: input.startDate ?? null,
      lastDate: input.lastDate ?? null,
      examDate: input.examDate ?? null,
      pdfUrl: input.pdfUrl ?? null,
      applyUrl: input.applyUrl ?? null,
      attachments: input.attachments,
      showInRibbon: input.showInRibbon,
      isPinned: input.isPinned,
      createdBy: actorId,
    });
  },

  async update(
    id: string,
    input: UpdateNotificationInput,
  ): Promise<JobNotificationRecord> {
    const patch = {
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.organization !== undefined
        ? { organization: input.organization }
        : {}),
      ...(input.category !== undefined ? { category: input.category } : {}),
      ...(input.status !== undefined ? { status: input.status } : {}),
      ...(input.summary !== undefined ? { summary: input.summary } : {}),
      ...(input.description !== undefined
        ? { description: input.description }
        : {}),
      ...(input.vacancies !== undefined ? { vacancies: input.vacancies } : {}),
      ...(input.qualification !== undefined
        ? { qualification: input.qualification }
        : {}),
      ...(input.ageLimit !== undefined ? { ageLimit: input.ageLimit } : {}),
      ...(input.salary !== undefined ? { salary: input.salary } : {}),
      ...(input.location !== undefined ? { location: input.location } : {}),
      ...(input.applicationFee !== undefined
        ? { applicationFee: input.applicationFee }
        : {}),
      ...(input.selectionProcess !== undefined
        ? { selectionProcess: input.selectionProcess }
        : {}),
      ...(input.requirements !== undefined
        ? { requirements: input.requirements }
        : {}),
      ...(input.startDate !== undefined ? { startDate: input.startDate } : {}),
      ...(input.lastDate !== undefined ? { lastDate: input.lastDate } : {}),
      ...(input.examDate !== undefined ? { examDate: input.examDate } : {}),
      ...(input.pdfUrl !== undefined ? { pdfUrl: input.pdfUrl } : {}),
      ...(input.applyUrl !== undefined ? { applyUrl: input.applyUrl } : {}),
      ...(input.attachments !== undefined
        ? { attachments: input.attachments }
        : {}),
      ...(input.showInRibbon !== undefined
        ? { showInRibbon: input.showInRibbon }
        : {}),
      ...(input.isPinned !== undefined ? { isPinned: input.isPinned } : {}),
    };

    const updated = await notificationsRepository.update(id, patch);
    if (!updated) {
      throw new ApiError(
        HTTP_STATUS.NOT_FOUND,
        'Notification not found',
        'NOT_FOUND',
      );
    }
    return updated;
  },

  async remove(id: string): Promise<void> {
    const deleted = await notificationsRepository.remove(id);
    if (!deleted) {
      throw new ApiError(
        HTTP_STATUS.NOT_FOUND,
        'Notification not found',
        'NOT_FOUND',
      );
    }
  },
};
