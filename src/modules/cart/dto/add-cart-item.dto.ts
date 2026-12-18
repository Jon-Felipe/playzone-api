import { Type } from 'class-transformer';
import { Equals, IsInt, IsUUID } from 'class-validator';

export class AddCartItemDto {
  @IsUUID()
  gameEditionId: string;

  @Type(() => Number)
  @IsInt()
  @Equals(1)
  quantity = 1;
}
