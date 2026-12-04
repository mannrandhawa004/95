import { catalogRecordColor, isYouTubeTrack } from './records.js';

const storageKey = 'record-wall.preferences.v1';
const searchHistoryLimit = 5;

export const savedPanels = ['playlists', 'search', 'punjabi', 'favorites', 'recent', 'queue', 'filters', 'shortcuts'];
export const emptyFilters = { text: '', facets: [], favoritesOnly: false };
const defaults = {
  volume: 70,
  muted: false,
  video: false,
  shuffle: false,
  repeat: 'off',
  track: null,
  panel: null,
  filters: emptyFilters,
  favorites: [],
  recent: [],
  queue: [],
  queueOrder: [],
  searchHistory: [],
  punjabiArtist: 'SMG',
};

export function validTrackId(id) {
  return typeof id === 'string' && /^(?:cover-\d{1,2}|sleeve-\d{1,2}|apple-\d{1,16})$/.test(id);
}

function isTrack(record) {
  return validTrackId(record?.id) && typeof record.title === 'string' && typeof record.artist === 'string' &&
    typeof record.color === 'string' && /^#[\da-f]{6}$/i.test(record.color);
}

function restoredTrack(record) {
  if (record.id.startsWith('apple-') && record.color === '#534b64') {
    return { ...record, color: catalogRecordColor(record.id.slice(6)) };
  }
  return record;
}

export function restoreTracks(records) {
  return Array.isArray(records) ? records.filter(isTrack).map(restoredTrack) : [];
}

export function cleanSearchTerm(value) {
  return typeof value === 'string' ? value.trim().replace(/\s+/g, ' ').slice(0, 120).trimEnd() : '';
}

export function recentSearches(entries) {
  if (!Array.isArray(entries)) return [];
  const searches = new Map();
  for (const value of entries) {
    const term = cleanSearchTerm(value);
    const key = term.toLowerCase();
    if (term && !searches.has(key)) searches.set(key, term);
    if (searches.size === searchHistoryLimit) break;
  }
  return [...searches.values()];
}

export function readPreferences() {
  try {
    const saved = JSON.parse(window.localStorage.getItem(storageKey));
    if (!saved || typeof saved !== 'object') return defaults;
    const filters = saved.filters;
    const searchHistory = recentSearches(saved.searchHistory);
    return {
      volume: Number.isFinite(saved.volume) ? Math.max(0, Math.min(100, saved.volume)) : defaults.volume,
      muted: saved.muted === true,
      video: saved.video === true,
      shuffle: saved.shuffle === true,
      repeat: ['off', 'all', 'one'].includes(saved.repeat) ? saved.repeat : 'off',
      track: isTrack(saved.track) ? restoredTrack(saved.track) : null,
      panel: savedPanels.includes(saved.panel) ? saved.panel : null,
      filters: {
        text: typeof filters?.text === 'string' ? filters.text.slice(0, 120) : '',
        facets: Array.isArray(filters?.facets) ? [...new Set(filters.facets.filter((value) =>
          typeof value === 'string' && /^(genre|mood):.{1,80}$/.test(value)))] : [],
        favoritesOnly: filters?.favoritesOnly === true,
      },
      favorites: restoreTracks(saved.favorites),
      recent: Array.isArray(saved.recent) ? saved.recent
        .filter((entry) => isTrack(entry?.track) && Number.isFinite(entry.at))
        .slice(0, 20).map((entry) => ({ track: restoredTrack(entry.track), at: entry.at })) : [],
      queue: restoreTracks(saved.queue),
      queueOrder: restoreTracks(saved.queueOrder),
      searchHistory,
      punjabiArtist: cleanSearchTerm(saved.punjabiArtist) || defaults.punjabiArtist,
    };
  } catch {
    return defaults;
  }
}

export function writePreferences(preferences) {
  const { track, favorites, queue, queueOrder, recent } = preferences;
  window.localStorage.setItem(storageKey, JSON.stringify({
    ...preferences,
    track: isYouTubeTrack(track) ? null : track,
    favorites: favorites.filter((item) => !isYouTubeTrack(item)),
    queue: queue.filter((item) => !isYouTubeTrack(item)),
    queueOrder: queueOrder.filter((item) => !isYouTubeTrack(item)),
    recent: recent.filter((item) => !isYouTubeTrack(item.track)),
  }));
}

export function trackUrl(id) {
  const url = new URL(window.location.href);
  if (id) url.searchParams.set('track', id);
  else url.searchParams.delete('track');
  return url;
}
