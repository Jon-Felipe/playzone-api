import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Length,
  Max,
  Min,
  ValidateNested,
  Matches,
} from 'class-validator';
import {
  RatingOrganization,
  RequirementLevel,
} from '../../../generated/prisma/enums.js';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class GameEditionDto {
  @IsString()
  @Length(1, 80)
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, {
    message:
      'edition slug must contain lowercase letters, numbers, and hyphens only',
  })
  @Transform(trim)
  slug: string;

  @IsString()
  @IsNotEmpty()
  @Length(1, 150)
  @Transform(trim)
  name: string;

  @IsString()
  @IsNotEmpty()
  @Length(1, 3000)
  description: string;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  price: number;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  originalPrice: number;

  @IsString()
  @Length(3, 3)
  @Matches(/^[A-Z]{3}$/, {
    message: 'currency must be a three-letter uppercase ISO 4217 code',
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  currency: string;

  @IsArray()
  @ArrayMaxSize(50)
  @ArrayUnique()
  @IsString({ each: true })
  @IsNotEmpty({ each: true })
  @Length(1, 200, { each: true })
  includedContent: string[];

  @IsBoolean()
  isActive: boolean;
}

export class GameFeatureDto {
  @IsString()
  @IsNotEmpty()
  @Length(1, 150)
  @Transform(trim)
  title: string;

  @IsString()
  @IsNotEmpty()
  @Length(1, 3000)
  description: string;

  @IsOptional()
  @IsString()
  @Length(1, 100)
  icon?: string;

  @IsOptional()
  @IsString()
  @Length(1, 50)
  color?: string;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  position: number;
}

export class GameLanguageDto {
  @IsString()
  @Length(2, 16)
  @Transform(trim)
  languageCode: string;

  @IsBoolean()
  audio: boolean;

  @IsBoolean()
  subtitles: boolean;

  @IsBoolean()
  interface: boolean;
}

export class ContentRatingDto {
  @IsEnum(RatingOrganization)
  organization: RatingOrganization;

  @IsString()
  @IsNotEmpty()
  @Length(1, 20)
  rating: string;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(21)
  minimumAge: number;

  @IsArray()
  @ArrayMaxSize(30)
  @ArrayUnique()
  @IsString({ each: true })
  @IsNotEmpty({ each: true })
  @Length(1, 100, { each: true })
  descriptors: string[];

  @IsOptional()
  @IsString()
  @Length(1, 3000)
  description?: string;
}

export class GameSystemRequirementDto {
  @Transform(({ value }: { value: unknown }) =>
    value === 'ray-tracing-ultra' ? 'ray_tracing_ultra' : value,
  )
  @IsEnum(RequirementLevel)
  level: RequirementLevel;

  @IsString()
  @IsNotEmpty()
  @Length(1, 300)
  operatingSystem: string;

  @IsString()
  @IsNotEmpty()
  @Length(1, 300)
  processor: string;

  @IsString()
  @IsNotEmpty()
  @Length(1, 100)
  memory: string;

  @IsString()
  @IsNotEmpty()
  @Length(1, 300)
  graphics: string;

  @IsString()
  @IsNotEmpty()
  @Length(1, 100)
  storage: string;

  @IsOptional()
  @IsString()
  @Length(1, 50)
  directX?: string;
}

export class GameCatalogDto {
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @ArrayUnique()
  @IsString({ each: true })
  genreIds?: string[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @ArrayUnique()
  @IsString({ each: true })
  tagIds?: string[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @ArrayUnique((edition: GameEditionDto) => edition.slug)
  @ValidateNested({ each: true })
  @Type(() => GameEditionDto)
  editions?: GameEditionDto[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @ArrayUnique((feature: GameFeatureDto) => feature.position)
  @ValidateNested({ each: true })
  @Type(() => GameFeatureDto)
  features?: GameFeatureDto[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @ArrayUnique((language: GameLanguageDto) => language.languageCode)
  @ValidateNested({ each: true })
  @Type(() => GameLanguageDto)
  languages?: GameLanguageDto[];

  @IsOptional()
  @ValidateNested()
  @Type(() => ContentRatingDto)
  contentRating?: ContentRatingDto | null;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(3)
  @ArrayUnique((requirement: GameSystemRequirementDto) => requirement.level)
  @ValidateNested({ each: true })
  @Type(() => GameSystemRequirementDto)
  systemRequirements?: GameSystemRequirementDto[];
}
