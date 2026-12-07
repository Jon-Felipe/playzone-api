import {
  Body,
  Controller,
  Post,
  Get,
  Param,
  Patch,
  Delete,
  Query,
  UseGuards,
} from '@nestjs/common';
import { UserRole } from '../../generated/prisma/enums.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import type { AuthenticatedUser } from '../auth/types/authenticated-user.type.js';
import { CreateGameDto } from './dto/create-game.dto.js';
import { UpdateGameDto } from './dto/update-game.dto.js';
import { FindGamesDto } from './dto/find-games.dto.js';
import { GamesService } from './games.service.js';

@Controller('games')
export class GamesController {
  constructor(private readonly gamesService: GamesService) {}

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.publisher)
  @Post()
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateGameDto) {
    return this.gamesService.create(dto, user.publisherId);
  }

  @Get()
  findAll(@Query() query: FindGamesDto) {
    return this.gamesService.findAll(query);
  }

  @Get(':slug')
  findBySlug(@Param('slug') slug: string) {
    return this.gamesService.findBySlug(slug);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.publisher)
  @Patch(':id')
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: UpdateGameDto,
  ) {
    return this.gamesService.update(id, dto, user.publisherId);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.publisher)
  @Delete(':id')
  delete(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.gamesService.delete(id, user.publisherId);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.publisher)
  @Patch(':id/archive')
  archive(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.gamesService.archive(id, user.publisherId);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.publisher)
  @Patch(':id/restore')
  restore(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.gamesService.restore(id, user.publisherId);
  }
}
