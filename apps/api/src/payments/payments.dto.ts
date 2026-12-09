import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class ReconcilePaymentDto {
  @IsIn(['SUCCESSFUL', 'FAILED', 'CANCELLED'])
  status!: 'SUCCESSFUL' | 'FAILED' | 'CANCELLED';

  @IsOptional()
  @IsString()
  @MaxLength(80)
  receiptNumber?: string;

  @IsOptional()
  @IsString()
  @MaxLength(400)
  note?: string;
}

export class RecordRefundDto {
  @IsInt()
  @Min(1)
  amount!: number;

  @IsString()
  @MinLength(3)
  @MaxLength(400)
  reason!: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  receiptNumber?: string;
}
