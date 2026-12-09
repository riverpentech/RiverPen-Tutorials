import { IsString, Matches } from 'class-validator';

export class MpesaStkDto {
  @IsString()
  @Matches(/^(?:\+?254|0)(?:7|1)\d{8}$/)
  phoneNumber!: string;
}
