import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service.js';
import { AddCartItemDto } from './dto/add-cart-item.dto.js';
import { MergeCartDto } from './dto/merge-cart.dto.js';

@Injectable()
export class CartService {
  constructor(private readonly prisma: PrismaService) {}

  async addItem(userId: string, dto: AddCartItemDto) {
    await this.prisma.$transaction(async (prisma) => {
      const edition = await prisma.gameEdition.findUnique({
        where: { id: dto.gameEditionId },
        select: {
          id: true,
          gameId: true,
          currency: true,
          isActive: true,
          game: {
            select: {
              status: true,
            },
          },
        },
      });

      if (!edition) {
        throw new NotFoundException('Game edition not found');
      }

      if (!edition.isActive) {
        throw new BadRequestException('Game edition is not active');
      }

      if (edition.game.status !== 'published') {
        throw new BadRequestException('Game is not published');
      }

      const cart = await prisma.cart.upsert({
        where: { userId },
        create: { userId },
        update: {},
        select: { id: true },
      });

      await prisma.cart.update({
        where: { id: cart.id },
        data: {
          revision: {
            increment: 1,
          },
        },
      });

      const conflictingItem = await prisma.cartItem.findFirst({
        where: {
          cartId: cart.id,
          gameId: { not: edition.gameId },
          gameEdition: {
            currency: { not: edition.currency },
          },
        },
        select: { id: true },
      });

      if (conflictingItem) {
        throw new ConflictException(
          'All cart items must use the same currency',
        );
      }

      await prisma.cartItem.upsert({
        where: {
          cartId_gameId: {
            cartId: cart.id,
            gameId: edition.gameId,
          },
        },
        create: {
          cartId: cart.id,
          gameId: edition.gameId,
          gameEditionId: edition.id,
          quantity: dto.quantity,
        },
        update: {
          gameEditionId: edition.id,
          quantity: dto.quantity,
        },
      });
    });

    return this.findMine(userId);
  }

  async merge(userId: string, dto: MergeCartDto) {
    const editionIds = [
      ...new Set(dto.items.map((item) => item.gameEditionId)),
    ];

    await this.prisma.$transaction(async (prisma) => {
      const editions = await prisma.gameEdition.findMany({
        where: {
          id: { in: editionIds },
        },
        select: {
          id: true,
          gameId: true,
          currency: true,
          isActive: true,
          game: {
            select: {
              status: true,
            },
          },
        },
      });

      const editionsById = new Map(
        editions.map((edition) => [edition.id, edition]),
      );

      for (const editionId of editionIds) {
        const edition = editionsById.get(editionId);

        if (!edition) {
          throw new NotFoundException(
            `Game edition "${editionId}" was not found`,
          );
        }

        if (!edition.isActive) {
          throw new BadRequestException(
            `Game edition "${editionId}" is not active`,
          );
        }

        if (edition.game.status !== 'published') {
          throw new BadRequestException(
            `Game for edition "${editionId}" is not published`,
          );
        }
      }

      const cart = await prisma.cart.upsert({
        where: { userId },
        create: { userId },
        update: {},
        select: { id: true },
      });

      await prisma.cart.update({
        where: { id: cart.id },
        data: {
          revision: {
            increment: 1,
          },
        },
      });

      const existingItems = await prisma.cartItem.findMany({
        where: { cartId: cart.id },
        select: {
          gameId: true,
          gameEdition: {
            select: {
              currency: true,
            },
          },
        },
      });

      const mergedByGame = new Map(
        existingItems.map((item) => [
          item.gameId,
          { currency: item.gameEdition.currency },
        ]),
      );

      for (const editionId of editionIds) {
        const edition = editionsById.get(editionId);
        if (!edition) {
          throw new NotFoundException('Game edition not found');
        }

        mergedByGame.set(edition.gameId, {
          currency: edition.currency,
        });
      }

      const currencies = new Set(
        [...mergedByGame.values()].map((item) => item.currency),
      );
      if (currencies.size > 1) {
        throw new ConflictException(
          'The guest cart and existing cart contain different currencies',
        );
      }

      for (const editionId of editionIds) {
        const edition = editionsById.get(editionId);
        if (!edition) {
          throw new NotFoundException('Game edition not found');
        }

        await prisma.cartItem.upsert({
          where: {
            cartId_gameId: {
              cartId: cart.id,
              gameId: edition.gameId,
            },
          },
          create: {
            cartId: cart.id,
            gameId: edition.gameId,
            gameEditionId: edition.id,
            quantity: 1,
          },
          update: {
            gameEditionId: edition.id,
            quantity: 1,
          },
        });
      }
    });

    return this.findMine(userId);
  }

  async findMine(userId: string) {
    const cart = await this.prisma.cart.upsert({
      where: { userId },
      create: { userId },
      update: {},
      include: {
        items: {
          include: {
            gameEdition: {
              include: {
                game: {
                  select: {
                    id: true,
                    title: true,
                    slug: true,
                    coverImage: true,
                    status: true,
                  },
                },
              },
            },
          },
          orderBy: { createdAt: 'asc' },
        },
      },
    });

    const currencies = new Set(
      cart.items.map(({ gameEdition }) => gameEdition.currency),
    );

    if (currencies.size > 1) {
      throw new ConflictException(
        'Cart contains items with different currencies',
      );
    }

    const items = cart.items.map(({ gameEdition, ...cartItem }) => {
      const availabilityReason = !gameEdition.isActive
        ? 'edition-inactive'
        : gameEdition.game.status !== 'published'
          ? 'game-unpublished'
          : null;

      return {
        id: cartItem.id,
        quantity: cartItem.quantity,
        game: {
          id: gameEdition.game.id,
          title: gameEdition.game.title,
          slug: gameEdition.game.slug,
          coverImage: gameEdition.game.coverImage,
        },
        edition: {
          id: gameEdition.id,
          slug: gameEdition.slug,
          name: gameEdition.name,
          includedContent: gameEdition.includedContent,
          price: gameEdition.price,
          originalPrice: gameEdition.originalPrice,
          currency: gameEdition.currency,
          discountPercentage: this.discountPercentage(gameEdition),
        },
        isAvailable: availabilityReason === null,
        availabilityReason,
      };
    });

    const availableItems = items.filter((item) => item.isAvailable);
    const subtotal = availableItems.reduce(
      (total, item) => total + item.edition.originalPrice * item.quantity,
      0,
    );
    const discountedSubtotal = availableItems.reduce(
      (total, item) => total + item.edition.price * item.quantity,
      0,
    );
    const discount = subtotal - discountedSubtotal;
    const tax = 0;

    return {
      id: cart.id,
      revision: cart.revision,
      items,
      currency: currencies.values().next().value ?? null,
      subtotal,
      discount,
      tax,
      total: discountedSubtotal + tax,
      updatedAt: cart.updatedAt,
    };
  }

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
}
