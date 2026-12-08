---
name: Expo Router static SEO
description: Ensure metadata and structured data are present in Expo Router static web exports.
---

For Expo Router SDK 58 static web output, `expo-router/head` can update metadata in the running browser, but its tags were absent from the generated HTML. Export a route-level `generateMetadata` function for each public route and return the supported metadata shape from `expo-server`; the dynamic rules route must use its route params. Put JSON-LD in a body `<script type="application/ld+json">` so the static renderer includes it.

**Why:** Search crawlers and the SEO scan need titles, descriptions, canonicals, social tags, and structured data in the initial HTML, not only after hydration.

**How to apply:** Verify the actual `expo export --platform web` HTML for every route. Do not rely on a successful TypeScript check or a client-only screenshot to prove static metadata exists. Expo preview domains may serve at `/` even when an artifact declares a preview path; use the optional `EXPO_PUBLIC_SEO_BASE_PATH` only when the public site truly lives below a prefix.
