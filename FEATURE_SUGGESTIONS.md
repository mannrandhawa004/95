# Record Wall - Feature Suggestions

## Current App Snapshot

This project is a React + Vite music experience ("Record Wall") with a visual room/stage UI.

**Key files inspected:**
- `src/App.jsx` - main stage, cover strip, shelf spines, record selection, keyboard/drag/wheel interactions.
- `src/Player.jsx` - YouTube IFrame playback, Apple Music embed fallback, catalog video lookup, basic controls.
- `src/Library.jsx` - search results, playlist UI, create/add/remove flows (currently not wired into `App.jsx`).
- `src/catalog.js` - iTunes/Apple catalog search, wall search, music video lookup.
- `src/records.js` - curated cover records and generated shelf sleeves.
- `src/playlists.js` - localStorage playlist persistence helpers.
- `src/styles.css` - stage, record, shelf, and player styling.

**Already implemented:**
- Draggable/scrollable cover strip with focused cover.
- Shelf spine browsing and record pull-out animation.
- YouTube playback when `youtube` ID exists; Apple Music/embed fallback handling.
- Keyboard shortcuts: `ArrowLeft/ArrowRight`, `Space` (play/pause), `Escape` (close/return).
- Search/playlist components and storage helpers exist, but are not integrated into the main app flow.

## Suggested Features

### 1. Quick Wins (High Impact, Low/Medium Effort)

#### 1.1 Wire Up Library/Search/Playlists
- **What:** Integrate `Library.jsx` into `App.jsx` as a side panel/drawer/modal.
- **Why:** The search and playlist UI already exists; wiring it in gives immediate product depth.
- **Implementation notes:**
  - Add state in `App.jsx` for `panel`, `playlists`, `storageAvailable`.
  - Use `readPlaylists()` / `writePlaylists()` from `src/playlists.js`.
  - Connect `onPlay`, `onSave`, `onCreate`, `onAdd`, `onRemove`.
  - Add a visible "Search" and "Playlists" entry point in the wall UI.

#### 1.2 Shareable Deep Links
- **What:** Encode selected track in URL query params, e.g. `?track=cover-3`.
- **Why:** Users can share/open a specific record directly.
- **Implementation notes:**
  - On selection, update URL with `history.replaceState` or router query.
  - On load, parse URL and select matching record.
  - Handle unknown IDs gracefully.

#### 1.3 Keyboard Shortcut Overlay
- **What:** Add a small `?` or "Shortcuts" help overlay.
- **Why:** Discoverability for existing keyboard interactions.
- **Implementation notes:**
  - Show shortcuts: Left/Right browse, Space play/pause, Esc close, etc.
  - Make dismissible via Esc/click; trap focus when open.

### 2. Playback Improvements

#### 2.1 Progress, Seek, and Time Display
- **What:** Add scrubber, current time, duration.
- **Why:** Core expectation for media players.
- **Implementation notes:**
  - Use YouTube IFrame API: `getCurrentTime()`, `getDuration()`, `seekTo()`.
  - Poll/update while playing; throttle UI updates.
  - For non-YouTube embeds, show limited controls or hide seek where unsupported.

#### 2.2 Volume and Mute
- **What:** Volume slider + mute toggle.
- **Why:** Basic playback control; improves usability.
- **Implementation notes:**
  - YouTube API: `setVolume`, `getVolume`, `mute`, `unMute`.
  - Persist volume/mute in `localStorage`.

#### 2.3 Queue / Up Next
- **What:** Visible queue with reorder/remove and auto-advance.
- **Why:** Makes listening sessions continuous and interactive.
- **Implementation notes:**
  - Build queue from covers, search results, or playlist tracks.
  - Add `next/previous` behavior based on queue, not only current collection.
  - Expose queue UI in player or side panel.

#### 2.4 Shuffle and Repeat
- **What:** Shuffle, repeat-all, repeat-one modes.
- **Why:** Standard music player behavior.
- **Implementation notes:**
  - Keep repeat/shuffle state in `App` or dedicated player state hook.
  - Ensure manual next/prev respects active mode.
  - Persist user preference.

### 3. Discovery and Browsing

#### 3.1 Wall/Shelf Search Filter
- **What:** Filter or highlight covers/spines as user types.
- **Why:** Fast navigation as catalog grows.
- **Implementation notes:**
  - Reuse `searchWall(term)` from `catalog.js`.
  - Dim non-matching items or show filtered strip.
  - Preserve keyboard navigation within filtered results.

#### 3.2 Genre/Mood Tags and Filters
- **What:** Add tags like `party`, `chill`, `romantic`, `punjabi-pop`.
- **Why:** Gives users another way to explore beyond linear browsing.
- **Implementation notes:**
  - Extend record schema in `records.js` with `tags`/`genre`.
  - Add filter chips above wall; support multi-select.
  - Include tags in search normalization.

#### 3.3 Related Tracks / Artist More
- **What:** When a record is selected, show related songs from same artist or catalog search.
- **Why:** Encourages discovery and longer sessions.
- **Implementation notes:**
  - Use iTunes search by artist/title.
  - Deduplicate against existing records.
  - Allow "Play now", "Add to queue", "Add to playlist".

### 4. Personalization and Persistence

#### 4.1 Favorites / Liked Songs
- **What:** Heart/favorite toggle on records and player.
- **Why:** Simple personal library feature.
- **Implementation notes:**
  - Store liked IDs in localStorage.
  - Add Favorites filter/view.
  - Include optimistic UI and accessible pressed state.

#### 4.2 Recently Played
- **What:** Track recently played songs with timestamps.
- **Why:** Lets users quickly return to music.
- **Implementation notes:**
  - Save last N plays in localStorage.
  - Show as a strip/panel; dedupe by track ID.
  - Update on actual playback start, not just selection.

#### 4.3 Persist Player/UI State
- **What:** Remember volume, last mode (video/banner), last selected record, panel state.
- **Why:** Makes app feel polished and user-aware.
- **Implementation notes:**
  - Use a small `usePersistentState` hook.
  - Version localStorage keys to avoid migration issues.

### 5. Visual and Interaction Polish

#### 5.1 Mobile Bottom-Sheet Player
- **What:** On small screens, move player into a bottom sheet with expand/collapse.
- **Why:** Current fixed player can crowd mobile viewport.
- **Implementation notes:**
  - Add responsive breakpoint behavior in `styles.css`.
  - Ensure touch targets >= 44px.
  - Keep close/next/prev/play accessible.

#### 5.2 Ambient Now-Playing Effects
- **What:** Subtle background glow or color shift based on selected record color.
- **Why:** Reinforces the "alive" feeling without changing core UI.
- **Implementation notes:**
  - Use `record.color` for CSS variables/glow.
  - Respect `prefers-reduced-motion`.
  - Keep contrast/readability intact.

#### 5.3 Loading, Empty, and Error States
- **What:** Better UI for catalog loading, no search results, no playlists, video unavailable.
- **Why:** Reduces confusion and makes app feel robust.
- **Implementation notes:**
  - `Library.jsx` already has some states; extend consistently to player/wall.
  - Provide actionable messages ("Try again", "Open on YouTube", "Add a song").

#### 5.4 Accessibility Pass
- **What:** Improve focus management, ARIA announcements, and keyboard flow.
- **Why:** Interactive media UIs are easy to break for keyboard/screen reader users.
- **Implementation notes:**
  - Focus trap for modals/panels; restore focus on close.
  - `aria-live="polite"` for track changes and async search states.
  - Ensure all icon buttons have labels (many already do).
  - Maintain visible `:focus-visible` outlines.

## Recommended Implementation Order

1. **Wire up Library/Search/Playlists** - uses existing code, biggest immediate gain.
2. **Add queue + next/prev behavior** - improves session flow.
3. **Add seek/progress + volume** - improves playback control.
4. **Add favorites + recently played** - adds personalization with simple storage.
5. **Add deep links + shortcut overlay** - improves sharing and usability.
6. **Polish mobile/player/accessibility** - production-quality refinement.

## Notes for an AI Implementing These Features

- Preserve the existing visual identity: room background, cover strip, shelf spines, record pull-out animation.
- Prefer incremental changes; avoid large refactors unless needed.
- Reuse existing modules before adding new dependencies: `Library.jsx`, `catalog.js`, `playlists.js`.
- Keep localStorage schema versioned and defensive (handle malformed data).
- Respect `prefers-reduced-motion` for any new animation.
- Test keyboard, mouse, touch, and small-screen layouts after each feature.
- For YouTube integration, handle API load failures, autoplay restrictions, and unavailable videos gracefully.
