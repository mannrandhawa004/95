const storageKey = 'record-wall.preferences.v1';

export const savedPanels = ['playlists', 'search', 'favorites', 'recent', 'queue', 'filters', 'shortcuts'];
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
};

export function validTrackId(id) {
  return typeof id === 'string' && /^(?:cover-\d{1,2}|sleeve-\d{1,2}|apple-\d{1,16})$/.test(id);
}

export function isTrack(record) {
  return validTrackId(record?.id) && typeof record.title === 'string' && typeof record.artist === 'string' &&
    typeof record.color === 'string' && /^#[\da-f]{6}$/i.test(record.color);
}

export function readPreferences() {
  try {
    const saved = JSON.parse(window.localStorage.getItem(storageKey));
    if (!saved || typeof saved !== 'object') return defaults;
    const filters = saved.filters;
    return {
      volume: Number.isFinite(saved.volume) ? Math.max(0, Math.min(100, saved.volume)) : defaults.volume,
      muted: saved.muted === true,
      video: saved.video === true,
      shuffle: saved.shuffle === true,
      repeat: ['off', 'all', 'one'].includes(saved.repeat) ? saved.repeat : 'off',
      track: isTrack(saved.track) ? saved.track : null,
      panel: savedPanels.includes(saved.panel) ? saved.panel : null,
      filters: {
        text: typeof filters?.text === 'string' ? filters.text.slice(0, 120) : '',
        facets: Array.isArray(filters?.facets) ? [...new Set(filters.facets.filter((value) =>
          typeof value === 'string' && /^(genre|mood):.{1,80}$/.test(value)))] : [],
        favoritesOnly: filters?.favoritesOnly === true,
      },
      favorites: Array.isArray(saved.favorites) ? saved.favorites.filter(isTrack) : [],
      recent: Array.isArray(saved.recent) ? saved.recent.filter((entry) => isTrack(entry?.track) && Number.isFinite(entry.at)).slice(0, 20) : [],
      queue: Array.isArray(saved.queue) ? saved.queue.filter(isTrack) : [],
      queueOrder: Array.isArray(saved.queueOrder) ? saved.queueOrder.filter(isTrack) : [],
    };
  } catch {
    return defaults;
  }
}

export function writePreferences(preferences) {
  window.localStorage.setItem(storageKey, JSON.stringify(preferences));
}

export function trackUrl(id) {
  const url = new URL(window.location.href);
  if (id) url.searchParams.set('track', id);
  else url.searchParams.delete('track');
  return url;
}
