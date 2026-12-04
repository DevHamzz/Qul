import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';

/** SMTP only; credentials come from server env (SMTP_URL, MAIL_FROM), never the app. */
@Injectable()
export class MailService {
  private log = new Logger(MailService.name);
  constructor(private config: ConfigService) {}

  get configured() { return !!this.config.get('SMTP_URL') && !!this.config.get('MAIL_FROM'); }

  async sendResetCode(to: string, code: string) {
    if (!this.configured) { this.log.warn('Password reset requested but SMTP_URL / MAIL_FROM are not set; no email sent.'); return; }
    const t = nodemailer.createTransport(this.config.getOrThrow<string>('SMTP_URL'));
    await t.sendMail({
      from: this.config.getOrThrow<string>('MAIL_FROM'), to,
      subject: 'Your QUL password reset code',
      text: `Your QUL password reset code is ${code}\n\nIt expires in 30 minutes and works once. If you did not ask for this, ignore this email; your password has not changed.`,
    });
  }
}
