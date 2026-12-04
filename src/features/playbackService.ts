import TrackPlayer, { Event } from 'react-native-track-player';
import { pause, play, seek, seekToAyah } from './audioService';

/** Runs in the background when the screen is off: handles lock-screen / notification / headset buttons. */
export async function PlaybackService() {
  TrackPlayer.addEventListener(Event.RemotePlay, () => void play());
  TrackPlayer.addEventListener(Event.RemotePause, () => void pause());
  TrackPlayer.addEventListener(Event.RemoteNext, () => seekToAyah(1));
  TrackPlayer.addEventListener(Event.RemotePrevious, () => seekToAyah(-1));
  TrackPlayer.addEventListener(Event.RemoteSeek, (e) => void seek(e.position * 1000));
}
