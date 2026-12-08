---
name: Expo audio and server rendering
description: Avoid web/server rendering failures when an Android Expo screen uses expo-audio.
---

Mount `useAudioPlayer` only inside a component rendered on Android. Expo Router's web static renderer runs in Node, where the global `Audio` constructor is unavailable; calling the audio hook during server rendering breaks route export and can leave the browser preview blank.

**Why:** The Android app needs a local card sound, while Replit's Expo workflow also renders web previews and Expo Router statically renders its routes.

**How to apply:** Keep audio hooks behind a `Platform.OS === 'android'` component boundary. For playback-only apps, disable Android recording and background playback permissions. Verify Android and web exports after changing audio setup.
