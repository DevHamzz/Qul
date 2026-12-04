import { BadRequestException, ForbiddenException, HttpException, HttpStatus, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import { generateCode, normaliseCode } from '../auth/reset-code';
import { boardDays, buildBoard } from './board';

const DAY = 86_400_000;

/**
 * Friends are opt-in and mutual: nobody sees anyone's numbers until both have set a display name and the
 * other side has accepted, and a person can hide their numbers or leave at any time. Only totals of minutes
 * and verses read in the window are shared, never which verses, notes, streaks or times.
 */
@Injectable()
export class FriendsService {
  constructor(private prisma: PrismaService) {}

  private async uniqueCode() {
    for (let i = 0; i < 5; i++) {
      const code = generateCode();
      if (!(await this.prisma.user.findUnique({ where: { shareCode: code } }))) return code;
    }
    throw new BadRequestException('Try again');
  }

  async getProfile(userId: string) {
    const u = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    return { displayName: u.displayName, shareProgress: u.shareProgress, code: u.shareCode };
  }

  async setProfile(userId: string, displayName: string, shareProgress: boolean) {
    const u = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    const name = displayName.trim().replace(/\s+/g, ' ');
    if (name.length < 2 || name.includes('@')) throw new BadRequestException('Choose a name without an @ (do not use your email).');
    await this.prisma.user.update({ where: { id: userId }, data: { displayName: name, shareProgress, shareCode: u.shareCode ?? (await this.uniqueCode()) } });
    return this.getProfile(userId);
  }

  /** Invalidates the old code (anyone who had it can no longer send requests with it). */
  async rotateCode(userId: string) {
    const u = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    if (!u.displayName) throw new BadRequestException('Set a display name first.');
    await this.prisma.user.update({ where: { id: userId }, data: { shareCode: await this.uniqueCode() } });
    return this.getProfile(userId);
  }

  async request(userId: string, rawCode: string) {
    const me = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    if (!me.displayName) throw new BadRequestException('Set a display name first.');
    const recent = await this.prisma.friendship.count({ where: { requesterId: userId, createdAt: { gt: new Date(Date.now() - 3_600_000) } } });
    if (recent >= 10) throw new HttpException('Too many requests. Try again later.', HttpStatus.TOO_MANY_REQUESTS);
    const target = await this.prisma.user.findUnique({ where: { shareCode: normaliseCode(rawCode) } });
    // Same answer for an unknown code, yourself, or someone without a profile.
    if (!target || target.id === userId || !target.displayName) throw new NotFoundException('No match for that code');

    const existing = await this.prisma.friendship.findFirst({ where: { OR: [{ requesterId: userId, addresseeId: target.id }, { requesterId: target.id, addresseeId: userId }] } });
    if (existing) {
      if (existing.status === 'pending' && existing.addresseeId === userId) await this.prisma.friendship.update({ where: { id: existing.id }, data: { status: 'accepted' } }); // they asked first: connect
      return { status: 'ok' };
    }
    await this.prisma.friendship.create({ data: { requesterId: userId, addresseeId: target.id } });
    return { status: 'ok' };
  }

  async list(userId: string) {
    const rows = await this.prisma.friendship.findMany({ where: { OR: [{ requesterId: userId }, { addresseeId: userId }] }, include: { requester: true, addressee: true } });
    const other = (f: (typeof rows)[number]) => (f.requesterId === userId ? f.addressee : f.requester);
    return {
      friends: rows.filter((f) => f.status === 'accepted').map((f) => ({ userId: other(f).id, displayName: other(f).displayName, sharing: other(f).shareProgress })),
      incoming: rows.filter((f) => f.status === 'pending' && f.addresseeId === userId).map((f) => ({ id: f.id, displayName: f.requester.displayName })),
      outgoing: rows.filter((f) => f.status === 'pending' && f.requesterId === userId).map((f) => ({ id: f.id, displayName: f.addressee.displayName })),
    };
  }

  async accept(userId: string, id: string) {
    const f = await this.prisma.friendship.findUnique({ where: { id } });
    if (!f || f.addresseeId !== userId || f.status !== 'pending') throw new NotFoundException();
    await this.prisma.friendship.update({ where: { id }, data: { status: 'accepted' } });
  }

  /** Decline an incoming request or cancel one you sent. */
  async cancel(userId: string, id: string) {
    const f = await this.prisma.friendship.findUnique({ where: { id } });
    if (!f || f.status !== 'pending' || (f.requesterId !== userId && f.addresseeId !== userId)) throw new NotFoundException();
    await this.prisma.friendship.delete({ where: { id } });
  }

  async remove(userId: string, friendId: string) {
    await this.prisma.friendship.deleteMany({ where: { status: 'accepted', OR: [{ requesterId: userId, addresseeId: friendId }, { requesterId: friendId, addresseeId: userId }] } });
  }

  async board(userId: string, daysRaw: number) {
    const days = boardDays(daysRaw);
    const me = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    if (!me.displayName) throw new ForbiddenException('Set a display name to see the board.');
    const { friends } = await this.list(userId);
    const visible = friends.filter((f) => f.sharing && f.displayName);
    const ids = [userId, ...visible.map((f) => f.userId)];
    const sums = await this.prisma.readingSession.groupBy({ by: ['userId'], where: { userId: { in: ids }, startedAt: { gte: new Date(Date.now() - days * DAY) } }, _sum: { seconds: true, versesRead: true } });
    const by = new Map(sums.map((s) => [s.userId, s._sum]));
    const row = (id: string, name: string) => ({ userId: id, displayName: name, minutes: Math.floor((by.get(id)?.seconds ?? 0) / 60), verses: by.get(id)?.versesRead ?? 0 });
    const rows = [row(userId, me.displayName), ...visible.map((f) => row(f.userId, f.displayName!))];
    return { days, rows: buildBoard(rows, userId), notSharing: friends.filter((f) => !f.sharing).length };
  }
}
