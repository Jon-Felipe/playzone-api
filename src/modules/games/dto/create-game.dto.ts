import {
  IsString,
  IsNotEmpty,
  Length,
  Matches,
  IsDateString,
  IsUrl,
  IsEnum,
  IsOptional,
  IsInt,
  Max,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';
import { GameStatus } from '../../../generated/prisma/enums.js';
import { GameCatalogDto } from './game-catalog.dto.js';

export class CreateGameDto extends GameCatalogDto {
  @IsString()
  @IsNotEmpty()
  @Length(1, 150)
  title: string;

  @IsString()
  @IsNotEmpty()
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, {
    message: 'slug must contain lowercase letters, numbers, and hyphens only',
  })
  @Length(1, 160)
  slug: string;

  @IsOptional()
  @IsString()
  @Length(1, 500)
  subtitle?: string;

  @IsString()
  @IsNotEmpty()
  @Length(1, 5000)
  description: string;

  @IsString()
  @IsNotEmpty()
  @Length(1, 150)
  developer: string;

  @IsDateString()
  releaseDate: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1970)
  @Max(new Date().getFullYear() + 10)
  enhancedYear?: number;

  @IsUrl()
  coverImage: string;

  @IsEnum(GameStatus)
  status: GameStatus;
}
