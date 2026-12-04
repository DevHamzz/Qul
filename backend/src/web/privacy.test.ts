import assert from 'node:assert/strict';
import { renderPrivacyHtml } from './privacy.ts';
const html = renderPrivacyHtml({ operator: 'A & B <Ltd>', contactEmail: 'p@example.com', effective: '1 January 2027' });
assert.ok(html.includes('A &amp; B &lt;Ltd&gt;'));            // operator text is escaped
assert.ok(html.includes('mailto:p@example.com'));
for (const must of ['argon2id', 'account-deletion', 'Friends', 'Crash reports', 'under 13']) assert.ok(html.includes(must), must);
console.log('privacy tests passed');
