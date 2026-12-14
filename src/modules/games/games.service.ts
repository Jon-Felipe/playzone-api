import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../database/prisma.service.js';
import { CreateGameDto } from './dto/create-game.dto.js';
import { UpdateGameDto } from './dto/update-game.dto.js';
import { FindGamesDto } from './dto/find-games.dto.js';

@Injectable()
export class GamesService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateGameDto, publisherId: string | null) {
    this.requirePublisherId(publisherId);

    try {
      return await this.prisma.game.create({
        data: {
          title: dto.title,
          slug: dto.slug,
          subtitle: dto.subtitle,
          description: dto.description,
          developer: dto.developer,
          releaseDate: new Date(dto.releaseDate),
          coverImage: dto.coverImage,
          status: dto.status,
          publisherId,
        },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('A game with this slug already exists');
      }

      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2003'
      ) {
        throw new NotFoundException('Publisher not found');
      }

      throw error;
    }
  }

  async findAll(query: FindGamesDto) {
    const { page, limit } = query;
    const search = query.search?.trim();
    const skip = (page - 1) * limit;

    const where: Prisma.GameWhereInput = {
      status: 'published',
      ...(search
        ? {
            OR: [
              { title: { contains: search, mode: 'insensitive' } },
              { subtitle: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.game.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ title: query.sort ?? 'asc' }, { id: 'asc' }],
      }),
      this.prisma.game.count({ where }),
    ]);

    return {
      items,
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    };
  }

  async findBySlug(slug: string) {
    const game = await this.prisma.game.findUnique({
      where: {
        slug,
        status: 'published',
      },
    });

    if (!game) {
      throw new NotFoundException('Game not found');
    }

    return game;
  }

  async update(id: string, dto: UpdateGameDto, publisherId: string | null) {
    this.requirePublisherId(publisherId);
    await this.ensurePublisherOwnsGame(id, publisherId);

    try {
      return await this.prisma.game.update({
        where: { id },
        data: {
          ...dto,
          releaseDate: dto.releaseDate ? new Date(dto.releaseDate) : undefined,
        },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('A game with this slug already exists');
      }

      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2025'
      ) {
        throw new NotFoundException('Game not found');
      }

      throw error;
    }
  }

  async delete(id: string, publisherId: string | null) {
    this.requirePublisherId(publisherId);
    await this.ensurePublisherOwnsGame(id, publisherId);

    try {
      return await this.prisma.game.delete({
        where: { id },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2025'
      ) {
        throw new NotFoundException('Game not found');
      }

      throw error;
    }
  }

  async archive(id: string, publisherId: string | null) {
    this.requirePublisherId(publisherId);
    await this.ensurePublisherOwnsGame(id, publisherId);

    try {
      return await this.prisma.game.update({
        where: { id },
        data: { status: 'archived' },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2025'
      ) {
        throw new NotFoundException('Game not found');
      }

      throw error;
    }
  }

  async restore(id: string, publisherId: string | null) {
    this.requirePublisherId(publisherId);
    await this.ensurePublisherOwnsGame(id, publisherId);

    try {
      return await this.prisma.game.update({
        where: { id },
        data: { status: 'draft' },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2025'
      ) {
        throw new NotFoundException('Game not found');
      }

      throw error;
    }
  }

  private requirePublisherId(
    publisherId: string | null,
  ): asserts publisherId is string {
    if (!publisherId) {
      throw new ForbiddenException(
        'Publisher account is not linked to a publisher',
      );
    }
  }

  private async ensurePublisherOwnsGame(id: string, publisherId: string) {
    const game = await this.prisma.game.findUnique({
      where: { id },
      select: { publisherId: true },
    });

    if (!game) {
      throw new NotFoundException('Game not found');
    }

    if (game.publisherId !== publisherId) {
      throw new ForbiddenException(
        'You do not have permission to manage this game',
      );
    }
  }
}
