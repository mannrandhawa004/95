import React, { useEffect, useEffectEvent, useRef, useState } from 'react';
import { searchSongs, searchWall } from './catalog.js';
import { Filters, QueueView, Related, SavedTracks, ShareLink, Shortcuts } from './LibraryViews.jsx';
import Popup from './Popup.jsx';
import { cleanSearchTerm } from './preferences.js';
import { isYouTubeTrack } from './records.js';
import TrackRow from './TrackRow.jsx';
import YouTubePlaylists from './YouTubePlaylists.jsx';

const libraryTabs = [['playlists', 'Playlists'], ['youtube', 'YouTube'], ['favorites', 'Favorites'], ['recent', 'Recent'], ['queue', 'Queue']];

function LibraryIcon({ name }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {name === 'search'
        ? <><circle cx="10.75" cy="10.75" r="5.75" /><path d="m15 15 4.25 4.25" /></>
        : <><path d="M4 6h16M4 11h11M4 16h8m5-2v6m-3-3h6" /></>}
    </svg>
  );
}

function CreatePlaylist({ withTrack, onCreate }) {
  const [name, setName] = useState('');

  function submit(event) {
    event.preventDefault();
    const title = name.trim();
    if (!title) return;
    onCreate(title);
    setName('');
  }

  return (
    <form className="playlist-form" onSubmit={submit}>
      <input aria-label="Playlist name" placeholder="New playlist name" maxLength={64} value={name}
        onChange={(event) => setName(event.target.value)} />
      <button className="library-primary" type="submit" disabled={!name.trim()}>
        {withTrack ? 'Create and add song' : 'Create playlist'}
      </button>
    </form>
  );
}

export default function Library({
  panel, onPanel, playlists, storageAvailable, onPlay, onShowOnWall, onSave, onCreate, onAdd, onRemove,
  selected, favorites, recent, filters, onFilters, onFavorite, queue, shuffle, repeat,
  onShuffle, onRepeat, onQueue, onRemoveQueued, onReorder,
  searchHistory, onRememberSearch, onClearSearchHistory, youtubeActive,
}) {
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState(null);
  const [message, setMessage] = useState('');
  const request = useRef(null);
  const historyRevision = useRef(0);
  const playlist = panel?.playlistId && playlists.find((list) => list.id === panel.playlistId);
  const searchInput = useRef(null);
  const queued = new Set(queue.map((record) => record.id));

  useEffect(() => () => request.current?.controller.abort(), []);
  useEffect(() => {
    if (panel?.name === 'search') searchInput.current?.focus();
  }, [panel?.name]);
  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(() => setMessage(''), 3500);
    return () => window.clearTimeout(timer);
  }, [message]);

  function runSearch(term, submitted = false) {
    if (submitted) onRememberSearch(term);
    const current = request.current;
    if (current?.term === term && !current.controller.signal.aborted) return;
    current?.controller.abort();
    const controller = new AbortController();
    request.current = { term, controller };
    const revision = historyRevision.current;
    const local = searchWall(term);
    setMessage('');
    setSearch({ term, results: local, loading: true });
    searchSongs(term, controller.signal).then((results) => {
      if (controller.signal.aborted) return;
      setSearch({ term, results, loading: false });
      if (results.length && !submitted && revision === historyRevision.current) onRememberSearch(term);
    }).catch(() => {
      if (controller.signal.aborted) return;
      request.current = null;
      setSearch({ term, results: local, loading: false, failed: true });
      if (local.length && !submitted && revision === historyRevision.current) onRememberSearch(term);
    });
  }

  const searchAsTyped = useEffectEvent((term) => runSearch(term));

  useEffect(() => {
    if (panel?.name !== 'search') return;
    const term = cleanSearchTerm(query);
    if (request.current?.term !== term) request.current?.controller.abort();
    if (!term) {
      request.current = null;
      setSearch(null);
      return;
    }
    const timer = window.setTimeout(() => searchAsTyped(term), 350);
    return () => window.clearTimeout(timer);
  }, [query, panel?.name]);

  function searchFor(term) {
    setQuery(term);
    runSearch(term, true);
  }

  function submitSearch(event) {
    event.preventDefault();
    const term = cleanSearchTerm(query);
    if (term) searchFor(term);
  }

  function clearSearchHistory() {
    historyRevision.current += 1;
    onClearSearchHistory();
    searchInput.current?.focus();
  }

  function finishSave(name) {
    setMessage(`Added to ${name}`);
    onPanel(panel.back ? { name: panel.back } : null);
  }

  const heading = {
    search: 'Search music',
    playlists: playlist?.name || 'Your playlists',
    youtube: 'YouTube playlists',
    save: 'Add to playlist',
    favorites: 'Favorites',
    recent: 'Recently played',
    queue: 'Playback queue',
    filters: 'Wall filters',
    shortcuts: 'Keyboard shortcuts',
    'track-options': 'Track options',
    related: 'Related tracks',
    share: 'Share track',
  }[panel?.name];

  return (
    <div className="library">
      <div className="library-launchers">
        <button className="library-launcher" type="button" aria-label="Search music" title="Search music" aria-haspopup="dialog"
          onClick={() => onPanel({ name: 'search' })}>
          <LibraryIcon name="search" />
        </button>
        <button className="library-launcher" type="button" aria-label="Playlists" title="Playlists" aria-haspopup="dialog"
          onClick={() => onPanel({ name: 'playlists' })}>
          <LibraryIcon name="playlists" />
        </button>
      </div>

      <Popup open={Boolean(panel)} onDismiss={() => onPanel(null)} titleId="library-popup-title" className="library-panel">
        {panel && (
          <>
            <header className="library-heading">
              <h2 id="library-popup-title">{heading}</h2>
              <button className="popup-close" type="button" aria-label="Close popup" onClick={() => onPanel(null)}>×</button>
            </header>
            {libraryTabs.some(([name]) => name === panel.name) && (
              <nav className="library-tabs" aria-label="Music library">
                {libraryTabs.map(([name, label]) => (
                  <button className="library-button filter-chip" type="button" key={name}
                    aria-current={panel.name === name ? 'page' : undefined} onClick={() => onPanel({ name })}>{label}</button>
                ))}
                <button className="library-button shortcut-button" type="button" aria-label="Keyboard shortcuts"
                  onClick={() => onPanel({ name: 'shortcuts' })}>?</button>
              </nav>
            )}
            {panel.name === 'search' && (
              <form className="song-search" role="search" onSubmit={submitSearch}>
                <label className="search-field">
                  <LibraryIcon name="search" />
                  <input ref={searchInput} type="search" aria-label="Search songs or artists" placeholder="Song or artist"
                    value={query} maxLength={120} onChange={(event) => setQuery(event.target.value)} />
                </label>
                <button className="library-primary" type="submit" disabled={!query.trim()}>Search</button>
              </form>
            )}
            {panel.name === 'search' && searchHistory.length > 0 && (
              <section className="recent-searches" aria-labelledby="recent-searches-title">
                <div className="recent-searches-heading">
                  <h3 id="recent-searches-title">Recent searches</h3>
                  <button className="library-button" type="button" aria-label="Clear search history" onClick={clearSearchHistory}>Clear</button>
                </div>
                <ul className="recent-search-list">
                  {searchHistory.map((term) => (
                    <li key={term}>
                      <button className="library-button" type="button" title={term}
                        aria-label={`Search again for ${term}`} onClick={() => searchFor(term)}>{term}</button>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {message && <p className="library-feedback" role="status">{message}</p>}
            {panel.name === 'filters' && <Filters filters={filters} onFilters={onFilters} />}
            {panel.name === 'shortcuts' && <Shortcuts />}
            {panel.name === 'favorites' && <SavedTracks tracks={favorites} onPlay={onPlay} onFavorite={onFavorite} />}
            {panel.name === 'youtube' && (
              <YouTubePlaylists connected={youtubeActive} onShowOnWall={onShowOnWall}
                onPlay={(track, tracks) => onPlay(track, { queue: tracks })} />
            )}
            {panel.name === 'recent' && <SavedTracks tracks={recent} recent onPlay={onPlay} />}
            {panel.name === 'queue' && <QueueView queue={queue} selected={selected} shuffle={shuffle} repeat={repeat}
              onShuffle={onShuffle} onRepeat={onRepeat} onReorder={onReorder} onRemove={onRemoveQueued} onPlay={onPlay} />}
            {panel.name === 'share' && selected && <ShareLink track={selected} />}
            {panel.name === 'related' && selected?.apple && (
              <Related key={selected.id} record={selected} onPlay={onPlay} onQueue={onQueue} onSave={onSave} queued={queued} />
            )}
            {panel.name === 'track-options' && selected && (
              <div className="library-actions">
                {isYouTubeTrack(selected)
                  ? <a className="library-button" href={`https://www.youtube.com/watch?v=${selected.youtube}`} target="_blank" rel="noopener noreferrer">Open on YouTube</a>
                  : <button className="library-button" type="button" onClick={() => onPanel({ name: 'share' })}>Share track</button>}
                {selected.apple && <button className="library-button" type="button" onClick={() => onPanel({ name: 'related' })}>Related tracks</button>}
              </div>
            )}
            {panel.name === 'search' && search && (
              <>
                {search.loading && <p className="library-hint" role="status">Searching for “{search.term}”…</p>}
                {search.failed && <p className="library-hint" role="status">The music catalog is unavailable. Try your search again.</p>}
                {!search.loading && !search.failed && !search.results.length &&
                  <p className="library-hint" role="status">No songs found for “{search.term}”.</p>}
                {!search.loading && search.results.length > 0 && (
                  <div className="search-result-actions">
                    <button className="library-button" type="button" onClick={() => onShowOnWall(search.results)}>Show on wall</button>
                  </div>
                )}
                <ul className="track-list">
                  {search.results.map((track) => (
                    <TrackRow key={track.id} track={track} onPlay={() => onPlay(track, { queue: search.results })}>
                      <div className="queue-row-actions">
                        <button className="library-button" type="button" disabled={queued.has(track.id)}
                          aria-label={`Add ${track.title} to queue`} onClick={() => onQueue(track)}>
                          {queued.has(track.id) ? 'Queued' : 'Queue'}
                        </button>
                        <button className="library-button" type="button" aria-label={`Add ${track.title} to playlist`}
                          onClick={() => onSave(track)}>Add</button>
                      </div>
                    </TrackRow>
                  ))}
                </ul>
              </>
            )}

            {panel.name === 'save' && (
              <>
                {panel.back && (
                  <button className="library-button" type="button" onClick={() => onPanel({ name: panel.back })}>
                    {panel.back === 'search' ? 'Back to search' : 'Back to related tracks'}
                  </button>
                )}
                <p className="library-hint">{panel.track.title} · {panel.track.artist}</p>
                <ul className="track-list">
                  {playlists.map((list) => {
                    const added = list.tracks.some((track) => track.id === panel.track.id);
                    return (
                      <li className="playlist-choice" key={list.id}>
                        <span>{list.name}</span>
                        <button className="library-button" type="button" disabled={added} aria-label={`Add to ${list.name}`}
                          onClick={() => { onAdd(list.id, panel.track); finishSave(list.name); }}>
                          {added ? 'Added' : 'Add song'}
                        </button>
                      </li>
                    );
                  })}
                </ul>
                <CreatePlaylist key={panel.track.id} withTrack onCreate={(name) => {
                  onCreate(name, panel.track);
                  finishSave(name);
                }} />
              </>
            )}

            {panel.name === 'playlists' && (playlist ? (
              <>
                <div className="playlist-menu">
                  <button className="library-button" type="button" onClick={() => onPanel({ name: 'playlists' })}>All playlists</button>
                  {playlist.tracks.length > 0 &&
                    <button className="library-primary" type="button" onClick={() => onPlay(playlist.tracks[0], { playlistId: playlist.id })}>
                      Play playlist
                    </button>}
                </div>
                {playlist.tracks.length === 0 && <p className="library-hint">Search for a song and add it to this playlist.</p>}
                <ol className="track-list">
                  {playlist.tracks.map((track) => (
                    <TrackRow key={track.id} track={track} onPlay={() => onPlay(track, { playlistId: playlist.id })}>
                      <button className="library-button" type="button" aria-label={`Remove ${track.title} from ${playlist.name}`}
                        onClick={() => onRemove(playlist.id, track.id)}>Remove</button>
                    </TrackRow>
                  ))}
                </ol>
              </>
            ) : (
              <>
                <CreatePlaylist onCreate={(name) => onPanel({ name: 'playlists', playlistId: onCreate(name) })} />
                {!playlists.length && <p className="library-hint">Create a playlist to save songs from the wall or search.</p>}
                <ul className="track-list playlist-list">
                  {playlists.map((list) => (
                    <li key={list.id}>
                      <button className="playlist-entry" type="button" onClick={() => onPanel({ name: 'playlists', playlistId: list.id })}>
                        <strong>{list.name}</strong>
                        <span>{list.tracks.length} {list.tracks.length === 1 ? 'song' : 'songs'}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            ))}
            {!storageAvailable && panel.name !== 'search' &&
              <p className="library-hint" role="status">Browser storage is unavailable. Playlists are saved for this visit.</p>}
          </>
        )}
      </Popup>
      {message && !panel && <p className="library-message" role="status">{message}</p>}
    </div>
  );
}
