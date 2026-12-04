import { IsBoolean, IsString, Length, MaxLength, MinLength } from 'class-validator';

export class ProfileDto {
  /** Shown to friends instead of the email address. */
  @IsString() @Length(2, 30) displayName!: string;
  /** When false, friends cannot see any numbers for you and you are left off the board. */
  @IsBoolean() shareProgress!: boolean;
}

export class RequestDto {
  @IsString() @MinLength(8) @MaxLength(16) code!: string;
}
