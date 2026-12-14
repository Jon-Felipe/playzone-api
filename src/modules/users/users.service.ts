import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service.js';
import { Prisma } from '../../generated/prisma/client.js';
import { UpdateProfileDto } from './dto/update-profile.dto.js';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async findMyProfile(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        gamerTag: true,
        email: true,
        role: true,
        publisherId: true,
        profile: {
          select: {
            id: true,
            userId: true,
            displayName: true,
            avatarUrl: true,
            coverUrl: true,
            bio: true,
            country: true,
            level: true,
            xp: true,
            isPublic: true,
            createdAt: true,
            updatedAt: true,
          },
        },
      },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return user;
  }

  async updateMyProfile(userId: string, dto: UpdateProfileDto) {
    try {
      return await this.prisma.user.update({
        where: { id: userId },
        data: {
          gamerTag: dto.gamerTag,
          normalizedGamerTag: dto.gamerTag?.toLowerCase(),
          profile: {
            update: {
              displayName: dto.displayName,
              avatarUrl: dto.avatarUrl,
              coverUrl: dto.coverUrl,
              bio: dto.bio,
              country: dto.country,
              isPublic: dto.isPublic,
            },
          },
        },
        select: {
          id: true,
          firstName: true,
          lastName: true,
          gamerTag: true,
          email: true,
          role: true,
          publisherId: true,
          profile: {
            select: {
              id: true,
              userId: true,
              displayName: true,
              avatarUrl: true,
              coverUrl: true,
              bio: true,
              country: true,
              level: true,
              xp: true,
              isPublic: true,
              createdAt: true,
              updatedAt: true,
            },
          },
        },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('This gamer tag is already in use');
      }

      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2025'
      ) {
        throw new NotFoundException('User or profile not found');
      }

      throw error;
    }
  }
}
