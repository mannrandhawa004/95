import React from 'react';

export default function TrackRow({ track, onPlay, detail, current, children }) {
  return (
    <li className="track-row">
      <button className="track-link" type="button" onClick={onPlay}
        aria-current={current ? 'true' : undefined} aria-label={`Open ${track.title} by ${track.artist}`}>
        <span className="track-cover" style={{ backgroundColor: track.color }}>
          {track.image && <img src={track.image} alt="" loading="lazy" />}
        </span>
        <span className="track-label">
          <strong>{track.title}</strong>
          <span>{detail ? `${track.artist} · ${detail}` : track.artist}</span>
        </span>
      </button>
      {children}
    </li>
  );
}
