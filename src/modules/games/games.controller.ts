import {
  Body,
  Controller,
  Post,
  Get,
  Param,
  Patch,
  Delete,
  Query,
} from '@nestjs/common';
import { CreateGameDto } from './dto/create-game.dto.js';
import { UpdateGameDto } from './dto/update-game.dto.js';
import { FindGamesDto } from './dto/find-games.dto.js';
import { GamesService } from './games.service.js';

@Controller('games')
export class GamesController {
  constructor(private readonly gamesService: GamesService) {}

  @Post()
  create(@Body() dto: CreateGameDto) {
    return this.gamesService.create(dto);
  }

  @Get()
  findAll(@Query() query: FindGamesDto) {
    return this.gamesService.findAll(query);
  }

  @Get(':slug')
  findBySlug(@Param('slug') slug: string) {
    return this.gamesService.findBySlug(slug);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateGameDto) {
    return this.gamesService.update(id, dto);
  }

  @Delete(':id')
  delete(@Param('id') id: string) {
    return this.gamesService.delete(id);
  }

  @Patch(':id/archive')
  archive(@Param('id') id: string) {
    return this.gamesService.archive(id);
  }

  @Patch(':id/restore')
  restore(@Param('id') id: string) {
    return this.gamesService.restore(id);
  }
}
