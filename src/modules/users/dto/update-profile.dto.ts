import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  Length,
  Matches,
  ValidateIf,
} from 'class-validator';

export class UpdateProfileDto {
  @ValidateIf((_object, value) => value !== undefined && value !== null)
  @IsString()
  @Length(0, 100)
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  displayName?: string | null;

  @ValidateIf((_object, value) => value !== undefined)
  @IsString()
  @Length(3, 30)
  @Matches(/^[a-zA-Z0-9]+(?:[_-][a-zA-Z0-9]+)*$/, {
    message:
      'gamerTag may contain letters, numbers, underscores, and hyphens',
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  gamerTag?: string;

  @IsOptional()
  @IsString()
  @IsUrl({ require_protocol: true })
  avatarUrl?: string | null;

  @IsOptional()
  @IsString()
  @IsUrl({ require_protocol: true })
  coverUrl?: string | null;

  @ValidateIf((_object, value) => value !== undefined && value !== null)
  @IsString()
  @Length(0, 500)
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  bio?: string | null;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @Length(1, 100)
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  country?: string | null;

  @ValidateIf((_object, value) => value !== undefined)
  @IsBoolean()
  isPublic?: boolean;
}
