import {
  BadRequestException,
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
import { GameCatalogDto } from './dto/game-catalog.dto.js';

@Injectable()
export class GamesService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateGameDto, publisherId: string | null) {
    this.requirePublisherId(publisherId);
    this.validateCatalog(dto);

    try {
      return await this.prisma.game.create({
        data: {
          title: dto.title,
          slug: dto.slug,
          subtitle: dto.subtitle,
          description: dto.description,
          developer: dto.developer,
          releaseDate: new Date(dto.releaseDate),
          enhancedYear: dto.enhancedYear,
          coverImage: dto.coverImage,
          status: dto.status,
          publisherId,
          genres: dto.genreIds
            ? {
                create: dto.genreIds.map((genreId) => ({
                  genre: { connect: { id: genreId } },
                })),
              }
            : undefined,
          tags: dto.tagIds
            ? {
                create: dto.tagIds.map((tagId) => ({
                  tag: { connect: { id: tagId } },
                })),
              }
            : undefined,
          editions: dto.editions ? { create: dto.editions } : undefined,
          features: dto.features ? { create: dto.features } : undefined,
          languages: dto.languages
            ? {
                create: dto.languages.map(({ languageCode, ...support }) => ({
                  ...support,
                  language: { connect: { code: languageCode } },
                })),
              }
            : undefined,
          contentRating: dto.contentRating
            ? { create: dto.contentRating }
            : undefined,
          systemRequirements: dto.systemRequirements
            ? { create: dto.systemRequirements }
            : undefined,
        },
        include: this.gameCatalogInclude,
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
        throw new BadRequestException(
          'The publisher or a referenced catalog record was not found',
        );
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
        include: {
          editions: {
            where: {
              slug: 'standard',
              isActive: true,
            },
            select: {
              id: true,
              slug: true,
              name: true,
              price: true,
              originalPrice: true,
              currency: true,
            },
            take: 1,
          },
        },
      }),
      this.prisma.game.count({ where }),
    ]);

    return {
      items: items.map(({ editions, ...game }) => {
        const standardEdition = editions[0];

        return {
          ...game,
          standardEdition: standardEdition
            ? {
                ...standardEdition,
                discountPercentage: this.discountPercentage(standardEdition),
              }
            : null,
        };
      }),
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
      include: {
        publisher: {
          select: {
            id: true,
            name: true,
            slug: true,
            image: true,
          },
        },
        genres: {
          select: {
            genre: {
              select: {
                id: true,
                name: true,
                slug: true,
                description: true,
                image: true,
                icon: true,
                accentColor: true,
              },
            },
          },
          orderBy: { genre: { name: 'asc' } },
        },
        tags: {
          select: {
            tag: {
              select: {
                id: true,
                name: true,
                slug: true,
              },
            },
          },
          orderBy: { tag: { name: 'asc' } },
        },
        editions: {
          where: { isActive: true },
          orderBy: [{ price: 'asc' }, { name: 'asc' }],
        },
        features: {
          orderBy: { position: 'asc' },
        },
        languages: {
          include: { language: true },
          orderBy: { language: { name: 'asc' } },
        },
        contentRating: true,
        systemRequirements: {
          orderBy: { level: 'asc' },
        },
      },
    });

    if (!game) {
      throw new NotFoundException('Game not found');
    }

    return {
      ...game,
      genres: game.genres.map(({ genre }) => genre),
      tags: game.tags.map(({ tag }) => tag),
      editions: game.editions.map((edition) => ({
        ...edition,
        discountPercentage: this.discountPercentage(edition),
      })),
      languages: game.languages.map(
        ({ language, languageCode: _languageCode, ...support }) => ({
          ...language,
          ...support,
        }),
      ),
      systemRequirements: game.systemRequirements.map((requirement) => ({
        ...requirement,
        level:
          requirement.level === 'ray_tracing_ultra'
            ? 'ray-tracing-ultra'
            : requirement.level,
      })),
    };
  }

  async update(id: string, dto: UpdateGameDto, publisherId: string | null) {
    this.requirePublisherId(publisherId);
    this.validateCatalog(dto);
    await this.ensurePublisherOwnsGame(id, publisherId);

    try {
      return await this.prisma.$transaction(async (prisma) => {
        await prisma.game.update({
          where: { id },
          data: {
            title: dto.title,
            slug: dto.slug,
            subtitle: dto.subtitle,
            description: dto.description,
            developer: dto.developer,
            releaseDate: dto.releaseDate
              ? new Date(dto.releaseDate)
              : undefined,
            enhancedYear: dto.enhancedYear,
            coverImage: dto.coverImage,
            status: dto.status,
          },
        });

        if (dto.genreIds !== undefined) {
          await prisma.gameGenre.deleteMany({ where: { gameId: id } });
          if (dto.genreIds.length > 0) {
            await prisma.gameGenre.createMany({
              data: dto.genreIds.map((genreId) => ({ gameId: id, genreId })),
            });
          }
        }

        if (dto.tagIds !== undefined) {
          await prisma.gameTag.deleteMany({ where: { gameId: id } });
          if (dto.tagIds.length > 0) {
            await prisma.gameTag.createMany({
              data: dto.tagIds.map((tagId) => ({ gameId: id, tagId })),
            });
          }
        }

        if (dto.editions !== undefined) {
          await prisma.gameEdition.deleteMany({ where: { gameId: id } });
          if (dto.editions.length > 0) {
            await prisma.gameEdition.createMany({
              data: dto.editions.map((edition) => ({
                gameId: id,
                ...edition,
              })),
            });
          }
        }

        if (dto.features !== undefined) {
          await prisma.gameFeature.deleteMany({ where: { gameId: id } });
          if (dto.features.length > 0) {
            await prisma.gameFeature.createMany({
              data: dto.features.map((feature) => ({
                gameId: id,
                ...feature,
              })),
            });
          }
        }

        if (dto.languages !== undefined) {
          await prisma.gameLanguage.deleteMany({ where: { gameId: id } });
          if (dto.languages.length > 0) {
            await prisma.gameLanguage.createMany({
              data: dto.languages.map((language) => ({
                gameId: id,
                ...language,
              })),
            });
          }
        }

        if (dto.contentRating !== undefined) {
          if (dto.contentRating === null) {
            await prisma.contentRating.deleteMany({ where: { gameId: id } });
          } else {
            await prisma.contentRating.upsert({
              where: { gameId: id },
              create: { gameId: id, ...dto.contentRating },
              update: dto.contentRating,
            });
          }
        }

        if (dto.systemRequirements !== undefined) {
          await prisma.gameSystemRequirement.deleteMany({
            where: { gameId: id },
          });
          if (dto.systemRequirements.length > 0) {
            await prisma.gameSystemRequirement.createMany({
              data: dto.systemRequirements.map((requirement) => ({
                gameId: id,
                ...requirement,
              })),
            });
          }
        }

        return prisma.game.findUniqueOrThrow({
          where: { id },
          include: this.gameCatalogInclude,
        });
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

      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2003'
      ) {
        throw new BadRequestException(
          'A referenced catalog record was not found',
        );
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

  private validateCatalog(dto: GameCatalogDto) {
    const invalidEdition = dto.editions?.find(
      (edition) => edition.price > edition.originalPrice,
    );

    if (invalidEdition) {
      throw new BadRequestException(
        `Edition "${invalidEdition.name}" cannot have a price above its original price`,
      );
    }

    const invalidLanguage = dto.languages?.find(
      (language) =>
        !language.audio && !language.subtitles && !language.interface,
    );

    if (invalidLanguage) {
      throw new BadRequestException(
        `Language "${invalidLanguage.languageCode}" must support audio, subtitles, or interface text`,
      );
    }
  }

  private readonly gameCatalogInclude = {
    genres: { include: { genre: true } },
    tags: { include: { tag: true } },
    editions: true,
    features: true,
    languages: { include: { language: true } },
    contentRating: true,
    systemRequirements: true,
  } as const satisfies Prisma.GameInclude;

  private discountPercentage(edition: {
    price: number;
    originalPrice: number;
  }) {
    return edition.originalPrice > 0
      ? Math.max(
          0,
          Math.round(
            ((edition.originalPrice - edition.price) / edition.originalPrice) *
              100,
          ),
        )
      : 0;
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
