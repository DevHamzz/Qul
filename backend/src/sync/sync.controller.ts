import { Body, Controller, DefaultValuePipe, Get, HttpCode, ParseIntPipe, Post, Query, UseGuards } from '@nestjs/common';
import { CurrentUserId, JwtGuard } from '../auth/jwt.guard';
import { SyncPushDto } from './sync.dto';
import { SyncService } from './sync.service';

@UseGuards(JwtGuard)
@Controller('sync')
export class SyncController {
  constructor(private sync: SyncService) {}

  @HttpCode(200)
  @Post('push')
  push(@CurrentUserId() userId: string, @Body() dto: SyncPushDto) {
    return this.sync.push(userId, dto);
  }

  @Get('pull')
  pull(@CurrentUserId() userId: string, @Query('since', new DefaultValuePipe(0), ParseIntPipe) since: number) {
    return this.sync.pull(userId, since);
  }
}
