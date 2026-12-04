import TrackPlayer, { AppKilledPlaybackBehavior, Capability, Event, State as PState } from 'react-native-track-player';
import { create } from 'zustand';
import { AudioVerse, getAudio } from '@/data/content';
import { addListening } from '@/data/userDb';
import { activeWordIndex, nextAyahToPlay, RepeatRange } from '@/logic/player';

/**
 * Playback lives at module level, not in a screen, so audio keeps going when the user navigates.
 * Uses react-native-track-player: Android foreground media service, lock-screen / notification controls
 * (play, pause, previous/next verse, seek) and iOS now-playing. This is a NATIVE module, so it needs a
 * development build (`npx expo prebuild` + `npx expo run:android`, or EAS); it will not run in Expo Go.
 * Streams the reciter's chapter file; nothing is downloaded (offline audio needs a licence check).
 * Verse and word timestamps are milliseconds from the start of the chapter file (QUL's exporter field names
 * are duration_ms / start / end). UNTESTED on a device: verify seeking and the remote buttons first.
 */
type State = {
  reciterId: number | null;
  surahId: number | null;
  loading: boolean;
  playing: boolean;
  positionMs: number;
  durationMs: number;
  currentAyah: number | null;
  currentWord: number | null;
  rate: number;
  range: RepeatRange | null;
  pass: number;
  sleepEndsAt: number | null;
  error: string | null;
};

export const useAudio = create<State>(() => ({
  reciterId: null, surahId: null, loading: false, playing: false, positionMs: 0, durationMs: 0,
  currentAyah: null, currentWord: null, rate: 1, range: null, pass: 1, sleepEndsAt: null, error: null,
}));
const set = useAudio.setState;
const get = useAudio.getState;

let ready = false;
let verses: AudioVerse[] = [];
let sleepTimer: ReturnType<typeof setTimeout> | null = null;
let sessionStart = 0;
let playedMs = 0;
let lastTick = 0;
let rangeSeeking = false;

async function flush() {
  const { surahId, reciterId } = get();
  if (surahId != null && playedMs > 0) await addListening(sessionStart, playedMs / 1000, surahId, reciterId).catch(() => {});
  playedMs = 0;
}

const seekMs = (ms: number) => TrackPlayer.seekTo(Math.max(0, ms) / 1000);

/** Called ~4x/second with the player position. */
function onProgress(pos: number, durationMs: number, isPlaying: boolean) {
  const now = Date.now();
  if (isPlaying) { if (lastTick) playedMs += Math.min(now - lastTick, 1000); lastTick = now; } else lastTick = 0;

  const v = verses.find((x) => pos >= x.startMs && pos < x.endMs);
  const word = v?.segments ? activeWordIndex(v.segments, pos) : null;
  set({ positionMs: pos, durationMs: durationMs || get().durationMs, playing: isPlaying, currentAyah: v?.ayah ?? get().currentAyah, currentWord: word });

  const { range, pass } = get();
  if (range && v && !rangeSeeking) {
    const first = verses.find((x) => x.ayah === range.from);
    const last = verses.find((x) => x.ayah === range.to);
    if (!first || !last) return;
    if (v.ayah < range.from) { rangeSeeking = true; seekMs(first.startMs).finally(() => (rangeSeeking = false)); }
    else if (v.ayah > range.to || (v.ayah === range.to && pos >= last.endMs - 80)) {
      const next = nextAyahToPlay(range, range.to, pass);
      rangeSeeking = true;
      if (next) { set({ pass: next.pass }); seekMs(first.startMs).finally(() => (rangeSeeking = false)); }
      else TrackPlayer.pause().finally(() => (rangeSeeking = false));
    }
  }
}

/** Registered once; also wires the lock-screen buttons through playbackService.ts. */
export async function setupPlayer() {
  if (ready) return;
  try { await TrackPlayer.setupPlayer({ autoHandleInterruptions: true }); } catch (e: any) { if (!String(e?.message).includes('already been initialized')) throw e; }
  await TrackPlayer.updateOptions({
    capabilities: [Capability.Play, Capability.Pause, Capability.SkipToNext, Capability.SkipToPrevious, Capability.SeekTo],
    compactCapabilities: [Capability.Play, Capability.Pause, Capability.SkipToNext],
    progressUpdateEventInterval: 0.25,
    android: { appKilledPlaybackBehavior: AppKilledPlaybackBehavior.StopPlaybackAndRemoveNotification },
  });
  TrackPlayer.addEventListener(Event.PlaybackProgressUpdated, (e) => onProgress(e.position * 1000, e.duration * 1000, get().playing));
  TrackPlayer.addEventListener(Event.PlaybackState, (e) => {
    const playing = e.state === PState.Playing;
    set({ playing });
    if (!playing) { lastTick = 0; if (e.state === PState.Ended || e.state === PState.Paused) void flush(); }
  });
  ready = true;
}

export async function load(reciterId: number, surahId: number, reciterName?: string) {
  set({ loading: true, error: null, currentAyah: null, currentWord: null });
  try {
    await flush();
    await setupPlayer();
    await TrackPlayer.reset();
    const a = await getAudio(reciterId, surahId);
    if (!a) throw new Error('No audio for this reciter and surah in the installed content.');
    verses = a.verses;
    await TrackPlayer.add({ url: a.url, title: `Surah ${surahId}`, artist: reciterName ?? 'Qur\'an recitation', duration: a.durationMs ? a.durationMs / 1000 : undefined });
    await TrackPlayer.setRate(get().rate);
    sessionStart = Date.now();
    set({ reciterId, surahId, loading: false, durationMs: a.durationMs ?? 0, positionMs: 0, pass: 1 });
  } catch (e: any) {
    set({ loading: false, error: e?.message ?? 'Could not load audio' });
  }
}

export const play = () => TrackPlayer.play();
export const pause = async () => { await TrackPlayer.pause(); await flush(); };
export const seek = (ms: number) => seekMs(ms);
export function seekToAyah(delta: 1 | -1) {
  const cur = verses.findIndex((v) => v.ayah === get().currentAyah);
  const target = verses[Math.min(verses.length - 1, Math.max(0, (cur < 0 ? 0 : cur) + delta))];
  if (target) void seek(target.startMs);
}
export async function setRate(rate: number) { set({ rate }); if (ready) await TrackPlayer.setRate(rate); }
export function setRange(range: RepeatRange | null) {
  set({ range, pass: 1 });
  const first = range && verses.find((v) => v.ayah === range.from);
  if (first) void seek(first.startMs);
}
export function startSleep(minutes: number) {
  cancelSleep();
  set({ sleepEndsAt: Date.now() + minutes * 60_000 });
  sleepTimer = setTimeout(() => { void pause(); set({ sleepEndsAt: null }); }, minutes * 60_000);
}
export function cancelSleep() {
  if (sleepTimer) clearTimeout(sleepTimer);
  sleepTimer = null;
  set({ sleepEndsAt: null });
}
