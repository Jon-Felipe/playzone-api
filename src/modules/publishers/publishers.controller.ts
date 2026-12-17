import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { UserRole } from '../../generated/prisma/enums.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import type { AuthenticatedUser } from '../auth/types/authenticated-user.type.js';
import { CreatePublisherDto } from './dto/create-publisher.dto.js';
import { FindPublishersDto } from './dto/find-publishers.dto.js';
import { PublishersService } from './publishers.service.js';

@Controller('publishers')
export class PublishersController {
  constructor(private readonly publishersService: PublishersService) {}

  @Get()
  findAll(@Query() query: FindPublishersDto) {
    return this.publishersService.findAll(query);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.publisher)
  @Get('me')
  findMine(@CurrentUser() user: AuthenticatedUser) {
    return this.publishersService.findMine(user.publisherId);
  }

  @Get(':slug')
  findBySlug(@Param('slug') slug: string) {
    return this.publishersService.findBySlug(slug);
  }

  @UseGuards(JwtAuthGuard)
  @Post()
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreatePublisherDto,
  ) {
    return this.publishersService.create(dto, user.id);
  }
}
