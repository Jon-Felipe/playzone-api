import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  IsArray,
  IsInt,
  IsUUID,
  ValidateNested,
  Equals,
} from 'class-validator';

export class MergeCartItemDto {
  @IsUUID()
  gameEditionId: string;

  @Type(() => Number)
  @IsInt()
  @Equals(1)
  quantity = 1;
}

export class MergeCartDto {
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => MergeCartItemDto)
  items: MergeCartItemDto[];
}
