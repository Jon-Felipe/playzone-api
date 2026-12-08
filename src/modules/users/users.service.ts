import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service.js';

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
}
