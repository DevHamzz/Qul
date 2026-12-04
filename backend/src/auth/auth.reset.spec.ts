import { UnauthorizedException } from '@nestjs/common';
import { FakePrisma } from '../../test/fake-prisma';
import { AuthService } from './auth.service';
import { generateCode, hashCode } from './reset-code';

async function setup() {
  const db = new FakePrisma();
  await db.user.create({ data: { id: 'u1', email: 'a@x.com', passwordHash: 'old' } });
  await db.refreshToken.create({ data: { userId: 'u1' } });
  const sent: string[] = [];
  const mail = { sendResetCode: async (_to: string, code: string) => { sent.push(code); } };
  const svc = new AuthService(db as any, {} as any, { get: () => undefined, getOrThrow: () => 'x' } as any, mail as any);
  return { db, svc, sent };
}

describe('password reset', () => {
  it('sends nothing and reveals nothing for an unknown email', async () => {
    const { svc, sent, db } = await setup();
    await svc.forgotPassword('nobody@x.com');
    expect(sent).toHaveLength(0);
    expect(db.passwordReset.rows).toHaveLength(0);
  });

  it('caps reset requests per hour', async () => {
    const { svc, sent } = await setup();
    for (let i = 0; i < 6; i++) await svc.forgotPassword('a@x.com');
    expect(sent).toHaveLength(3);
  });

  it('accepts the right code once, changes the password and signs out all devices', async () => {
    const { svc, sent, db } = await setup();
    await svc.forgotPassword('a@x.com');
    await svc.resetPassword('a@x.com', sent[0], 'a-new-long-password');
    expect(db.user.rows[0].passwordHash).not.toBe('old');
    expect(db.refreshToken.rows.every((t) => t.revokedAt)).toBe(true);
    await expect(svc.resetPassword('a@x.com', sent[0], 'another-long-password')).rejects.toBeInstanceOf(UnauthorizedException); // single use
  });

  it('locks a code after 5 wrong tries even if the right one follows', async () => {
    const { svc, sent } = await setup();
    await svc.forgotPassword('a@x.com');
    for (let i = 0; i < 5; i++) await expect(svc.resetPassword('a@x.com', 'WRONGCODE', 'a-new-long-password')).rejects.toBeInstanceOf(UnauthorizedException);
    await expect(svc.resetPassword('a@x.com', sent[0], 'a-new-long-password')).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects an expired code', async () => {
    const { svc, db } = await setup();
    const code = generateCode();
    await db.passwordReset.create({ data: { userId: 'u1', codeHash: hashCode('u1', code), expiresAt: new Date(Date.now() - 1000) } });
    await expect(svc.resetPassword('a@x.com', code, 'a-new-long-password')).rejects.toBeInstanceOf(UnauthorizedException);
  });
});
