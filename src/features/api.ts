import * as SecureStore from 'expo-secure-store';
import { usePrefs } from '@/state/prefs';

/** Backend base URL. Set EXPO_PUBLIC_API_URL (https in production). No secrets live in the app. */
export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? '';
export const apiConfigured = API_URL.length > 0;
/** Public page with the web deletion form (Play Data safety requires a URL). */
export const DELETION_URL = apiConfigured ? `${API_URL.replace(/\/$/, '')}/account-deletion` : '';

const K_ACCESS = 'qul.access';
const K_REFRESH = 'qul.refresh';
type Tokens = { accessToken: string; refreshToken: string };

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

async function saveTokens(t: Tokens) {
  await SecureStore.setItemAsync(K_ACCESS, t.accessToken);
  await SecureStore.setItemAsync(K_REFRESH, t.refreshToken);
}
export async function clearTokens() {
  await SecureStore.deleteItemAsync(K_ACCESS);
  await SecureStore.deleteItemAsync(K_REFRESH);
}
export async function isSignedIn() { return (await SecureStore.getItemAsync(K_REFRESH)) !== null; }

async function raw(path: string, init: RequestInit & { token?: string }) {
  if (!apiConfigured) throw new ApiError(0, 'The account server is not configured in this build.');
  let res: Response;
  try {
    res = await fetch(`${API_URL.replace(/\/$/, '')}${path}`, {
      ...init,
      headers: { 'Content-Type': 'application/json', ...(init.token ? { Authorization: `Bearer ${init.token}` } : {}) },
    });
  } catch {
    throw new ApiError(0, 'Could not reach the server. Check your connection.');
  }
  if (res.status === 204) return null;
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, typeof body?.message === 'string' ? body.message : Array.isArray(body?.message) ? body.message[0] : 'Request failed');
  return body;
}

async function refresh(): Promise<string | null> {
  const refreshToken = await SecureStore.getItemAsync(K_REFRESH);
  if (!refreshToken) return null;
  try {
    const t = (await raw('/auth/refresh', { method: 'POST', body: JSON.stringify({ refreshToken }) })) as Tokens;
    await saveTokens(t);
    return t.accessToken;
  } catch (e) {
    if (e instanceof ApiError && (e.status === 401 || e.status === 403)) await clearTokens(); // revoked: signed out
    return null;
  }
}

/** Authenticated call: one transparent refresh on 401. */
export async function authed(path: string, init: RequestInit = {}) {
  let token = await SecureStore.getItemAsync(K_ACCESS);
  try {
    if (!token) throw new ApiError(401, 'Not signed in');
    return await raw(path, { ...init, token });
  } catch (e) {
    if (!(e instanceof ApiError) || e.status !== 401) throw e;
    token = await refresh();
    if (!token) throw new ApiError(401, 'Please sign in again.');
    return raw(path, { ...init, token });
  }
}

export async function register(email: string, password: string) {
  const t = (await raw('/auth/register', { method: 'POST', body: JSON.stringify({ email, password }) })) as Tokens;
  await saveTokens(t);
  usePrefs.getState().update({ accountEmail: email.trim().toLowerCase() });
}
export async function login(email: string, password: string) {
  const t = (await raw('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) })) as Tokens;
  await saveTokens(t);
  usePrefs.getState().update({ accountEmail: email.trim().toLowerCase(), lastSyncAt: 0, lastPullAt: 0 });
}
export async function logout() {
  const refreshToken = await SecureStore.getItemAsync(K_REFRESH);
  if (refreshToken) await raw('/auth/logout', { method: 'POST', body: JSON.stringify({ refreshToken }) }).catch(() => {});
  await clearTokens();
  usePrefs.getState().update({ accountEmail: null, lastSyncAt: 0, lastPullAt: 0 });
}
/** Server-side deletion (password re-check). Local data is left alone unless the caller wipes it. */
export async function deleteAccount(password: string) {
  await authed('/auth/account', { method: 'DELETE', body: JSON.stringify({ password }) });
  await clearTokens();
  usePrefs.getState().update({ accountEmail: null, lastSyncAt: 0, lastPullAt: 0 });
}

/** Always succeeds from the user's view (the server never reveals whether the email exists). */
export async function requestPasswordReset(email: string) {
  await raw('/auth/forgot-password', { method: 'POST', body: JSON.stringify({ email }) });
}
export async function resetPassword(email: string, code: string, newPassword: string) {
  await raw('/auth/reset-password', { method: 'POST', body: JSON.stringify({ email, code, newPassword }) });
}

// ───────── Friends (opt-in; see backend/src/friends) ─────────
export type FriendProfile = { displayName: string | null; shareProgress: boolean; code: string | null };
export type FriendsList = {
  friends: { userId: string; displayName: string | null; sharing: boolean }[];
  incoming: { id: string; displayName: string | null }[];
  outgoing: { id: string; displayName: string | null }[];
};
export type BoardRow = { userId: string; displayName: string; minutes: number; verses: number; rank: number; isMe: boolean };
export const friendsApi = {
  profile: () => authed('/friends/profile') as Promise<FriendProfile>,
  setProfile: (displayName: string, shareProgress: boolean) => authed('/friends/profile', { method: 'PUT', body: JSON.stringify({ displayName, shareProgress }) }) as Promise<FriendProfile>,
  rotate: () => authed('/friends/rotate-code', { method: 'POST' }) as Promise<FriendProfile>,
  request: (code: string) => authed('/friends/request', { method: 'POST', body: JSON.stringify({ code }) }),
  list: () => authed('/friends') as Promise<FriendsList>,
  accept: (id: string) => authed(`/friends/requests/${id}/accept`, { method: 'POST' }),
  cancel: (id: string) => authed(`/friends/requests/${id}`, { method: 'DELETE' }),
  remove: (userId: string) => authed(`/friends/${userId}`, { method: 'DELETE' }),
  board: () => authed('/friends/board/week?days=7') as Promise<{ days: number; rows: BoardRow[]; notSharing: number }>,
};
