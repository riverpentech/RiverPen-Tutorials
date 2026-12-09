import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export class GoogleAuthStartDto {
  @IsIn(['login', 'signup'])
  flow!: 'login' | 'signup';

  @Transform(({ value }) => value === 'true')
  @IsBoolean()
  acceptedTerms!: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(2048)
  next?: string;
}
