export type PolicyInfo = { operator: string; contactEmail: string; effective: string };

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

/**
 * Privacy policy text that matches what this codebase actually does. It is rendered from server env values so a
 * policy with blank contact details can never go live. It is a starting point, not legal advice: have it reviewed,
 * and update it whenever data handling changes.
 */
export function renderPrivacyHtml(i: PolicyInfo): string {
  const op = esc(i.operator), mail = esc(i.contactEmail);
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>QUL privacy policy</title>
<style>body{font:16px/1.6 system-ui,sans-serif;background:#FFF7E8;color:#171717;margin:0;padding:24px}main{max-width:720px;margin:auto;background:#fff;border:3px solid #171717;box-shadow:6px 6px 0 #171717;border-radius:10px;padding:24px}h2{margin-top:28px}</style></head><body><main>
<h1>QUL privacy policy</h1>
<p>Effective ${esc(i.effective)}. QUL is operated by ${op}. Contact: <a href="mailto:${mail}">${mail}</a>.</p>

<h2>Using QUL without an account</h2>
<p>You can use QUL without creating an account. In that case your reading history, bookmarks, notes, vocabulary and memorisation progress, settings and reminders stay on your phone. We do not receive them.</p>

<h2>If you create an account</h2>
<p>We collect your email address and a password (stored only as a salted argon2id hash). If you sign in, the following sync to our server so they appear on your other devices: bookmarks and collections, notes and reflections, vocabulary and memorisation progress (including the memorisation status you set yourself), and your reading and listening history (when, how long, which surah). We use this only to provide the app and its sync. We do not sell it, use it for advertising, or share it for marketing.</p>

<h2>Friends (optional)</h2>
<p>If you turn on friends, you choose a display name (shown instead of your email) and whether others can see your weekly totals. Accepted friends can then see only your minutes and verses read in the last 7 days. They never see which verses you read, your notes, streaks or reading times. You can hide your totals, change your code, or remove a friend at any time.</p>

<h2>Crash reports (optional, off by default)</h2>
<p>If you turn on crash reports in Profile, anonymous crash details are sent to our error-reporting provider. They contain no account details, verses, notes or reading history.</p>

<h2>Audio</h2>
<p>Recitation audio is streamed from the server named in the app's content data, so that server can see your IP address when you play audio.</p>

<h2>Technical data</h2>
<p>Our server processes your IP address and request metadata to deliver the service, limit abuse and keep it secure. Password-reset emails are sent through our email provider.</p>

<h2>Service providers</h2>
<p>We use hosting, database and email providers to run the service, and an error-reporting provider only if you turn on crash reports. They process data on our behalf and only for those purposes.</p>

<h2>Notifications</h2>
<p>Reminders are scheduled on your phone. They are optional, and we do not send push messages from a server.</p>

<h2>Keeping and deleting your data</h2>
<p>You can delete your account in the app (Profile, then Delete account) or on the web at <code>/account-deletion</code>. Deleting removes your account and everything synced to it from our database. Backups are overwritten on our normal rotation. Data stored only on your phone is removed by uninstalling the app or clearing its storage.</p>

<h2>Security</h2>
<p>Traffic to our server uses HTTPS. Passwords are hashed, and sign-in tokens are stored in your phone's secure storage. No system is perfectly secure.</p>

<h2>Children</h2>
<p>QUL is not directed at children under 13 and we do not knowingly collect their personal data. If you believe a child has created an account, contact us and we will delete it.</p>

<h2>Your rights</h2>
<p>Depending on where you live you may have rights to access, correct, export or delete your data, or to object to processing. Email us and we will respond within a reasonable time.</p>

<h2>Changes</h2>
<p>If we change how data is handled we will update this page and its effective date.</p>
</main></body></html>`;
}
