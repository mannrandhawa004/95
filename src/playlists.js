import { restoreTracks } from './preferences.js';

const storageKey = 'record-wall.playlists.v1';
const legacyKey = 'record-wall.playlists';

export function readPlaylists() {
  try {
    const saved = JSON.parse(window.localStorage.getItem(storageKey) ?? window.localStorage.getItem(legacyKey));
    if (!Array.isArray(saved)) return [];
    return saved.filter((playlist) =>
      typeof playlist?.id === 'string' && typeof playlist.name === 'string' && Array.isArray(playlist.tracks),
    ).map((playlist) => ({ ...playlist, tracks: restoreTracks(playlist.tracks) }));
  } catch {
    return [];
  }
}

export function writePlaylists(playlists) {
  window.localStorage.setItem(storageKey, JSON.stringify(playlists));
}
