import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service.js';

@Injectable()
export class CatalogReferenceService {
  constructor(private readonly prisma: PrismaService) {}

  findGenres() {
    return this.prisma.genre.findMany({
      select: {
        id: true,
        name: true,
        slug: true,
        description: true,
        image: true,
        icon: true,
        accentColor: true,
      },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
    });
  }

  findTags() {
    return this.prisma.tag.findMany({
      select: {
        id: true,
        name: true,
        slug: true,
      },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
    });
  }

  findLanguages() {
    return this.prisma.language.findMany({
      select: {
        code: true,
        name: true,
      },
      orderBy: [{ name: 'asc' }, { code: 'asc' }],
    });
  }
}
