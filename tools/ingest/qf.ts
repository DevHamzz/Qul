/** Shared Quran Foundation client: Client Credentials auth, x-auth-token/x-client-id headers, bounded backoff. */
export const env = (k: string) => {
  const v = process.env[k];
  if (!v) throw new Error(`missing env ${k}`);
  return v;
};
export const HOST = process.env.QF_ENV === 'production' ? 'https://apis.quran.foundation' : 'https://apis-prelive.quran.foundation';
export const clientId = env('QF_CLIENT_ID');
export const translationIds = (process.env.TRANSLATION_IDS ?? '').split(',').filter(Boolean);

let token = '';
export async function auth() {
  const res = await fetch(`${env('QF_AUTH_URL')}/oauth2/token`, {
    method: 'POST',
    headers: {
      'content-type': 'application/x-www-form-urlencoded',
      authorization: `Basic ${Buffer.from(`${clientId}:${env('QF_CLIENT_SECRET')}`).toString('base64')}`,
    },
    body: 'grant_type=client_credentials&scope=content',
  });
  if (!res.ok) throw new Error(`auth failed ${res.status}`);
  token = (await res.json()).access_token;
}

/** Bounded exponential backoff with jitter on 429/5xx; one re-auth on 401 (per the docs). */
export async function get(path: string, retries = 5): Promise<any> {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(`${HOST}${path}`, { headers: { 'x-auth-token': token, 'x-client-id': clientId } });
    if (res.ok) return res.json();
    if (res.status === 401 && attempt === 0) { await auth(); continue; }
    if ((res.status === 429 || res.status >= 500) && attempt < retries) {
      await new Promise((r) => setTimeout(r, 2 ** attempt * 500 + Math.random() * 250));
      continue;
    }
    throw new Error(`${path} → ${res.status}`);
  }
}

