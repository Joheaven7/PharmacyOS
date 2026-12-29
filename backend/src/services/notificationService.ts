import { prisma } from '../lib/prisma';
import { logger } from '../utils/logger';

export interface SendNotificationInput {
  organizationId?: string | null;
  recipientEmail: string;
  recipientName?: string | null;
  type:
    | 'REGISTRATION_RECEIVED'
    | 'REGISTRATION_NEEDS_INFORMATION'
    | 'REGISTRATION_APPROVED'
    | 'REGISTRATION_REJECTED'
    | 'PHARMACY_INVITATION';
  title: string;
  message: string;
  entity?: string;
  entityId?: string;
  metadata?: Record<string, unknown>;
}

export class NotificationService {
  /**
   * Persists a notification record and emits a structured log dispatch.
   * Never logs passwords, tokens, or raw credentials.
   */
  static async send(input: SendNotificationInput) {
    const safeMetadata = input.metadata ? { ...input.metadata } : undefined;
    if (safeMetadata) {
      delete safeMetadata.password;
      delete safeMetadata.passwordHash;
      delete safeMetadata.invitationToken;
      delete safeMetadata.token;
    }

    const notification = await prisma.notification.create({
      data: {
        organizationId: input.organizationId ?? null,
        recipientEmail: input.recipientEmail.trim().toLowerCase(),
        recipientName: input.recipientName ?? null,
        type: input.type,
        title: input.title,
        message: input.message,
        entity: input.entity ?? null,
        entityId: input.entityId ?? null,
        channel: 'IN_APP_LOG',
        status: 'SENT',
        metadata: (safeMetadata as any) ?? undefined,
      },
    });

    logger.info(`[Notification] ${input.type} -> ${notification.recipientEmail}: ${input.title}`);
    return notification;
  }

  static async listForEntity(entity: string, entityId: string) {
    return prisma.notification.findMany({
      where: { entity, entityId },
      orderBy: { createdAt: 'desc' },
    });
  }
}
