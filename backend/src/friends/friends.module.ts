import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PrismaService } from '../prisma.service';
import { FriendsController } from './friends.controller';
import { FriendsService } from './friends.service';

@Module({ imports: [AuthModule], controllers: [FriendsController], providers: [FriendsService, PrismaService] })
export class FriendsModule {}
