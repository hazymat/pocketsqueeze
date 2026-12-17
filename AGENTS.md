# PocketSqueeze: working notes

Lyrion Music Server app for iPhone and iPad (later also its own player). Expo + React Native, TypeScript, built in the cloud with EAS (no Mac).

UI and UX: follow Rules for every app in https://github.com/hazymat/sift/blob/main/docs/ui-consistency.md (undo pill with doughnut, never confirm, every press shows, settings as panels, phone bottom bar, hints under boxes). A change here that adds or alters a shared pattern updates that section in the same piece of work. User-facing text never mentions other apps.

## Expo changes every SDK: don't trust memory

Check the `expo` major in `package.json`, then read https://docs.expo.dev/versions/v<major>.0.0/ (and https://docs.expo.dev/llms.txt) before touching an Expo or React Native API. Add packages with `npx expo install <package>` (with `EXPO_OFFLINE=1` if api.expo.dev is blocked). Never hand-edit `ios/` or `android/`; configure in `app.json` and config plugins.

## Phases

1. Remote control (now): connect by address, Now playing (VU meters, seek, volume), Up next / Album, Albums, Artists, Search, Play on sheet. Runs in Expo Go.
2. Development build + TestFlight via EAS (needs Apple Developer + Expo accounts).
3. Built-in "This iPhone" player: Squeezelite-style SlimProto client, background audio, lock-screen controls, real VU levels. Needs native code, so dev build only.
4. Server discovery on the network (UDP 3483), iPad layout, Lyrics/Artist tabs.

## Layout

- Native navigation (Expo Router native stacks, large titles, native search bars, edge swipe back, Play on as a native form sheet), but our own solid bottom bar (Now playing, Albums, Artists, Search, More; blue-edged active tile, mini player above): Mat rejected the iOS 26 glass tab bar.
- Search on a page has a This view / Everything switch; Everything shows grouped Artists, Albums, Songs.
- More holds every area not on the bar (New music, Playlists, Folders, Favourites, Radio, Apps via one generic Lyrion menu browser, Settings). Hold and drag a More item onto a bar tile to swap it in; hold a bar tile and drag to reorder (`src/components/bar.tsx`, remembered in AsyncStorage `bar_items`).
- `src/app/`: routes. `(tabs)/<tab>/` each a stack; album/artist pages are pushed inside the tab they were opened from.
- `src/lyrion.ts`: JSON-RPC client (`/jsonrpc.js`, `slim.request`), cover URLs, formatting.
- `src/store.tsx`: server, chosen player, status polling (1 s on Now playing, 4 s elsewhere), pill.
- `src/screens/`, `src/components/`: screens and shared pieces.
- `scripts/mock-lyrion.mjs`: pretend server (CORS on) for trying the app in a browser: `npm run mock`, then `npm run web` and connect to `localhost:9000`.
- Every push to main publishes an EAS Update (`.eas/workflows/publish-update.yml`), opened in Expo Go.

## Git identity (required)

Never credit Claude/Anthropic anywhere: no `Co-Authored-By` trailers, no "Generated with" lines, no session links. Before the first commit in any clone: `git config user.name hazymat && git config user.email 7063284+hazymat@users.noreply.github.com`. Public repo: no private hostnames, IPs or paths.

## Code style

- Compact code, descriptive variable names (no single-letter names), concise useful comments only.
- No spread operator.
- Run `npx tsc --noEmit` before pushing.
