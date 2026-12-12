import { prisma } from '../lib/prisma';
import { logger } from '../lib/logger';
import { subscribeToChannel, createEventPublisher } from '../lib/redis-pubsub';
import { EVENT_CHANNELS, UserRegisteredEvent } from '../types/events';

let unsubscribe: (() => Promise<void>) | null = null;

export async function startUserEventSubscriber(): Promise<void> {
  try {
    unsubscribe = await subscribeToChannel(EVENT_CHANNELS.USER_REGISTERED, handleUserRegistered);
    logger.info({ channel: EVENT_CHANNELS.USER_REGISTERED }, 'User event subscriber started');
  } catch (err) {
    logger.error({ err }, 'Failed to start user event subscriber');
  }
}

export async function stopUserEventSubscriber(): Promise<void> {
  if (unsubscribe) {
    try {
      await unsubscribe();
      unsubscribe = null;
      logger.info({ channel: EVENT_CHANNELS.USER_REGISTERED }, 'User event subscriber stopped');
    } catch (err) {
      logger.error({ err }, 'Failed to stop user event subscriber');
    }
  }
}

async function handleUserRegistered(event: unknown): Promise<void> {
  const userRegisteredEvent = event as UserRegisteredEvent;
  const { userId, email, name, registeredAt } = userRegisteredEvent.payload;

  try {
    // Check if profile already exists (idempotent)
    const existing = await prisma.userProfile.findUnique({ where: { userId } });
    if (existing) {
      logger.info({ userId }, 'User profile already exists, skipping creation');
      return;
    }

    await prisma.userProfile.create({
      data: {
        userId,
        displayName: name ?? null,
        bio: null,
        avatarUrl: null,
      },
    });

    logger.info({ userId, email, name }, 'User profile created from user.registered event');
  } catch (err) {
    logger.error({ userId, email, err }, 'Failed to create user profile from event');
    throw err;
  }
}
