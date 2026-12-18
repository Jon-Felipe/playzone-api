import { ConflictException, Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service.js';

@Injectable()
export class CartService {
  constructor(private readonly prisma: PrismaService) {}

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
