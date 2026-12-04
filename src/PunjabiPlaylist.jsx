import React, { useEffect, useState } from 'react';
import { cleanSearchTerm } from './preferences.js';
import { searchYouTubeMusic, youtubeRequestMessage } from './youtube.js';
import { YouTubeTracks } from './YouTubePlaylists.jsx';

export default function PunjabiPlaylist({ artist, onArtist, liked, listening, onPlay, onShowOnWall, onSave }) {
  const [draft, setDraft] = useState(artist);
  const [result, setResult] = useState(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    searchYouTubeMusic(artist, { punjabi: true, newest: true, artistOnly: true }, controller.signal).then((tracks) => {
      if (controller.signal.aborted) return;
      setResult({ artist, tracks });
    }).catch((error) => {
      if (!controller.signal.aborted) setResult({ artist, error: youtubeRequestMessage(error) });
    });
    return () => controller.abort();
  }, [artist, attempt]);

  function submit(event) {
    event.preventDefault();
    const value = cleanSearchTerm(draft);
    if (value && value !== artist) onArtist(value);
  }

  const current = result?.artist === artist ? result : null;
  const played = [...listening.values()].filter(({ track }) => track.punjabi)
    .sort((first, second) => second.count - first.count || second.at - first.at);
  const tracks = new Map();
  for (const track of [
    ...played.filter(({ count }) => count > 1).slice(0, 6).map(({ track }) => track),
    ...(current?.tracks ?? []),
    ...played.map(({ track }) => track),
    ...liked.filter((track) => track.punjabi),
  ]) {
    if (!tracks.has(track.youtube)) tracks.set(track.youtube, track);
  }
  const playlist = [...tracks.values()].slice(0, 30);

  return (
    <>
      <form className="playlist-form" onSubmit={submit}>
        <input aria-label="Favorite Punjabi artist" placeholder="Punjabi artist" value={draft} maxLength={120}
          onChange={(event) => setDraft(event.target.value)} />
        <button className="library-button" type="submit" disabled={!cleanSearchTerm(draft) || cleanSearchTerm(draft) === artist}>Update artist</button>
      </form>
      <p className="library-hint">Recent uploads for {artist}, Punjabi likes, and Punjabi tracks you play in Record Wall.</p>
      {!current && <p className="library-hint" role="status">Finding Punjabi music by {artist}…</p>}
      {current?.error && <>
        <p className="library-hint" role="alert">{current.error}</p>
        <button className="library-button" type="button" onClick={() => { setResult(null); setAttempt((value) => value + 1); }}>Try again</button>
      </>}
      {current?.tracks && !playlist.length && <p className="library-hint">YouTube hasn’t tagged any matching uploads as Punjabi.</p>}
      {playlist.length > 0 && <YouTubeTracks tracks={playlist} onPlay={onPlay} playLabel="Play playlist" onShowOnWall={onShowOnWall} onSave={onSave} />}
    </>
  );
}
