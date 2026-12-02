import { catalogRecordColor, covers } from './records.js';

const storefront = 'IN';
const coversByAppleId = new Map(covers.filter((record) => record.catalogId).map((record) => [record.catalogId, record]));

function normalize(text) {
  return text.normalize('NFKD').toLowerCase().replace(/\p{M}/gu, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

function embedUrl(link, resource) {
  if (typeof link !== 'string') return null;

  try {
    const url = new URL(link);
    if (url.protocol !== 'https:' || url.hostname !== 'music.apple.com' || !url.pathname.includes(`/${resource}/`)) return null;
    url.hostname = 'embed.music.apple.com';
    url.searchParams.delete('uo');
    return url.href;
  } catch {
    return null;
  }
}

async function requestCatalog(endpoint, query, signal) {
  const params = new URLSearchParams({ ...query, country: storefront });
  const response = await fetch(`https://itunes.apple.com/${endpoint}?${params}`, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(10000)]),
  });
  if (!response.ok) throw new Error('The music catalog is unavailable.');
  const result = await response.json();
  if (!Array.isArray(result.results)) throw new Error('The music catalog returned an invalid response.');
  return result.results;
}

export function searchWall(term) {
  return covers.filter((record) => matchesText(record, term));
}

export function matchesText(record, term) {
  const words = normalize(term).split(' ');
  const description = normalize([record.title, record.artist, record.album, record.genre, record.mood].filter(Boolean).join(' '));
  return words.every((word) => description.includes(word));
}

function songRecord(track) {
  if (track.kind !== 'song' || !track.trackId || !track.trackName || !track.artistName) return null;
  const cover = coversByAppleId.get(String(track.trackId));
  const image = catalogImage(track);
  if (cover) return { ...cover, image };
  const apple = embedUrl(track.trackViewUrl, 'album');
  if (!apple) return null;
  return {
    id: `apple-${track.trackId}`,
    catalogId: String(track.trackId),
    title: track.trackName,
    artist: track.artistName,
    artistId: track.artistId,
    album: track.collectionName,
    genre: track.primaryGenreName,
    year: track.releaseDate?.slice(0, 4),
    image,
    color: catalogRecordColor(track.trackId),
    apple,
  };
}

export async function searchSongs(term, signal) {
  const catalog = await requestCatalog('search', { term, entity: 'song', limit: '30' }, signal);
  const matches = new Map(searchWall(term).map((record) => [record.id, record]));

  for (const track of catalog) {
    const record = songRecord(track);
    if (record) matches.set(record.id, record);
  }

  return [...matches.values()];
}

export async function lookupSong(id, signal) {
  const catalog = await requestCatalog('lookup', { id }, signal);
  const result = catalog.find((track) => track.kind === 'song' && String(track.trackId) === id);
  return result ? songRecord(result) : null;
}

export async function relatedSongs(record, signal) {
  const lead = record.artist.split(/,|\s&\s/)[0].trim();
  const artist = normalize(lead);
  const songs = await requestCatalog('search', { term: lead, entity: 'song', limit: '35' }, signal);
  const seen = new Set([normalize(record.title)]);
  const related = [];
  for (const song of songs) {
    if (!song.artistName) continue;
    const sameArtist = song.artistId === record.artistId && Boolean(record.artistId);
    const sharesArtist = Boolean(artist) && ` ${normalize(song.artistName)} `.includes(` ${artist} `);
    const candidate = sameArtist || sharesArtist ? songRecord(song) : null;
    if (!candidate || candidate.id === record.id) continue;
    const title = normalize(candidate.title);
    if (seen.has(title)) continue;
    seen.add(title);
    related.push(candidate);
    if (related.length === 12) break;
  }
  return related;
}

const artworkCache = new Map();

function catalogImage(track) {
  const value = track?.artworkUrl100 || track?.artworkUrl60;
  return typeof value === 'string' && /^https?:\/\//i.test(value) ? value.replace(/^http:/i, 'https:') : undefined;
}

export function recordImage(record) {
  const image = typeof record.image === 'string' ? record.image.trim() : '';
  return image && !/^(?:[^:]*\/)?artwork\/cover-\d+\.jpg(?:[?#].*)?$/i.test(image) ? image : undefined;
}

export function artworkKey(record) {
  const catalogId = record.catalogId || record.apple?.match(/[?&]i=(\d+)(?:&|$)/)?.[1];
  return catalogId ? `apple-${catalogId}` : `${record.id}:${record.title}:${record.artist}`;
}

export async function loadWallArtwork(signal) {
  const result = await requestCatalog('lookup', { id: [...coversByAppleId.keys()].join(',') }, signal);
  return Object.fromEntries(result.flatMap((track) => {
    const cover = coversByAppleId.get(String(track.trackId));
    const image = catalogImage(track);
    return cover && track.kind === 'song' && image ? [[artworkKey(cover), image]] : [];
  }));
}

function artworkTitle(title) {
  return normalize(title.replace(/\s*[([](?:feat\.?|ft\.?|from)\s[^\])]*[\])]\s*$/i, ''));
}

export async function findArtwork(record, signal) {
  const image = recordImage(record);
  if (image) return image;
  const key = artworkKey(record);
  if (artworkCache.has(key)) return artworkCache.get(key);
  try {
    const id = key.startsWith('apple-') ? key.slice(6) : null;
    const leadArtist = record.artist.split(/,|\s&\s/)[0];
    const results = id
      ? await requestCatalog('lookup', { id }, signal)
      : await requestCatalog('search', { term: `${record.title} ${leadArtist}`, entity: 'song', limit: '12' }, signal);
    const title = artworkTitle(record.title);
    const artist = normalize(leadArtist);
    const matches = results.filter((track) =>
      track.kind === 'song' && catalogImage(track) && (id
        ? String(track.trackId) === id
        : Boolean(title && artist) && artworkTitle(track.trackName || '') === title &&
          ` ${normalize(track.artistName || '')} `.includes(` ${artist} `)),
    );
    const match = matches.find((track) => String(track.releaseDate || '').startsWith(String(record.year))) ?? matches[0];
    const artwork = catalogImage(match) ?? null;
    if (artwork) artworkCache.set(key, artwork);
    return artwork;
  } catch {
    return null;
  }
}

export async function findMusicVideo(record, signal) {
  const query = encodeURIComponent(`${record.title} ${record.artist} official music video`);
  const endpoints = [
    `https://pipedapi.kavin.rocks/search?q=${query}&filter=music_videos`,
    `https://pipedapi.adminforge.de/search?q=${query}&filter=music_videos`,
    `https://api.piped.private.coffee/search?q=${query}&filter=music_videos`,
  ];

  for (const endpoint of endpoints) {
    try {
      const response = await fetch(endpoint, { signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]) });
      if (!response.ok) continue;
      const results = await response.json();
      const item = Array.isArray(results?.items) ? results.items[0] : Array.isArray(results) ? results[0] : null;
      const id = item?.url?.match(/[?&]v=([^&]+)/)?.[1] || item?.id;
      if (typeof id === 'string' && /^[\w-]{11}$/.test(id)) return `https://www.youtube.com/embed/${id}`;
    } catch {
      if (signal.aborted) return null;
    }
  }
  return null;
}
