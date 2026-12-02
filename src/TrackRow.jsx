import React from 'react';
import Artwork from './Artwork.jsx';
import { isYouTubeTrack } from './records.js';

export default function TrackRow({ track, onPlay, detail, current, children }) {
  const artist = isYouTubeTrack(track) && track.artist !== 'YouTube' ? `${track.artist} · YouTube` : track.artist;
  return (
    <li className="track-row">
      <button className="track-link" type="button" onClick={onPlay}
        aria-current={current ? 'true' : undefined} aria-label={`Open ${track.title} by ${track.artist}`}>
        <span className="track-cover" style={{ backgroundColor: track.color }}>
          <Artwork record={track} size={100} loading="lazy" />
        </span>
        <span className="track-label">
          <strong>{track.title}</strong>
          <span>{detail ? `${artist} · ${detail}` : artist}</span>
        </span>
      </button>
      {children}
    </li>
  );
}
