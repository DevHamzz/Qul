import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';

export class RegisterDto {
  @IsEmail() @MaxLength(254) email!: string;
  @IsString() @MinLength(10) @MaxLength(128) password!: string;
}

export class LoginDto {
  @IsEmail() @MaxLength(254) email!: string;
  @IsString() @MaxLength(128) password!: string;
}

export class RefreshDto {
  @IsString() @MinLength(20) @MaxLength(200) refreshToken!: string;
}

export class DeleteAccountDto {
  // Re-authentication is required before irreversible deletion.
  @IsString() @MaxLength(128) password!: string;
}

/** Web deletion form: proves ownership with the same credentials used to sign in. */
export class DeleteByCredentialsDto {
  @IsEmail() @MaxLength(254) email!: string;
  @IsString() @MaxLength(128) password!: string;
}

export class ForgotPasswordDto {
  @IsEmail() @MaxLength(254) email!: string;
}

export class ResetPasswordDto {
  @IsEmail() @MaxLength(254) email!: string;
  @IsString() @MinLength(8) @MaxLength(16) code!: string;
  @IsString() @MinLength(10) @MaxLength(128) newPassword!: string;
}
