import { catalogRecordColor } from './records.js';

const clientId = import.meta.env.VITE_YOUTUBE_CLIENT_ID?.trim();
const readScope = 'https://www.googleapis.com/auth/youtube.readonly';
const videoIdPattern = /^[A-Za-z0-9_-]{11}$/;
const playlistIdPattern = /^[A-Za-z0-9_-]{2,120}$/;
let identityScript;
let authorization;
let expiry;
const listeners = new Set();

export const youtubeConfigured = Boolean(clientId);

export function youtubeConnected() {
  return Boolean(authorization && authorization.expiresAt > Date.now());
}

export function subscribeToYouTube(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function setAuthorization(value) {
  authorization = value;
  window.clearTimeout(expiry);
  if (value) expiry = window.setTimeout(() => setAuthorization(null), value.expiresAt - Date.now());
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
  if (token) window.google?.accounts?.oauth2?.revoke(token, () => {});
}

async function request(resource, params, signal) {
  if (!youtubeConnected()) throw new Error('Connect YouTube to view this playlist.');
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
    if (reason === 'quotaExceeded' || reason === 'dailyLimitExceeded') throw new Error('The YouTube API quota is used up. Try again later.');
    if (response.status === 403 || response.status === 404) throw new Error('This YouTube content is unavailable to the connected account.');
    throw new Error('YouTube could not load. Try again.');
  }
  return data;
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
    const thumbnails = snippet.thumbnails;
    tracks.push({
      id: `yt-${youtube}${count > 1 ? `~${count}` : ''}`,
      title: snippet.title,
      artist: snippet.videoOwnerChannelTitle || 'YouTube',
      youtube,
      image: thumbnails?.high?.url || thumbnails?.medium?.url || thumbnails?.default?.url,
      color: catalogRecordColor(youtube),
    });
  }
  return { title: playlist.title || playlistInfo(details.items[0]).title, tracks, unavailable: items.length - tracks.length };
}
