import { CanActivate, ExecutionContext, Injectable, UnauthorizedException, createParamDecorator } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';

@Injectable()
export class JwtGuard implements CanActivate {
  constructor(private jwt: JwtService, private config: ConfigService) {}

  async canActivate(ctx: ExecutionContext) {
    const req = ctx.switchToHttp().getRequest();
    const header: string | undefined = req.headers['authorization'];
    if (!header?.startsWith('Bearer ')) throw new UnauthorizedException();
    try {
      req.user = await this.jwt.verifyAsync(header.slice(7), { secret: this.config.getOrThrow('JWT_ACCESS_SECRET') });
      return true;
    } catch {
      throw new UnauthorizedException();
    }
  }
}

/** Controllers must scope every private query by this id: `where: { userId, ... }`. */
export const CurrentUserId = createParamDecorator((_d, ctx: ExecutionContext) => ctx.switchToHttp().getRequest().user.sub as string);
