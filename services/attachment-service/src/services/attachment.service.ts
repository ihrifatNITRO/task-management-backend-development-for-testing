import { prisma } from '../lib/prisma';
import { logger } from '../lib/logger';
import { NotFoundError } from '../lib/errors';
import { verifyTaskExists } from './task-integration';
import { createEventPublisher } from '../lib/redis-pubsub';
import { AttachmentUploadedEvent, EVENT_CHANNELS } from '../types/events';
import {
  CreateAttachmentInput,
  GetAttachmentInput,
  DeleteAttachmentInput,
  ListAttachmentsInput,
} from '../validators/attachment.validators';

export interface AttachmentInfo {
  id: string;
  filename: string;
  originalName: string;
  mimeType: string;
  size: number;
  path: string;
  taskId: string;
  uploadedBy: string;
  createdAt: Date;
}

export interface PaginatedAttachments {
  attachments: AttachmentInfo[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export async function createAttachment(input: CreateAttachmentInput, requestId?: string): Promise<AttachmentInfo> {
  await verifyTaskExists(input.taskId, requestId);

  const attachment = await prisma.attachment.create({
    data: {
      filename: input.filename,
      originalName: input.originalName,
      mimeType: input.mimeType,
      size: input.size,
      path: input.path,
      taskId: input.taskId,
      uploadedBy: input.uploadedBy,
    },
  });

  logger.info({ attachmentId: attachment.id, taskId: attachment.taskId, uploadedBy: attachment.uploadedBy }, 'Attachment created');

  // Publish attachment.uploaded event
  const publisher = createEventPublisher();
  const attachmentUploadedEvent: AttachmentUploadedEvent = {
    type: EVENT_CHANNELS.ATTACHMENT_UPLOADED,
    payload: {
      attachmentId: attachment.id,
      filename: attachment.filename,
      originalName: attachment.originalName,
      mimeType: attachment.mimeType,
      size: attachment.size,
      taskId: attachment.taskId,
      uploadedBy: attachment.uploadedBy,
      createdAt: attachment.createdAt.toISOString(),
    },
  };
  await publisher.publish(EVENT_CHANNELS.ATTACHMENT_UPLOADED, attachmentUploadedEvent).catch((err) => {
    logger.error({ attachmentId: attachment.id, err }, 'Failed to publish attachment.uploaded event');
  });

  return mapAttachment(attachment);
}

export async function getAttachmentById(input: GetAttachmentInput): Promise<AttachmentInfo> {
  const attachment = await prisma.attachment.findUnique({
    where: { id: input.attachmentId },
  });

  if (!attachment) {
    throw new NotFoundError('Attachment');
  }

  return mapAttachment(attachment);
}

export async function listAttachments(_userId: string, input: ListAttachmentsInput): Promise<PaginatedAttachments> {
  const page = input.page ?? 1;
  const limit = input.limit ?? 20;
  const skip = (page - 1) * limit;

  const whereClause: Record<string, unknown> = {};
  if (input.taskId !== undefined) whereClause.taskId = input.taskId;
  if (input.uploadedBy !== undefined) whereClause.uploadedBy = input.uploadedBy;

  const [attachments, total] = await prisma.$transaction([
    prisma.attachment.findMany({
      where: whereClause,
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
    }),
    prisma.attachment.count({ where: whereClause }),
  ]);

  return {
    attachments: attachments.map(mapAttachment),
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  };
}

export async function deleteAttachment(userId: string, input: DeleteAttachmentInput): Promise<void> {
  const attachment = await prisma.attachment.findUnique({
    where: { id: input.attachmentId },
  });

  if (!attachment) {
    throw new NotFoundError('Attachment');
  }

  if (attachment.uploadedBy !== userId) {
    throw new NotFoundError('Attachment');
  }

  await prisma.attachment.delete({ where: { id: input.attachmentId } });
  logger.info({ attachmentId: input.attachmentId, userId }, 'Attachment deleted');
}

function mapAttachment(attachment: { id: string; filename: string; originalName: string; mimeType: string; size: number; path: string; taskId: string; uploadedBy: string; createdAt: Date }): AttachmentInfo {
  return {
    id: attachment.id,
    filename: attachment.filename,
    originalName: attachment.originalName,
    mimeType: attachment.mimeType,
    size: attachment.size,
    path: attachment.path,
    taskId: attachment.taskId,
    uploadedBy: attachment.uploadedBy,
    createdAt: attachment.createdAt,
  };
}