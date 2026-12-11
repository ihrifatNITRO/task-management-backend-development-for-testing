import { prisma } from '../lib/prisma';
import { logger } from '../lib/logger';
import { UpdateProfileInput, UpdatePreferencesInput, ListUsersInput } from '../validators/user.validators';
import * as fs from 'fs';
import * as path from 'path';
import type { UserProfile, UserPreference } from '@prisma/client';

const UPLOAD_DIR = path.join(process.cwd(), 'uploads', 'avatars');

function ensureUploadDir(): void {
  if (!fs.existsSync(UPLOAD_DIR)) {
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  }
}

function generateAvatarFilename(originalName: string): string {
  const ext = path.extname(originalName).toLowerCase();
  const allowedExts = ['.jpg', '.jpeg', '.png', '.gif', '.webp'];
  if (!allowedExts.includes(ext)) {
    throw new Error('Invalid file type. Allowed: jpg, jpeg, png, gif, webp');
  }
  const timestamp = Date.now();
  const random = Math.random().toString(36).substring(2, 8);
  return `avatar-${timestamp}-${random}${ext}`;
}

function pickDefined<T extends Record<string, unknown>>(input: T): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input)) {
    if (value !== undefined) {
      result[key] = value;
    }
  }
  return result;
}

export async function getUserProfile(userId: string): Promise<{ profile: UserProfile; preferences: UserPreference | null }> {
  let profile = await prisma.userProfile.findUnique({ where: { userId } });
  
  if (!profile) {
    profile = await prisma.userProfile.create({
      data: { userId },
    });
  }

  const preferences = await prisma.userPreference.findUnique({ where: { userId } });

  return { profile, preferences };
}

export async function updateUserProfile(userId: string, input: UpdateProfileInput): Promise<UserProfile> {
  const updateData = pickDefined(input);
  const createData = pickDefined(input);

  const profile = await prisma.userProfile.upsert({
    where: { userId },
    update: updateData,
    create: { userId, ...createData },
  });

  logger.info({ userId }, 'User profile updated');
  return profile;
}

export async function updateUserPreferences(userId: string, input: UpdatePreferencesInput): Promise<UserPreference> {
  const updateData = pickDefined(input);
  const createData = pickDefined(input);

  const preferences = await prisma.userPreference.upsert({
    where: { userId },
    update: updateData,
    create: { userId, ...createData },
  });

  logger.info({ userId }, 'User preferences updated');
  return preferences;
}

export async function uploadAvatar(userId: string, file: Express.Multer.File): Promise<string> {
  ensureUploadDir();

  const filename = generateAvatarFilename(file.originalname);
  const filePath = path.join(UPLOAD_DIR, filename);

  fs.writeFileSync(filePath, file.buffer);

  const avatarUrl = `/uploads/avatars/${filename}`;

  await prisma.userProfile.upsert({
    where: { userId },
    update: { avatarUrl },
    create: { userId, avatarUrl },
  });

  logger.info({ userId, avatarUrl }, 'Avatar uploaded');
  return avatarUrl;
}

export async function deleteAvatar(userId: string): Promise<void> {
  const profile = await prisma.userProfile.findUnique({ where: { userId } });

  if (profile?.avatarUrl) {
    const filename = path.basename(profile.avatarUrl);
    const filePath = path.join(UPLOAD_DIR, filename);

    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }

    await prisma.userProfile.update({
      where: { userId },
      data: { avatarUrl: null },
    });

    logger.info({ userId }, 'Avatar deleted');
  }
}

export async function listUsers(input: ListUsersInput): Promise<{ users: UserWithProfile[]; total: number; page: number; limit: number; totalPages: number }> {
  const page = input.page ?? 1;
  const limit = input.limit ?? 10;
  const skip = (page - 1) * limit;

  const where = input.search
    ? {
        OR: [
          { displayName: { contains: input.search, mode: 'insensitive' } },
          { bio: { contains: input.search, mode: 'insensitive' } },
        ],
      }
    : {};

  const [profiles, total] = await prisma.$transaction([
    prisma.userProfile.findMany({
      where,
      skip,
      take: limit,
      orderBy: { updatedAt: 'desc' },
    }),
    prisma.userProfile.count({ where }),
  ]);

  const users = profiles.map((p) => ({
    userId: p.userId,
    displayName: p.displayName,
    bio: p.bio,
    avatarUrl: p.avatarUrl,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  }));

  return {
    users,
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  };
}