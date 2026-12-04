import { catalogRecordColor, youtubeVideoIdPattern as videoIdPattern } from './records.js';

const clientId = import.meta.env.VITE_YOUTUBE_CLIENT_ID?.trim();
const authorizationKey = 'record-wall.youtube-authorization.v1';
const readScope = 'https://www.googleapis.com/auth/youtube.readonly';
const musicCategoryId = '10';
const playlistIdPattern = /^[A-Za-z0-9_-]{2,120}$/;
const searchCache = new Map();
let identityScript;
let authorization = readAuthorization();
let expiry;
const listeners = new Set();

export const youtubeConfigured = Boolean(clientId);

if (authorization) scheduleExpiry();

export function youtubeConnected() {
  return Boolean(authorization && authorization.expiresAt > Date.now());
}

export function subscribeToYouTube(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function saveAuthorization(value) {
  try {
    if (value) window.sessionStorage.setItem(authorizationKey, JSON.stringify({ ...value, clientId }));
    else window.sessionStorage.removeItem(authorizationKey);
  } catch {
    // Sign-in still works in memory when the browser blocks storage.
  }
}

function readAuthorization() {
  if (typeof window === 'undefined') return null;
  try {
    const saved = JSON.parse(window.sessionStorage.getItem(authorizationKey));
    if (clientId && saved?.clientId === clientId && typeof saved.accessToken === 'string' && saved.accessToken.trim() &&
        Number.isFinite(saved.expiresAt) && saved.expiresAt > Date.now()) {
      return { accessToken: saved.accessToken, expiresAt: saved.expiresAt };
    }
  } catch {
    // Clear malformed data if storage is available.
  }
  saveAuthorization(null);
  return null;
}

function scheduleExpiry() {
  window.clearTimeout(expiry);
  if (authorization) expiry = window.setTimeout(() => setAuthorization(null), authorization.expiresAt - Date.now());
}

function setAuthorization(value) {
  authorization = value;
  searchCache.clear();
  saveAuthorization(value);
  scheduleExpiry();
  listeners.forEach((listener) => listener());
}

export function loadGoogleIdentity() {
  if (window.google?.accounts?.oauth2) return Promise.resolve();
  if (identityScript) return identityScript;

  identityScript = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    const timeout = window.setTimeout(fail, 12000);
    function fail() {
      window.clearTimeout(timeout);
      script.remove();
      reject(new Error('Google sign-in could not load. Try again.'));
    }
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.onload = () => {
      window.clearTimeout(timeout);
      if (window.google?.accounts?.oauth2) resolve();
      else fail();
    };
    script.onerror = fail;
    document.head.append(script);
  }).catch((error) => {
    identityScript = null;
    throw error;
  });
  return identityScript;
}

export function connectYouTube() {
  return new Promise((resolve, reject) => {
    const oauth = window.google?.accounts?.oauth2;
    if (!clientId || !oauth) {
      reject(new Error('Google sign-in is not ready.'));
      return;
    }
    const client = oauth.initTokenClient({
      client_id: clientId,
      scope: readScope,
      include_granted_scopes: false,
      callback(response) {
        if (!response.access_token || !oauth.hasGrantedAllScopes(response, readScope)) {
          reject(new Error('Allow read access to view your YouTube playlists.'));
          return;
        }
        const lifetime = Number(response.expires_in);
        if (!Number.isFinite(lifetime) || lifetime <= 0) {
          reject(new Error('Google returned an expired connection. Try again.'));
          return;
        }
        setAuthorization({ accessToken: response.access_token, expiresAt: Date.now() + lifetime * 1000 });
        resolve();
      },
      error_callback(error) {
        reject(new Error(error.type === 'popup_failed_to_open'
          ? 'Allow pop-ups for this site to connect YouTube.'
          : 'The Google sign-in window closed before connecting.'));
      },
    });
    client.requestAccessToken({ prompt: 'select_account' });
  });
}

export function disconnectYouTube() {
  const token = authorization?.accessToken;
  setAuthorization(null);
  if (token) {
    loadGoogleIdentity().then(() => window.google.accounts.oauth2.revoke(token, () => {})).catch(() => {});
  }
}

async function request(resource, params, signal) {
  if (!youtubeConnected()) throw new Error('Connect YouTube to continue.');
  const session = authorization;
  const query = new URLSearchParams(params);
  const response = await fetch(`https://www.googleapis.com/youtube/v3/${resource}?${query}`, {
    headers: { Authorization: `Bearer ${session.accessToken}` },
    cache: 'no-store',
    signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]),
  });
  if (response.status === 401) {
    if (authorization === session) setAuthorization(null);
    throw new Error('Your YouTube connection expired. Connect again to continue.');
  }
  const data = await response.json().catch(() => null);
  if (authorization !== session) throw new Error('The YouTube connection changed. Try again.');
  if (!data) throw new Error('YouTube returned an unreadable response. Try again.');
  if (!response.ok) {
    const reason = data.error?.errors?.[0]?.reason;
    if (reason === 'accessNotConfigured' || data.error?.details?.some((detail) => detail.reason === 'SERVICE_DISABLED')) {
      throw new Error('Enable YouTube Data API v3 in the Google Cloud project for this client ID.');
    }
    if (reason === 'youtubeSignupRequired') throw new Error('Choose a Google account with a YouTube channel.');
    if (['quotaExceeded', 'dailyLimitExceeded', 'rateLimitExceeded', 'userRateLimitExceeded'].includes(reason) || response.status === 429) {
      throw new Error('The YouTube API request limit was reached. Try again later.');
    }
    if (response.status === 403 || response.status === 404) throw new Error('This YouTube content is unavailable to the connected account.');
    throw new Error('YouTube could not load. Try again.');
  }
  return data;
}

export function youtubeRequestMessage(error) {
  if (error.name === 'TimeoutError') return 'YouTube took too long to respond. Try again.';
  if (error instanceof TypeError) return 'Could not reach YouTube. Check your connection and try again.';
  return error.message;
}

async function pages(resource, params, signal) {
  const items = [];
  const seenPages = new Set();
  let pageToken;
  do {
    const page = await request(resource, { ...params, maxResults: '50', ...(pageToken && { pageToken }) }, signal);
    items.push(...(page.items ?? []));
    pageToken = page.nextPageToken;
    if (pageToken && seenPages.has(pageToken)) throw new Error('YouTube could not finish loading this playlist. Try again.');
    seenPages.add(pageToken);
  } while (pageToken);
  return items;
}

export function parseYouTubePlaylist(value) {
  const input = value.trim();
  if (playlistIdPattern.test(input)) return input;
  try {
    const url = new URL(input.includes('://') ? input : `https://${input}`);
    if (!['https:', 'http:'].includes(url.protocol)) return null;
    if (!['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtu.be'].includes(url.hostname)) return null;
    const id = url.searchParams.get('list');
    return id && playlistIdPattern.test(id) ? id : null;
  } catch {
    return null;
  }
}

function playlistInfo(item) {
  return { id: item.id, title: item.snippet?.title || 'YouTube playlist', count: item.contentDetails?.itemCount };
}

export async function listYouTubePlaylists(signal) {
  const [channels, playlists] = await Promise.all([
    request('channels', { part: 'snippet', mine: 'true' }, signal),
    pages('playlists', { part: 'snippet,contentDetails', mine: 'true' }, signal),
  ]);
  const channel = channels.items?.[0];
  return {
    channel: channel?.snippet?.title,
    channelUrl: channel?.id ? `https://www.youtube.com/channel/${encodeURIComponent(channel.id)}` : null,
    playlists: playlists.map(playlistInfo),
  };
}

const punjabiText = /[\u0A00-\u0A7F]|\b(?:punjabi|panjabi)\b/iu;
const smgArtist = /\b(?:baggh[\s-]*e|big\s+kay|farmaan)\s+smg\b/iu;
const smgSources = [
  // SMG Studios (@SMGTV), plus the official artist and YouTube Topic channels.
  { name: 'smg studios', ids: ['UCCqp2AF_157Bn9R8Ftdhd1A'] },
  { name: 'baggh e smg', ids: ['UC_TJnksflX7VI_-iFeO6JVA', 'UCMD7mD0QCXqzu78le7BKxKg'] },
  { name: 'big kay smg', ids: ['UC_GJSeF94O_RJBYbo1vfj4Q'] },
  { name: 'farmaan smg', ids: ['UC1ZVr6LWISyayxsvJqR7C8g'] },
];
const smgChannelIds = new Set(smgSources.flatMap(({ ids }) => ids));
const alternateUpload = /\b(?:fan made|fan edit|ai cover|cover by|reaction(?: video)?|reupload(?:ed)?|unofficial|mashup|nightcore|slowed(?: and reverb)?|sped up|teaser|full album)\b/g;

function searchWords(value) {
  return value.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();
}

function containsWords(text, phrase) {
  return ` ${text} `.includes(` ${phrase} `);
}

function isPunjabiMusic(snippet, artist) {
  if (smgChannelIds.has(snippet.channelId)) return true;
  const audioLanguage = snippet.defaultAudioLanguage;
  if (audioLanguage && !/^(?:und|zxx)$/i.test(audioLanguage)) return /^(?:pa|pan)(?:[-_]|$)/i.test(audioLanguage);
  return punjabiText.test([snippet.title, artist, snippet.defaultLanguage, ...(snippet.tags ?? [])].join(' ')) ||
    /^(?:pa|pan)(?:[-_]|$)/i.test(snippet.defaultLanguage ?? '') || smgArtist.test(`${snippet.title} ${artist ?? ''}`) ||
    /\b(?:punjabi|panjabi)\s+(?:song|music|track|rap|hip[ -]hop)s?\b/iu.test(snippet.description ?? '');
}

function youtubeTrack(youtube, snippet, artist, occurrence = 1) {
  const thumbnails = snippet.thumbnails;
  return {
    id: `yt-${youtube}${occurrence > 1 ? `~${occurrence}` : ''}`,
    title: snippet.title,
    artist: artist || 'YouTube',
    youtube,
    punjabi: isPunjabiMusic(snippet, artist),
    publishedAt: snippet.publishedAt,
    image: thumbnails?.high?.url || thumbnails?.medium?.url || thumbnails?.default?.url,
    color: catalogRecordColor(youtube),
  };
}

async function lookupPublicYouTubeVideos(ids, signal) {
  const unique = [...new Set(ids.filter((id) => videoIdPattern.test(id)))];
  const videos = new Map();
  for (let index = 0; index < unique.length; index += 50) {
    const { items = [] } = await request('videos', { part: 'snippet,status,contentDetails', id: unique.slice(index, index + 50).join(',') }, signal);
    for (const { id, snippet, status, contentDetails } of items) {
      if (!videoIdPattern.test(id || '') || !snippet?.title || status?.privacyStatus !== 'public') continue;
      const artist = snippet.channelTitle?.replace(/\s+- Topic$/i, '');
      videos.set(id, {
        track: { ...youtubeTrack(id, snippet, artist), publicYouTube: true },
        snippet, status, contentDetails,
      });
    }
  }
  return videos;
}

export async function lookupPublicYouTubeTracks(ids, signal) {
  const videos = await lookupPublicYouTubeVideos(ids, signal);
  return new Map([...videos].map(([id, { track }]) => [id, track]));
}

function smgSearch(words) {
  if (!containsWords(words, 'smg') && !containsWords(words, 'smgtv')) return null;
  const name = words.replace(/\bbagghe smg\b/g, 'baggh e smg');
  const sources = smgSources.filter((source) => containsWords(name, source.name));
  const title = name.replace(/\b(?:baggh e smg|big kay smg|farmaan smg|smg studios|smg tv|smgtv|smg)\b/g, ' ')
    .replace(/\b(?:new|latest|recent|punjabi|panjabi|songs?|music|tracks?|releases?|official|videos?|audio|artists?)\b/g, ' ')
    .trim().split(/\s+/).filter(Boolean);
  return { sources, title };
}

async function smgUploads(signal) {
  const { items = [] } = await request('channels', { part: 'contentDetails', id: [...smgChannelIds].join(',') }, signal);
  const playlistIds = items.map(({ contentDetails }) => contentDetails?.relatedPlaylists?.uploads).filter(Boolean);
  const uploads = await Promise.allSettled(playlistIds.map((playlistId) => request('playlistItems', {
    part: 'contentDetails', playlistId, maxResults: '30',
  }, signal)));
  signal.throwIfAborted();
  return uploads.flatMap(({ value }) => value?.items ?? []).map(({ contentDetails }) => contentDetails?.videoId);
}

async function keywordMusicIds(query, punjabi, signal) {
  const { items = [] } = await request('search', {
    part: 'snippet', q: query, type: 'video', videoCategoryId: musicCategoryId, videoEmbeddable: 'true',
    maxResults: '40', order: 'relevance', ...(punjabi && { relevanceLanguage: 'pa' }),
  }, signal);
  return items.map(({ id }) => id?.videoId);
}

function matchesSmgRelease({ snippet }, smg) {
  if (!smgChannelIds.has(snippet.channelId)) return false;
  const title = searchWords(snippet.title);
  const credits = searchWords(`${snippet.title} ${snippet.channelTitle ?? ''} ${snippet.description ?? ''}`).replace(/\bbagghe smg\b/g, 'baggh e smg');
  return (!smg.sources.length || smg.sources.some(({ name, ids }) => ids.includes(snippet.channelId) || containsWords(credits, name))) &&
    smg.title.every((word) => containsWords(title, word) || containsWords(credits, word));
}

function musicMatches(ids, details, { punjabi, smg, words, newest, artistOnly }) {
  const videos = [...new Set(ids)].map((id) => details.get(id)).filter((video) => {
    if (!video || video.status.embeddable === false || video.snippet.categoryId !== musicCategoryId) return false;
    if (punjabi && !video.track.punjabi) return false;
    if (smg && !matchesSmgRelease(video, smg)) return false;
    if (!smg && artistOnly && !containsWords(searchWords(`${video.track.title} ${video.track.artist}`), words)) return false;
    const versions = searchWords(video.track.title).match(alternateUpload) ?? [];
    return versions.every((version) => containsWords(words, version));
  });

  function priority(video) {
    const titled = searchWords(video.track.title) === words;
    const licensed = video.contentDetails?.licensedContent === true || smgChannelIds.has(video.snippet.channelId);
    return Number(titled) * 2 + Number(licensed);
  }

  const uploaded = (video) => Date.parse(video.track.publishedAt) || 0;
  videos.sort(smg
    ? (first, second) => uploaded(second) - uploaded(first)
    : (first, second) => priority(second) - priority(first) || (newest ? uploaded(second) - uploaded(first) : 0));
  return videos.slice(0, 40).map(({ track }) => track);
}

export async function searchYouTubeMusic(term, { punjabi = true, newest = false, preferredArtist, artistOnly = false } = {}, signal) {
  signal.throwIfAborted();
  if (!youtubeConnected()) throw new Error('Connect YouTube to search for music.');
  const session = authorization;
  const input = searchWords(term);
  const requestsNew = /\b(?:new|latest|recent)\b/.test(input);
  const generic = requestsNew && /^(?:(?:new|latest|recent|punjabi|panjabi|songs?|music|videos?|tracks?|releases?)\b\s*)+$/.test(input);
  const target = generic && punjabi && preferredArtist ? preferredArtist : term;
  const words = searchWords(target);
  const query = punjabi && !punjabiText.test(target) ? `${target} Punjabi` : target;
  const smg = smgSearch(words);
  const orderByDate = newest || (requestsNew && Boolean(smg || generic));
  const key = JSON.stringify([query.toLowerCase(), punjabi, orderByDate, artistOnly]);
  const cached = searchCache.get(key);
  if (cached && Date.now() - cached.at < 5 * 60 * 1000) return cached.tracks;

  const options = { punjabi, smg, words, newest: orderByDate, artistOnly };
  let tracks = [];
  if (smg) {
    const ids = await smgUploads(signal);
    tracks = musicMatches(ids, await lookupPublicYouTubeVideos(ids, signal), options);
  }
  if (!tracks.length) {
    const ids = await keywordMusicIds(query, punjabi, signal);
    tracks = musicMatches(ids, await lookupPublicYouTubeVideos(ids, signal), options);
  }
  signal.throwIfAborted();
  if (authorization !== session) throw new Error('The YouTube connection changed. Try again.');
  searchCache.delete(key);
  if (searchCache.size >= 16) searchCache.delete(searchCache.keys().next().value);
  searchCache.set(key, { at: Date.now(), tracks });
  return tracks;
}

export async function listYouTubeLikedMusic(signal) {
  const items = await pages('videos', { part: 'snippet', myRating: 'like' }, signal);
  const tracks = new Map();
  for (const { id, snippet } of items) {
    if (snippet?.categoryId === musicCategoryId && snippet.title && videoIdPattern.test(id || '')) {
      tracks.set(id, youtubeTrack(id, snippet, snippet.channelTitle));
    }
  }
  return [...tracks.values()];
}

export async function readYouTubePlaylist(playlist, signal) {
  const { id } = playlist;
  const [details, items] = await Promise.all([
    playlist.title ? null : request('playlists', { part: 'snippet', id }, signal),
    pages('playlistItems', { part: 'snippet,contentDetails', playlistId: id }, signal),
  ]);
  if (details && !details.items?.length) throw new Error('YouTube could not find this playlist for the connected account.');

  const occurrences = new Map();
  const tracks = [];
  for (const item of items.sort((first, second) => (first.snippet?.position ?? 0) - (second.snippet?.position ?? 0))) {
    const snippet = item.snippet;
    const youtube = item.contentDetails?.videoId || snippet?.resourceId?.videoId;
    if (!videoIdPattern.test(youtube || '') || !snippet?.title) continue;
    if (!snippet.videoOwnerChannelId && !snippet.thumbnails && ['Deleted video', 'Private video'].includes(snippet.title)) continue;
    const count = (occurrences.get(youtube) ?? 0) + 1;
    occurrences.set(youtube, count);
    tracks.push(youtubeTrack(youtube, snippet, snippet.videoOwnerChannelTitle, count));
  }
  return { title: playlist.title || playlistInfo(details.items[0]).title, tracks, unavailable: items.length - tracks.length };
}
