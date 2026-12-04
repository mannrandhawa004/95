import { restoreTracks } from './preferences.js';
import { catalogRecordColor, isPublicYouTubeTrack } from './records.js';

const storageKey = 'record-wall.playlists.v1';
const legacyKey = 'record-wall.playlists';

function restorePlaylistTracks(tracks) {
  return tracks.flatMap((track) => isPublicYouTubeTrack(track) ? [{
    ...track,
    title: `YouTube video ${track.youtube}`,
    artist: 'YouTube',
    color: catalogRecordColor(track.youtube),
  }] : restoreTracks([track]));
}

export function readPlaylists() {
  try {
    const saved = JSON.parse(window.localStorage.getItem(storageKey) ?? window.localStorage.getItem(legacyKey));
    if (!Array.isArray(saved)) return [];
    return saved.filter((playlist) =>
      typeof playlist?.id === 'string' && typeof playlist.name === 'string' && Array.isArray(playlist.tracks),
    ).map((playlist) => ({ ...playlist, tracks: restorePlaylistTracks(playlist.tracks) }));
  } catch {
    return [];
  }
}

export function writePlaylists(playlists) {
  const saved = playlists.map((playlist) => ({
    ...playlist,
    tracks: playlist.tracks.map((track) => isPublicYouTubeTrack(track)
      ? { id: track.id, youtube: track.youtube, publicYouTube: true }
      : track),
  }));
  window.localStorage.setItem(storageKey, JSON.stringify(saved));
}
