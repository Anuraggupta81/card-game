import React, { useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { useAudioPlayer } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import { loadSettings } from '../storage';

function AndroidFeedback({
  enabled,
  token,
  sound,
}: {
  enabled: boolean;
  token: string | number;
  sound: boolean;
}) {
  const player = useAudioPlayer(require('../../assets/audio/card-tap.wav'));
  const previousToken = useRef(token);

  useEffect(() => {
    if (previousToken.current === token) return;
    previousToken.current = token;
    void Haptics.selectionAsync().catch(() => undefined);
    if (!enabled || !sound) return;
    player.volume = 0.3;
    void player.seekTo(0).then(() => player.play()).catch(() => undefined);
  }, [enabled, player, token]);

  return null;
}

export function GameFeedback({ token, sound = true }: { token: string | number; sound?: boolean }) {
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    let mounted = true;
    void loadSettings().then((settings) => {
      if (mounted) setEnabled(settings.soundEnabled);
    }).catch(() => undefined);
    return () => {
      mounted = false;
    };
  }, []);

  // expo-audio's native player must never be part of Expo web's server render tree.
  if (Platform.OS !== 'android') return null;
  return <AndroidFeedback enabled={enabled} sound={sound} token={token} />;
}
