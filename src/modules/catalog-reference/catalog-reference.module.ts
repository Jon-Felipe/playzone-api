import { Module } from '@nestjs/common';
import { CatalogReferenceController } from './catalog-reference.controller.js';
import { CatalogReferenceService } from './catalog-reference.service.js';

@Module({
  controllers: [CatalogReferenceController],
  providers: [CatalogReferenceService],
})
export class CatalogReferenceModule {}
