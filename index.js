import 'expo-router/entry';
import TrackPlayer from 'react-native-track-player';
import { PlaybackService } from './src/features/playbackService';

TrackPlayer.registerPlaybackService(() => PlaybackService);
