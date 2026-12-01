import React, { useEffect, useRef, useState } from 'react';
import { relatedSongs } from './catalog.js';
import { emptyFilters, trackUrl } from './preferences.js';
import { wallFacets } from './records.js';
import TrackRow from './TrackRow.jsx';

export function Filters({ filters, onFilters }) {
  function toggleFacet(category, option) {
    const value = `${category.toLowerCase()}:${option}`;
    const { facets } = filters;
    onFilters({ ...filters, facets: facets.includes(value) ? facets.filter((facet) => facet !== value) : [...facets, value] });
  }

  return (
    <div className="filter-controls">
      <label className="filter-text">
        <span>Find on the wall or shelf</span>
        <input type="search" value={filters.text} maxLength={120} placeholder="Title, artist or tag"
          onChange={(event) => onFilters({ ...filters, text: event.target.value })} />
      </label>
      {Object.entries(wallFacets).map(([category, options]) => (
        <fieldset className="filter-group" key={category}>
          <legend>{category}</legend>
          <div className="filter-chips">
            {options.map((option) => (
              <button className="library-button filter-chip" key={option} type="button"
                aria-pressed={filters.facets.includes(`${category.toLowerCase()}:${option}`)}
                onClick={() => toggleFacet(category, option)}>{option}</button>
            ))}
          </div>
        </fieldset>
      ))}
      <div className="library-actions">
        <button className="library-button filter-chip" type="button" aria-pressed={filters.favoritesOnly}
          onClick={() => onFilters({ ...filters, favoritesOnly: !filters.favoritesOnly })}>Favorites only</button>
        <button className="library-button" type="button" onClick={() => onFilters(emptyFilters)}>Clear filters</button>
      </div>
    </div>
  );
}

export function QueueView({ queue, selected, shuffle, repeat, onShuffle, onRepeat, onReorder, onRemove, onPlay }) {
  return (
    <>
      <div className="queue-settings">
        <button className="library-button filter-chip" type="button" aria-pressed={shuffle} onClick={onShuffle}>Shuffle</button>
        <label>Repeat <select aria-label="Repeat" value={repeat} onChange={(event) => onRepeat(event.target.value)}>
          <option value="off">Off</option><option value="all">All tracks</option><option value="one">One track</option>
        </select></label>
      </div>
      {!queue.length && <p className="library-hint">Open a record or add a song from search to start your queue.</p>}
      <ol className="track-list">
        {queue.map((track, index) => (
          <TrackRow track={track} key={track.id} current={track.id === selected?.id}
            detail={track.id === selected?.id ? 'Current track' : undefined}
            onPlay={() => onPlay(track, { inQueue: true })}>
            <div className="queue-row-actions">
              <button className="library-button queue-icon" type="button" disabled={index === 0}
                aria-label={`Move ${track.title} up`} onClick={() => onReorder(track.id, -1)}>↑</button>
              <button className="library-button queue-icon" type="button" disabled={index === queue.length - 1}
                aria-label={`Move ${track.title} down`} onClick={() => onReorder(track.id, 1)}>↓</button>
              <button className="library-button queue-icon" type="button"
                aria-label={`Remove ${track.title} from queue`} onClick={() => onRemove(track.id)}>×</button>
            </div>
          </TrackRow>
        ))}
      </ol>
    </>
  );
}

export function SavedTracks({ tracks, recent, onPlay, onFavorite }) {
  const entries = recent ? tracks : tracks.map((track) => ({ track }));
  const order = entries.map((entry) => entry.track);
  if (!entries.length) {
    return <p className="library-hint">{recent ? 'Tracks appear here once video playback starts.' : 'Use the heart on a record or in the player to save a favorite.'}</p>;
  }
  return (
    <ul className="track-list">
      {entries.map(({ track, at }) => (
        <TrackRow key={track.id} track={track}
          detail={at && new Date(at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
          onPlay={() => onPlay(track, { queue: order })}>
          {!recent && <button className="library-button" type="button"
            aria-label={`Remove ${track.title} from favorites`} onClick={() => onFavorite(track)}>Remove</button>}
        </TrackRow>
      ))}
    </ul>
  );
}

export function Related({ record, onPlay, onQueue, onSave, queued }) {
  const [result, setResult] = useState(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    relatedSongs(record, controller.signal).then((tracks) => {
      if (!controller.signal.aborted) setResult({ tracks });
    }).catch(() => {
      if (!controller.signal.aborted) setResult({ error: true });
    });
    return () => controller.abort();
  }, [record, attempt]);

  if (!result) return <p className="library-hint" role="status">Finding songs by {record.artist}…</p>;
  if (result.error) {
    return <div role="status"><p className="library-hint">Related songs couldn’t be loaded.</p>
      <button className="library-button" type="button" onClick={() => { setResult(null); setAttempt((value) => value + 1); }}>Try again</button>
    </div>;
  }
  if (!result.tracks.length) return <p className="library-hint">No related songs were found for this artist.</p>;
  return (
    <ul className="track-list">
      {result.tracks.map((track) => (
        <TrackRow key={track.id} track={track} onPlay={() => onPlay(track, { queue: result.tracks })}>
          <div className="queue-row-actions">
            <button className="library-button" type="button" aria-label={`Add ${track.title} to queue`}
              disabled={queued.has(track.id)} onClick={() => onQueue(track)}>{queued.has(track.id) ? 'Queued' : 'Queue'}</button>
            <button className="library-button" type="button" aria-label={`Add ${track.title} to playlist`} onClick={() => onSave(track)}>Add</button>
          </div>
        </TrackRow>
      ))}
    </ul>
  );
}

export function ShareLink({ track }) {
  const url = trackUrl(track.id).href;
  const input = useRef(null);
  const [message, setMessage] = useState('');

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setMessage('Link copied.');
    } catch {
      input.current?.select();
      setMessage('Copy the selected link.');
    }
  }

  return (
    <>
      <div className="playlist-form">
        <input ref={input} aria-label="Track link" value={url} readOnly onFocus={(event) => event.target.select()} />
        <button className="library-primary" type="button" onClick={copy}>Copy link</button>
      </div>
      {message && <p className="library-hint" role="status">{message}</p>}
    </>
  );
}

export function Shortcuts() {
  const shortcuts = [
    ['← / →', 'Browse covers or move through the queue'],
    ['Space', 'Play or pause a video, or open audio controls'],
    ['Esc', 'Close a popup or return to the wall'],
    ['?', 'Show keyboard shortcuts'],
  ];
  return (
    <dl className="shortcuts">
      {shortcuts.map(([key, description]) => <div key={key}><dt><kbd>{key}</kbd></dt><dd>{description}</dd></div>)}
    </dl>
  );
}
