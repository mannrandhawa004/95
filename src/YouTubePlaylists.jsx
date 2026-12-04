import React, { useEffect, useState } from 'react';
import TrackRow from './TrackRow.jsx';
import { canSaveTrack } from './records.js';
import {
  connectYouTube, disconnectYouTube, listYouTubeLikedMusic, listYouTubePlaylists, loadGoogleIdentity,
  parseYouTubePlaylist, readYouTubePlaylist, youtubeConfigured, youtubeRequestMessage,
} from './youtube.js';

const libraryViews = [
  ['playlists', 'Your playlists'],
  ['liked', 'Liked music'],
  ['recent', 'Recent here'],
  ['most', 'Most played here'],
];

function useYouTubeResult(connected, load) {
  const [result, setResult] = useState(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!connected) {
      setResult(null);
      return;
    }
    const controller = new AbortController();
    load(controller.signal).then((data) => {
      if (!controller.signal.aborted) setResult({ data });
    }).catch((error) => {
      if (!controller.signal.aborted) setResult({ error: youtubeRequestMessage(error) });
    });
    return () => controller.abort();
  }, [connected, load, attempt]);

  function retry() {
    setResult(null);
    setAttempt((current) => current + 1);
  }

  return { result, retry };
}

export function useYouTubeLibrary(connected) {
  const playlists = useYouTubeResult(connected, listYouTubePlaylists);
  const liked = useYouTubeResult(connected, listYouTubeLikedMusic);
  const [opened, setOpened] = useState([]);

  useEffect(() => {
    if (!connected) setOpened([]);
  }, [connected]);

  return { playlists, liked, opened, setOpened };
}

function RequestStatus({ result, loading, onRetry }) {
  if (!result) return <p className="library-hint" role="status">{loading}</p>;
  if (!result.error) return null;
  return (
    <>
      <p className="library-hint" role="alert">{result.error}</p>
      <button className="library-button" type="button" onClick={onRetry}>Try again</button>
    </>
  );
}

export function YouTubeTracks({ tracks, onPlay, playLabel = 'Play all', source, onShowOnWall, trackDetail, onSave }) {
  return (
    <>
      <div className="library-actions youtube-playlist-actions">
        <button className="library-primary" type="button" onClick={() => onPlay(tracks[0], tracks)}>{playLabel}</button>
        {onShowOnWall && (
          <button className="library-button" type="button" onClick={() => onShowOnWall(tracks, source)}>Show on wall</button>
        )}
        {source && (
          <a className="library-button" href={source.url} target="_blank" rel="noopener noreferrer">Open on YouTube</a>
        )}
      </div>
      <ol className="track-list">
        {tracks.map((track) => (
          <TrackRow key={track.id} track={track} detail={trackDetail?.(track)} onPlay={() => onPlay(track, tracks)}>
            {onSave && canSaveTrack(track) && <button className="library-button" type="button" aria-label={`Add ${track.title} to playlist`}
              onClick={() => onSave(track)}>Add</button>}
          </TrackRow>
        ))}
      </ol>
    </>
  );
}

export default function YouTubePlaylists({ connected, library, listening, onPlay, onShowOnWall }) {
  const [signInReady, setSignInReady] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [signInError, setSignInError] = useState('');
  const [view, setView] = useState('playlists');
  const [videoList, setVideoList] = useState(null);
  const [playlist, setPlaylist] = useState(null);
  const [link, setLink] = useState('');
  const [linkError, setLinkError] = useState('');

  useEffect(() => {
    if (!youtubeConfigured || connected) return;
    let active = true;
    loadGoogleIdentity().then(() => {
      if (active) setSignInReady(true);
    }).catch((error) => {
      if (active) setSignInError(error.message);
    });
    return () => { active = false; };
  }, [connected]);

  const { playlists, liked, opened, setOpened } = library;
  const account = playlists.result?.data;
  const owned = account?.playlists ?? [];
  const entries = [...owned, ...opened.filter((entry) => !owned.some(({ id }) => id === entry.id))];
  useEffect(() => {
    if (!connected) {
      setView('playlists');
      setPlaylist(null);
      setVideoList(null);
      setLink('');
      setLinkError('');
      return;
    }
    if (!playlist) return;
    const controller = new AbortController();
    readYouTubePlaylist(playlist, controller.signal).then((value) => {
      if (controller.signal.aborted) return;
      setVideoList({ data: value });
      if (!playlist.title) {
        setOpened((current) => [...current.filter(({ id }) => id !== playlist.id), { id: playlist.id, title: value.title }]);
      }
    }).catch((error) => {
      if (!controller.signal.aborted) setVideoList({ error: youtubeRequestMessage(error) });
    });
    return () => controller.abort();
  }, [playlist, connected, setOpened]);

  async function authorize() {
    setSignInError('');
    setConnecting(true);
    try {
      await connectYouTube();
    } catch (error) {
      setSignInError(error.message);
    } finally {
      setConnecting(false);
    }
  }

  function openPlaylist(details) {
    setLinkError('');
    setVideoList(null);
    setPlaylist({ ...details });
  }

  function openFromLink(event) {
    event.preventDefault();
    const id = parseYouTubePlaylist(link);
    if (!id) {
      setLinkError('Enter a YouTube or YouTube Music playlist URL.');
      return;
    }
    openPlaylist(entries.find((item) => item.id === id) ?? { id });
    setLink('');
  }

  const privacy = (
    <div className="youtube-privacy">
      <a href={import.meta.env.BASE_URL + 'youtube-privacy.html'} target="_blank" rel="noopener noreferrer">Connection privacy</a>
    </div>
  );

  if (!youtubeConfigured) {
    return (
      <>
        <p className="library-hint">Set <code>VITE_YOUTUBE_CLIENT_ID</code> in <code>.env.local</code> to your Google OAuth Web client ID, then restart Vite.</p>
        <a className="library-button" href="https://console.cloud.google.com/auth/clients" target="_blank" rel="noopener noreferrer">Google Cloud clients</a>
        {privacy}
      </>
    );
  }

  if (!connected) {
    return (
      <>
        <p className="library-hint">Connect the Google account you use for YouTube Music to load its playlists and liked music.</p>
        <button className="library-primary" type="button" disabled={connecting || (!signInReady && !signInError)} onClick={signInReady ? authorize : () => {
          setSignInError('');
          loadGoogleIdentity().then(() => setSignInReady(true)).catch((error) => setSignInError(error.message));
        }}>
          {connecting ? 'Connecting…' : signInReady ? 'Connect YouTube' : signInError ? 'Retry Google sign-in' : 'Loading Google sign-in…'}
        </button>
        {signInError && <p className="library-hint" role="alert">{signInError}</p>}
        {privacy}
      </>
    );
  }

  const likedTracks = liked.result?.data ?? [];
  const playlistTracks = videoList?.data?.tracks ?? [];
  const activity = view === 'recent' || view === 'most'
    ? [...listening.values()].sort((first, second) => (
      (view === 'most' ? second.count - first.count : 0) || second.at - first.at
    )).slice(0, 20)
    : [];
  const source = playlist && {
    title: videoList?.data?.title || playlist.title || 'YouTube playlist',
    url: `https://www.youtube.com/playlist?list=${playlist.id}`,
  };
  const unavailable = videoList?.data?.unavailable ?? 0;

  return (
    <>
      <div className="playlist-menu">
        <span className="youtube-account">
          {account?.channelUrl && account.channel ? <>
            Connected as <a href={account.channelUrl} target="_blank" rel="noopener noreferrer">{account.channel}</a>
          </> : account?.channel ? `Connected as ${account.channel}` : 'YouTube connected'}
        </span>
        <button className="library-button" type="button" onClick={disconnectYouTube}>Disconnect</button>
      </div>
      {!playlist && (
        <div className="library-tabs youtube-library-views" role="group" aria-label="YouTube library views">
          {libraryViews.map(([name, label]) => (
            <button className="library-button filter-chip" key={name} type="button"
              aria-pressed={view === name} onClick={() => setView(name)}>{label}</button>
          ))}
        </div>
      )}
      {playlist ? (
        <>
          <button className="library-button" type="button" onClick={() => setPlaylist(null)}>All YouTube playlists</button>
          <h3 className="youtube-playlist-title">{source.title}</h3>
          <RequestStatus result={videoList} loading="Loading playlist…" onRetry={() => openPlaylist(playlist)} />
          {videoList?.data && !playlistTracks.length &&
            <p className="library-hint">This playlist has no tracks available to display.</p>}
          {unavailable > 0 && <p className="library-hint">{unavailable} unavailable {unavailable === 1 ? 'entry' : 'entries'} skipped.</p>}
          {playlistTracks.length > 0 && <YouTubeTracks tracks={playlistTracks} onPlay={onPlay}
            playLabel="Play playlist" source={source} onShowOnWall={onShowOnWall} />}
        </>
      ) : view === 'playlists' ? (
        <>
          <RequestStatus result={playlists.result} loading="Loading your YouTube playlists…" onRetry={playlists.retry} />
          {account && !owned.length && <p className="library-hint">The connected channel has created no playlists.</p>}
          <details className="youtube-playlist-link">
            <summary>Open a playlist by link</summary>
            <p className="library-hint">Use a link for a playlist saved from another channel. It stays listed until you refresh or disconnect.</p>
            <form className="playlist-form" onSubmit={openFromLink}>
              <input aria-label="YouTube or YouTube Music playlist URL" placeholder="Paste a playlist URL" value={link}
                onChange={(event) => { setLink(event.target.value); setLinkError(''); }} maxLength={500} />
              <button className="library-button" type="submit" disabled={!link.trim()}>Open playlist</button>
            </form>
            {linkError && <p className="library-hint" role="alert">{linkError}</p>}
          </details>
          <ul className="track-list playlist-list">
            {entries.map((item) => (
              <li key={item.id}>
                <button className="playlist-entry" type="button" onClick={() => openPlaylist(item)}>
                  <strong>{item.title}</strong>
                  {item.count !== undefined && <span>{item.count} {item.count === 1 ? 'track' : 'tracks'}</span>}
                </button>
              </li>
            ))}
          </ul>
        </>
      ) : view === 'liked' ? (
        <>
          <p className="library-hint">Likes from your connected account that YouTube categorizes as music.</p>
          <RequestStatus result={liked.result} loading="Loading liked music…" onRetry={liked.retry} />
          {liked.result?.data && !likedTracks.length && <p className="library-hint">No liked music was found for this channel.</p>}
          {likedTracks.length > 0 && <YouTubeTracks tracks={likedTracks} onPlay={onPlay} />}
        </>
      ) : (
        <>
          <p className="library-hint">Based on YouTube tracks played on this page while connected.</p>
          {activity.length ? <YouTubeTracks tracks={activity.map(({ track }) => track)} onPlay={onPlay}
            trackDetail={view === 'most' ? ({ youtube }) => {
              const { count } = listening.get(youtube);
              return `${count} ${count === 1 ? 'play' : 'plays'}`;
            } : undefined} /> : <p className="library-hint">Play a track from a YouTube playlist or Liked music to get started.</p>}
        </>
      )}
      {privacy}
    </>
  );
}
