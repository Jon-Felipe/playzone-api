import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service.js';
import { Prisma } from '../../generated/prisma/client.js';
import { UserRole } from '../../generated/prisma/enums.js';
import { CreatePublisherDto } from './dto/create-publisher.dto.js';
import { FindPublishersDto } from './dto/find-publishers.dto.js';

@Injectable()
export class PublishersService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(query: FindPublishersDto) {
    const { page, limit } = query;
    const search = query.search?.trim();
    const skip = (page - 1) * limit;
    const where: Prisma.PublisherWhereInput = search
      ? {
          OR: [
            { name: { contains: search, mode: 'insensitive' } },
            { description: { contains: search, mode: 'insensitive' } },
          ],
        }
      : {};

    const [items, total] = await Promise.all([
      this.prisma.publisher.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ name: query.sort ?? 'asc' }, { id: 'asc' }],
        include: {
          _count: {
            select: {
              games: {
                where: { status: 'published' },
              },
            },
          },
        },
      }),
      this.prisma.publisher.count({ where }),
    ]);

    return {
      items: items.map(({ _count, ...publisher }) => ({
        ...publisher,
        publishedGameCount: _count.games,
      })),
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    };
  }

  async findMine(publisherId: string | null) {
    if (!publisherId) {
      throw new ForbiddenException(
        'User is not associated with a publisher',
      );
    }

    const publisher = await this.prisma.publisher.findUnique({
      where: { id: publisherId },
    });

    if (!publisher) {
      throw new NotFoundException('Publisher not found');
    }

    return publisher;
  }

  async findBySlug(slug: string) {
    const publisher = await this.prisma.publisher.findUnique({
      where: { slug },
      include: {
        _count: {
          select: {
            games: {
              where: { status: 'published' },
            },
          },
        },
      },
    });

    if (!publisher) {
      throw new NotFoundException('Publisher not found');
    }

    const { _count, ...publisherData } = publisher;

    return {
      ...publisherData,
      publishedGameCount: _count.games,
    };
  }

  async create(dto: CreatePublisherDto, userId: string) {
    try {
      return await this.prisma.$transaction(async (prisma) => {
        const publisher = await prisma.publisher.create({
          data: {
            name: dto.name,
            slug: dto.slug,
            description: dto.description,
            image: dto.image,
            location: dto.location,
            tags: dto.tags,
            accentColor: dto.accentColor,
            foundedYear: dto.foundedYear,
            website: dto.website,
          },
        });

        const promotion = await prisma.user.updateMany({
          where: {
            id: userId,
            role: UserRole.customer,
            publisherId: null,
          },
          data: {
            role: UserRole.publisher,
            publisherId: publisher.id,
          },
        });

        if (promotion.count !== 1) {
          throw new ConflictException(
            'User is already associated with a publisher',
          );
        }

        const user = await prisma.user.findUniqueOrThrow({
          where: { id: userId },
          select: {
            id: true,
            firstName: true,
            lastName: true,
            gamerTag: true,
            email: true,
            role: true,
            status: true,
            publisherId: true,
          },
        });

        return { publisher, user };
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('A publisher with this slug already exists');
      }

      throw error;
    }
  }
}
