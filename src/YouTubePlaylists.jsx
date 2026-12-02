import React, { useEffect, useState } from 'react';
import TrackRow from './TrackRow.jsx';
import {
  connectYouTube, disconnectYouTube, listYouTubePlaylists, loadGoogleIdentity,
  parseYouTubePlaylist, readYouTubePlaylist, youtubeConfigured,
} from './youtube.js';

function requestMessage(error) {
  if (error.name === 'TimeoutError') return 'YouTube took too long to respond. Try again.';
  if (error instanceof TypeError) return 'Could not reach YouTube. Check your connection and try again.';
  return error.message;
}

export default function YouTubePlaylists({ connected, onPlay, onShowOnWall }) {
  const [signInReady, setSignInReady] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [signInError, setSignInError] = useState('');
  const [library, setLibrary] = useState(null);
  const [libraryAttempt, setLibraryAttempt] = useState(0);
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

  useEffect(() => {
    if (!connected) {
      setLibrary(null);
      setPlaylist(null);
      setVideoList(null);
      setLink('');
      return;
    }
    const controller = new AbortController();
    listYouTubePlaylists(controller.signal).then((value) => {
      if (!controller.signal.aborted) setLibrary(value);
    }).catch((error) => {
      if (!controller.signal.aborted) setLibrary({ error: requestMessage(error) });
    });
    return () => controller.abort();
  }, [connected, libraryAttempt]);

  useEffect(() => {
    if (!playlist || !connected) return;
    const controller = new AbortController();
    readYouTubePlaylist(playlist, controller.signal).then((value) => {
      if (!controller.signal.aborted) setVideoList(value);
    }).catch((error) => {
      if (!controller.signal.aborted) setVideoList({ error: requestMessage(error) });
    });
    return () => controller.abort();
  }, [playlist, connected]);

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
    openPlaylist(library?.playlists?.find((item) => item.id === id) ?? { id });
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
        <p className="library-hint">Connect the Google account you use for YouTube or YouTube Music to browse its playlists.</p>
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

  const tracks = videoList?.tracks ?? [];
  const sourceUrl = playlist ? `https://www.youtube.com/playlist?list=${playlist.id}` : null;
  return (
    <>
      <div className="playlist-menu">
        <span className="youtube-account">
          {library?.channelUrl && library.channel ? <>
            Connected as <a href={library.channelUrl} target="_blank" rel="noopener noreferrer">{library.channel}</a>
          </> : library?.channel ? `Connected as ${library.channel}` : 'YouTube connected'}
        </span>
        <button className="library-button" type="button" onClick={disconnectYouTube}>Disconnect</button>
      </div>
      {playlist ? (
        <>
          <button className="library-button" type="button" onClick={() => setPlaylist(null)}>All YouTube playlists</button>
          <h3 className="youtube-playlist-title">{videoList?.title || playlist.title || 'YouTube playlist'}</h3>
          {!videoList && <p className="library-hint" role="status">Loading playlist…</p>}
          {videoList?.error && <>
            <p className="library-hint" role="alert">{videoList.error}</p>
            <button className="library-button" type="button" onClick={() => openPlaylist(playlist)}>Try again</button>
          </>}
          {videoList && !videoList.error && !tracks.length &&
            <p className="library-hint">This playlist has no tracks available to display.</p>}
          {videoList?.unavailable > 0 && <p className="library-hint">{videoList.unavailable} unavailable {videoList.unavailable === 1 ? 'entry' : 'entries'} skipped.</p>}
          {tracks.length > 0 && (
            <>
              <div className="library-actions youtube-playlist-actions">
                <button className="library-primary" type="button" onClick={() => onPlay(tracks[0], tracks)}>Play playlist</button>
                <button className="library-button" type="button" onClick={() => onShowOnWall(tracks, { title: videoList.title, url: sourceUrl })}>Show on wall</button>
                <a className="library-button" href={sourceUrl} target="_blank" rel="noopener noreferrer">Open on YouTube</a>
              </div>
              <ol className="track-list">
                {tracks.map((track) => <TrackRow key={track.id} track={track} onPlay={() => onPlay(track, tracks)} />)}
              </ol>
            </>
          )}
        </>
      ) : (
        <>
          {library?.playlists && (
            <p className="library-hint">This list shows playlists created by the connected channel. Paste the link to open a playlist you saved from another channel.</p>
          )}
          <form className="playlist-form" onSubmit={openFromLink}>
            <input aria-label="YouTube or YouTube Music playlist URL" placeholder="Paste a playlist URL" value={link}
              onChange={(event) => { setLink(event.target.value); setLinkError(''); }} maxLength={500} />
            <button className="library-button" type="submit" disabled={!link.trim()}>Open playlist</button>
          </form>
          {linkError && <p className="library-hint" role="alert">{linkError}</p>}
          {!library && <p className="library-hint" role="status">Loading your YouTube playlists…</p>}
          {library?.error && <>
            <p className="library-hint" role="alert">{library.error}</p>
            <button className="library-button" type="button" onClick={() => { setLibrary(null); setLibraryAttempt((attempt) => attempt + 1); }}>Try again</button>
          </>}
          {library?.playlists?.length === 0 &&
            <p className="library-hint">The connected channel has created no playlists.</p>}
          <ul className="track-list playlist-list">
            {library?.playlists?.map((item) => (
              <li key={item.id}>
                <button className="playlist-entry" type="button" onClick={() => openPlaylist(item)}>
                  <strong>{item.title}</strong>
                  {item.count !== undefined && <span>{item.count} {item.count === 1 ? 'track' : 'tracks'}</span>}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      {privacy}
    </>
  );
}
