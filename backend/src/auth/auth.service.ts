import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import { createHash, randomBytes } from 'crypto';
import { PrismaService } from '../prisma.service';
import { MailService } from './mail.service';
import { MAX_ATTEMPTS, MAX_REQUESTS_PER_HOUR, RESET_TTL_MS, generateCode, hashCode, hashesEqual } from './reset-code';

const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwt: JwtService,
    private config: ConfigService,
    private mail: MailService,
  ) {}

  async register(email: string, password: string) {
    const normalised = email.trim().toLowerCase();
    if (await this.prisma.user.findUnique({ where: { email: normalised } })) {
      // Generic message avoids confirming which emails are registered where possible;
      // a 409 is kept for usability — revisit if enumeration is a concern.
      throw new ConflictException('Unable to register with these details');
    }
    const user = await this.prisma.user.create({
      data: { email: normalised, passwordHash: await argon2.hash(password, { type: argon2.argon2id }) },
    });
    return this.issueTokens(user.id, user.role);
  }

  async login(email: string, password: string) {
    const user = await this.prisma.user.findUnique({ where: { email: email.trim().toLowerCase() } });
    // Same error for unknown email and bad password.
    if (!user || !(await argon2.verify(user.passwordHash, password))) {
      throw new UnauthorizedException('Invalid credentials');
    }
    return this.issueTokens(user.id, user.role);
  }

  /** Rotating refresh tokens: the presented token is revoked and a new pair is issued. */
  async refresh(refreshToken: string) {
    const row = await this.prisma.refreshToken.findUnique({
      where: { tokenHash: sha256(refreshToken) },
      include: { user: true },
    });
    if (!row || row.revokedAt || row.expiresAt < new Date()) {
      if (row?.revokedAt) {
        // Reuse of a revoked token suggests theft: revoke the whole family.
        await this.prisma.refreshToken.updateMany({ where: { userId: row.userId, revokedAt: null }, data: { revokedAt: new Date() } });
      }
      throw new UnauthorizedException('Invalid refresh token');
    }
    await this.prisma.refreshToken.update({ where: { id: row.id }, data: { revokedAt: new Date() } });
    return this.issueTokens(row.userId, row.user.role);
  }

  async logout(refreshToken: string) {
    await this.prisma.refreshToken.updateMany({ where: { tokenHash: sha256(refreshToken), revokedAt: null }, data: { revokedAt: new Date() } });
  }

  /** Hard-deletes the user; every personal table cascades via onDelete: Cascade. */
  async deleteAccount(userId: string, password: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user || !(await argon2.verify(user.passwordHash, password))) {
      throw new UnauthorizedException('Invalid credentials');
    }
    await this.prisma.user.delete({ where: { id: userId } });
  }

  /** Web deletion path (Play requirement): same checks as login, same generic failure message. */
  async deleteByCredentials(email: string, password: string) {
    const user = await this.prisma.user.findUnique({ where: { email: email.trim().toLowerCase() } });
    if (!user || !(await argon2.verify(user.passwordHash, password))) throw new UnauthorizedException('Invalid credentials');
    await this.prisma.user.delete({ where: { id: user.id } });
  }

  /** Always resolves the same way, whether or not the email exists, so it cannot be used to find accounts. */
  async forgotPassword(email: string) {
    const user = await this.prisma.user.findUnique({ where: { email: email.trim().toLowerCase() } });
    if (!user) return;
    const recent = await this.prisma.passwordReset.count({ where: { userId: user.id, createdAt: { gt: new Date(Date.now() - 3_600_000) } } });
    if (recent >= MAX_REQUESTS_PER_HOUR) return;
    const code = generateCode();
    await this.prisma.passwordReset.create({ data: { userId: user.id, codeHash: hashCode(user.id, code), expiresAt: new Date(Date.now() + RESET_TTL_MS) } });
    await this.mail.sendResetCode(user.email, code).catch(() => {}); // delivery failure must not reveal anything
  }

  async resetPassword(email: string, code: string, newPassword: string) {
    const fail = () => new UnauthorizedException('Invalid or expired code');
    const user = await this.prisma.user.findUnique({ where: { email: email.trim().toLowerCase() } });
    if (!user) throw fail();
    const reset = await this.prisma.passwordReset.findFirst({ where: { userId: user.id, usedAt: null, expiresAt: { gt: new Date() } }, orderBy: { createdAt: 'desc' } });
    if (!reset || reset.attempts >= MAX_ATTEMPTS) throw fail();
    await this.prisma.passwordReset.update({ where: { id: reset.id }, data: { attempts: { increment: 1 } } }); // count every try
    if (!hashesEqual(reset.codeHash, hashCode(user.id, code))) throw fail();
    const passwordHash = await argon2.hash(newPassword, { type: argon2.argon2id });
    await this.prisma.$transaction([
      this.prisma.user.update({ where: { id: user.id }, data: { passwordHash } }),
      this.prisma.passwordReset.updateMany({ where: { userId: user.id, usedAt: null }, data: { usedAt: new Date() } }),
      this.prisma.refreshToken.updateMany({ where: { userId: user.id, revokedAt: null }, data: { revokedAt: new Date() } }), // sign out everywhere
    ]);
  }

  private async issueTokens(userId: string, role: string) {
    const accessToken = await this.jwt.signAsync(
      { sub: userId, role },
      { secret: this.config.getOrThrow('JWT_ACCESS_SECRET'), expiresIn: Number(this.config.get('ACCESS_TTL_SECONDS') ?? 900) },
    );
    const refreshToken = randomBytes(48).toString('base64url');
    const days = Number(this.config.get('REFRESH_TTL_DAYS') ?? 30);
    await this.prisma.refreshToken.create({
      data: { userId, tokenHash: sha256(refreshToken), expiresAt: new Date(Date.now() + days * 86_400_000) },
    });
    return { accessToken, refreshToken };
  }
}
