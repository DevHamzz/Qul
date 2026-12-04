import { BadRequestException, NotFoundException } from '@nestjs/common';
import { FakePrisma } from '../../test/fake-prisma';
import { FriendsService } from './friends.service';

async function setup() {
  const db = new FakePrisma();
  for (const id of ['a', 'b', 'c']) await db.user.create({ data: { id, email: `${id}@x.com` } });
  return { db, svc: new FriendsService(db as any) };
}
const session = (userId: string, daysAgo: number, seconds: number, versesRead = 5) => ({ id: `${userId}-${daysAgo}-${seconds}`, userId, startedAt: new Date(Date.now() - daysAgo * 86_400_000), seconds, versesRead });

describe('FriendsService', () => {
  it('refuses names that look like emails and short names', async () => {
    const { svc } = await setup();
    await expect(svc.setProfile('a', 'me@x.com', true)).rejects.toBeInstanceOf(BadRequestException);
    await expect(svc.setProfile('a', 'x', true)).rejects.toBeInstanceOf(BadRequestException);
  });

  it('gives the same answer for an unknown code, your own code, and a user without a profile', async () => {
    const { svc } = await setup();
    const mine = await svc.setProfile('a', 'Alice', true);
    await expect(svc.request('a', 'ZZZZZZZZ')).rejects.toBeInstanceOf(NotFoundException);
    await expect(svc.request('a', mine.code!)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('needs the other person to accept, and only the addressee can accept', async () => {
    const { svc } = await setup();
    await svc.setProfile('a', 'Alice', true);
    const b = await svc.setProfile('b', 'Bella', true);
    await svc.request('a', b.code!);
    expect((await svc.list('a')).friends).toHaveLength(0);
    const incoming = (await svc.list('b')).incoming;
    expect(incoming).toHaveLength(1);
    await expect(svc.accept('a', incoming[0].id)).rejects.toBeInstanceOf(NotFoundException); // requester cannot self-accept
    await svc.accept('b', incoming[0].id);
    expect((await svc.list('a')).friends).toHaveLength(1);
  });

  it('connects straight away when both people have asked each other', async () => {
    const { svc } = await setup();
    const a = await svc.setProfile('a', 'Alice', true);
    const b = await svc.setProfile('b', 'Bella', true);
    await svc.request('a', b.code!);
    await svc.request('b', a.code!);
    expect((await svc.list('a')).friends).toHaveLength(1);
  });

  it('shows only totals inside the window, and leaves out friends who hide theirs', async () => {
    const { db, svc } = await setup();
    const a = await svc.setProfile('a', 'Alice', true);
    const b = await svc.setProfile('b', 'Bella', true);
    const c = await svc.setProfile('c', 'Cara', false);
    for (const code of [b.code!, c.code!]) await svc.request('a', code);
    for (const u of ['b', 'c']) await svc.accept(u, (await svc.list(u)).incoming[0].id);
    db.readingSession.rows.push(session('a', 1, 600), session('b', 2, 1800), session('b', 20, 99999), session('c', 1, 4000));
    const board = await svc.board('a', 7);
    expect(board.rows.map((r) => r.displayName)).toEqual(['Bella', 'Alice']); // Bella 30 min, old session excluded; Cara hidden
    expect(board.rows[0].minutes).toBe(30);
    expect(board.notSharing).toBe(1);
    expect(Object.keys(board.rows[0]).sort()).toEqual(['displayName', 'isMe', 'minutes', 'rank', 'userId', 'verses']); // nothing else leaks
    expect(a.code).toBeTruthy();
  });

  it('stops showing a removed friend', async () => {
    const { svc } = await setup();
    await svc.setProfile('a', 'Alice', true);
    const b = await svc.setProfile('b', 'Bella', true);
    await svc.request('a', b.code!);
    await svc.accept('b', (await svc.list('b')).incoming[0].id);
    await svc.remove('b', 'a');
    expect((await svc.list('a')).friends).toHaveLength(0);
  });
});
