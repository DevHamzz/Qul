import { Body, Controller, Delete, HttpCode, Post, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { AuthService } from './auth.service';
import { DeleteAccountDto, ForgotPasswordDto, ResetPasswordDto, LoginDto, RefreshDto, RegisterDto } from './dto';
import { CurrentUserId, JwtGuard } from './jwt.guard';

// Tight limits on credential endpoints to slow brute force.
@Controller('auth')
export class AuthController {
  constructor(private auth: AuthService) {}

  @Throttle({ default: { ttl: 60_000, limit: 5 } })
  @Post('register')
  register(@Body() dto: RegisterDto) {
    return this.auth.register(dto.email, dto.password);
  }

  @Throttle({ default: { ttl: 60_000, limit: 10 } })
  @HttpCode(200)
  @Post('login')
  login(@Body() dto: LoginDto) {
    return this.auth.login(dto.email, dto.password);
  }

  @Throttle({ default: { ttl: 60_000, limit: 3 } })
  @HttpCode(204)
  @Post('forgot-password')
  async forgot(@Body() dto: ForgotPasswordDto) {
    await this.auth.forgotPassword(dto.email);
  }

  @Throttle({ default: { ttl: 60_000, limit: 5 } })
  @HttpCode(204)
  @Post('reset-password')
  async reset(@Body() dto: ResetPasswordDto) {
    await this.auth.resetPassword(dto.email, dto.code, dto.newPassword);
  }

  @HttpCode(200)
  @Post('refresh')
  refresh(@Body() dto: RefreshDto) {
    return this.auth.refresh(dto.refreshToken);
  }

  @HttpCode(204)
  @Post('logout')
  logout(@Body() dto: RefreshDto) {
    return this.auth.logout(dto.refreshToken);
  }

  /** In-app deletion (Google Play requirement). A matching public web request page is still needed. */
  @UseGuards(JwtGuard)
  @HttpCode(204)
  @Delete('account')
  deleteAccount(@CurrentUserId() userId: string, @Body() dto: DeleteAccountDto) {
    return this.auth.deleteAccount(userId, dto.password);
  }
}
