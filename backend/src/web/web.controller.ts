import { Body, Controller, Get, Header, HttpCode, Post, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Throttle } from '@nestjs/throttler';
import { AuthService } from '../auth/auth.service';
import { DeleteByCredentialsDto } from '../auth/dto';
import { renderPrivacyHtml } from './privacy';

const page = (body: string) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Delete your QUL account</title>
<style>body{font:16px/1.5 system-ui,sans-serif;background:#FFF7E8;color:#171717;margin:0;padding:24px}main{max-width:480px;margin:auto;background:#fff;border:3px solid #171717;box-shadow:6px 6px 0 #171717;border-radius:10px;padding:24px}
label{display:block;font-weight:700;margin-top:16px}input{width:100%;box-sizing:border-box;min-height:48px;font-size:16px;padding:8px;border:3px solid #171717;border-radius:10px}
button{margin-top:20px;min-height:48px;padding:0 20px;font-size:16px;font-weight:700;background:#F6D66B;border:3px solid #171717;border-radius:10px;box-shadow:4px 4px 0 #171717}</style></head><body><main>${body}</main></body></html>`;

/** Public account-deletion page required by Google Play's Data safety form. Hosted at /account-deletion. */
@Controller()
export class WebController {
  constructor(private auth: AuthService, private config: ConfigService) {}

  /** Public privacy policy URL for the Play listing. Refuses to serve until the operator details are configured. */
  @Get('privacy')
  @Header('Content-Type', 'text/html; charset=utf-8')
  privacy() {
    const operator = this.config.get<string>('PRIVACY_OPERATOR_NAME');
    const contactEmail = this.config.get<string>('PRIVACY_CONTACT_EMAIL');
    const effective = this.config.get<string>('PRIVACY_EFFECTIVE_DATE');
    if (!operator || !contactEmail || !effective) throw new ServiceUnavailableException('Privacy policy not configured');
    return renderPrivacyHtml({ operator, contactEmail, effective });
  }

  @Get('account-deletion')
  @Header('Content-Type', 'text/html; charset=utf-8')
  form() {
    return page(`<h1>Delete your QUL account</h1>
<p>This permanently deletes your account and the data synced to it (bookmarks, collections, notes, vocabulary and memorisation progress, reading and listening history, friend connections). Data stored only on your phone is not affected; remove it by uninstalling the app or clearing its storage. Deletion cannot be undone.</p>
<form method="post" action="/account-deletion"><label for="e">Email</label><input id="e" name="email" type="email" required autocomplete="email">
<label for="p">Password</label><input id="p" name="password" type="password" required autocomplete="current-password"><button type="submit">Delete my account</button></form>
<p>Forgot your password or no longer have access? Contact the support address listed on the app's Google Play page.</p>`);
  }

  @Throttle({ default: { ttl: 60_000, limit: 5 } })
  @HttpCode(200)
  @Post('account-deletion')
  @Header('Content-Type', 'text/html; charset=utf-8')
  async submit(@Body() dto: DeleteByCredentialsDto) {
    try {
      await this.auth.deleteByCredentials(dto.email, dto.password);
      return page('<h1>Account deleted</h1><p>Your QUL account and its synced data have been deleted.</p>');
    } catch {
      return page('<h1>Could not delete</h1><p>The email or password did not match. Nothing was deleted.</p><p><a href="/account-deletion">Try again</a></p>');
    }
  }
}
