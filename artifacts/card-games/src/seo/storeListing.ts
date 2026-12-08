export const STORE_LISTING = {
  name: 'Card Games: Offline',
  subtitle: 'Free offline card games',
  keywords: 'solitaire,klondike,card games,offline,points,indian card games,teen patti,29,dehla pakad',
  shortDescription: 'Eight free offline card games with no login and points-only scores.',
  longDescription:
    'Take a break with Card Games: Offline, a free collection of classic and Indian card games for Android. Play Solitaire, Teen Patti, 13 Patti, 17 Patti, 7–8, 3–2–5, Twenty-Nine, and Dehla Pakad against computer bots. All scoring is points only.\n\nSolitaire includes Draw 1 and Draw 3, tap or drag moves, undo, hints, auto-complete, a timer, and local progress. Teen Patti has blind and seen turns, side shows, and final shows. 13 Patti and 17 Patti include card arrangement, timed turns, suggestions, and position-by-position reveals. 7–8 and 3–2–5 use a 30-card deck, trump calls, trick targets, and local match scores. Twenty-Nine and Dehla Pakad add partnership play, hidden or deferred trump, card-point contracts, and local team score tracking.\n\nNo login or account is needed. Every game works offline. The app collects no personal or game data and does not upload it. Settings, scores, and unfinished games stay in this Android app’s local storage and are deleted when you uninstall the app. All game values are points only.',
} as const;

export function getStoreListingLengthChecks() {
  const count = (value: string) => Array.from(value.trim()).length;
  return [
    { label: 'Store name ≤30 characters', value: count(STORE_LISTING.name), limit: 30 },
    { label: 'Store subtitle ≤30 characters', value: count(STORE_LISTING.subtitle), limit: 30 },
    { label: 'Store keywords ≤100 characters', value: count(STORE_LISTING.keywords), limit: 100 },
  ].map((item) => ({ ...item, passed: item.value > 0 && item.value <= item.limit }));
}
