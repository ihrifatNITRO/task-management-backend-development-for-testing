export interface EventEnvelope<T = unknown> {
  type: string;
  payload: T;
  timestamp: string;
  correlationId?: string;
  causationId?: string;
}

export interface UserRegisteredEvent {
  type: 'user.registered';
  payload: {
    userId: string;
    email: string;
    name: string | null;
    registeredAt: string;
  };
}

export type AppEvent = UserRegisteredEvent;

export const EVENT_CHANNELS = {
  USER_REGISTERED: 'user.registered',
} as const;
