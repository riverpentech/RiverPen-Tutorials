import { IsString, MaxLength, MinLength } from 'class-validator';

export class GoogleAuthCallbackDto {
  @IsString()
  @MinLength(1)
  @MaxLength(4096)
  code!: string;

  @IsString()
  @MinLength(32)
  @MaxLength(128)
  state!: string;
}
