import { Controller, Get } from '@nestjs/common';
import { CatalogReferenceService } from './catalog-reference.service.js';

@Controller()
export class CatalogReferenceController {
  constructor(
    private readonly catalogReferenceService: CatalogReferenceService,
  ) {}

  @Get('genres')
  findGenres() {
    return this.catalogReferenceService.findGenres();
  }

  @Get('tags')
  findTags() {
    return this.catalogReferenceService.findTags();
  }

  @Get('languages')
  findLanguages() {
    return this.catalogReferenceService.findLanguages();
  }
}
