import { Body, Controller, DefaultValuePipe, Delete, Get, HttpCode, Param, ParseIntPipe, Post, Put, Query, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { CurrentUserId, JwtGuard } from '../auth/jwt.guard';
import { ProfileDto, RequestDto } from './friends.dto';
import { FriendsService } from './friends.service';

@UseGuards(JwtGuard)
@Controller('friends')
export class FriendsController {
  constructor(private friends: FriendsService) {}

  @Get('profile') profile(@CurrentUserId() u: string) { return this.friends.getProfile(u); }
  @Put('profile') setProfile(@CurrentUserId() u: string, @Body() d: ProfileDto) { return this.friends.setProfile(u, d.displayName, d.shareProgress); }
  @HttpCode(200) @Post('rotate-code') rotate(@CurrentUserId() u: string) { return this.friends.rotateCode(u); }

  @Throttle({ default: { ttl: 60_000, limit: 10 } })
  @HttpCode(200) @Post('request') request(@CurrentUserId() u: string, @Body() d: RequestDto) { return this.friends.request(u, d.code); }

  @Get() list(@CurrentUserId() u: string) { return this.friends.list(u); }
  @HttpCode(204) @Post('requests/:id/accept') accept(@CurrentUserId() u: string, @Param('id') id: string) { return this.friends.accept(u, id); }
  @HttpCode(204) @Delete('requests/:id') cancel(@CurrentUserId() u: string, @Param('id') id: string) { return this.friends.cancel(u, id); }
  @HttpCode(204) @Delete(':userId') remove(@CurrentUserId() u: string, @Param('userId') f: string) { return this.friends.remove(u, f); }
  @Get('board/week') board(@CurrentUserId() u: string, @Query('days', new DefaultValuePipe(7), ParseIntPipe) days: number) { return this.friends.board(u, days); }
}
