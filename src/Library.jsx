import React, { useEffect, useRef, useState } from 'react';
import { Filters, QueueView, Related, SavedTracks, ShareLink, Shortcuts } from './LibraryViews.jsx';
import Popup from './Popup.jsx';
import PunjabiPlaylist from './PunjabiPlaylist.jsx';
import { cleanSearchTerm } from './preferences.js';
import { canSaveTrack, isPublicYouTubeTrack, isYouTubeTrack } from './records.js';
import TrackRow from './TrackRow.jsx';
import YouTubePlaylists, { useYouTubeLibrary } from './YouTubePlaylists.jsx';
import { lookupPublicYouTubeTracks, searchYouTubeMusic, youtubeRequestMessage } from './youtube.js';

const libraryTabs = [['playlists', 'Playlists'], ['punjabi', 'Punjabi'], ['youtube', 'YouTube'], ['favorites', 'Favorites'], ['recent', 'Recent'], ['queue', 'Queue']];
const uploadDateFormat = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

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
  searchHistory, onRememberSearch, onClearSearchHistory, youtubeActive, youtubeListening, punjabiArtist, onPunjabiArtist,
}) {
  const [query, setQuery] = useState('');
  const [punjabiOnly, setPunjabiOnly] = useState(true);
  const [newest, setNewest] = useState(false);
  const [search, setSearch] = useState(null);
  const [message, setMessage] = useState('');
  const [playlistVideos, setPlaylistVideos] = useState(null);
  const youtubeLibrary = useYouTubeLibrary(youtubeActive);
  const request = useRef(null);
  const playlist = panel?.name === 'playlists' ? playlists.find((list) => list.id === panel.playlistId) : null;
  const playlistTracks = playlist?.tracks.map((track) => (youtubeActive && playlistVideos?.id === playlist.id
    ? playlistVideos.tracks.get(track.youtube) ?? track : track));
  const searchInput = useRef(null);
  const queued = new Set(queue.map((record) => record.id));

  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => {
    if (panel?.name === 'search' && youtubeActive) searchInput.current?.focus();
    else {
      request.current?.abort();
      request.current = null;
      setSearch((current) => !youtubeActive || current?.loading ? null : current);
    }
  }, [panel?.name, youtubeActive]);
  useEffect(() => {
    if (youtubeActive && panel?.name === 'youtube' && ['search', 'punjabi'].includes(panel.back)) onPanel({ name: panel.back });
  }, [youtubeActive, panel, onPanel]);
  useEffect(() => {
    if (!youtubeActive) {
      setPlaylistVideos(null);
      return;
    }
    const videos = playlist?.tracks.filter(isPublicYouTubeTrack).map((track) => track.youtube);
    if (!videos?.length) return;
    const controller = new AbortController();
    lookupPublicYouTubeTracks(videos, controller.signal).then((tracks) => {
      if (!controller.signal.aborted) setPlaylistVideos({ id: playlist.id, tracks });
    }).catch(() => {});
    return () => controller.abort();
  }, [playlist, youtubeActive]);
  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(() => setMessage(''), 3500);
    return () => window.clearTimeout(timer);
  }, [message]);

  function clearResults() {
    request.current?.abort();
    request.current = null;
    setSearch(null);
  }

  function searchFor(term) {
    setQuery(term);
    if (!youtubeActive) {
      onPanel({ name: 'youtube', back: 'search' });
      return;
    }
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    onRememberSearch(term);
    setMessage('');
    setSearch({ term, results: [], loading: true });
    searchYouTubeMusic(term, { punjabi: punjabiOnly, newest, preferredArtist: punjabiArtist }, controller.signal).then((results) => {
      if (!controller.signal.aborted) setSearch({ term, results });
    }).catch((error) => {
      if (!controller.signal.aborted) setSearch({ term, results: [], error: youtubeRequestMessage(error) });
    });
  }

  function submitSearch(event) {
    event.preventDefault();
    const term = cleanSearchTerm(query);
    if (term) searchFor(term);
  }

  function clearSearchHistory() {
    onClearSearchHistory();
    searchInput.current?.focus();
  }

  function finishSave(name) {
    setMessage(`Added to ${name}`);
    onPanel(panel.back ? { name: panel.back } : null);
  }

  const heading = {
    search: 'Search YouTube music',
    playlists: playlist?.name || 'Your playlists',
    punjabi: 'Punjabi playlist',
    youtube: 'YouTube library',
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
            {panel.name === 'search' && youtubeActive && <>
              <form className="song-search" role="search" onSubmit={submitSearch}>
                <label className="search-field">
                  <LibraryIcon name="search" />
                  <input ref={searchInput} type="search" aria-label="Search songs or artists" placeholder="Song or artist"
                    value={query} maxLength={120} onChange={(event) => { setQuery(event.target.value); clearResults(); }} />
                </label>
                <button className="library-primary" type="submit" disabled={!query.trim() || search?.loading}>Search</button>
              </form>
              <div className="library-actions youtube-search-options">
                <div className="library-actions" role="group" aria-label="Search language">
                  <button className="library-button filter-chip" type="button" aria-pressed={punjabiOnly}
                    onClick={() => { if (!punjabiOnly) clearResults(); setPunjabiOnly(true); }}>Punjabi</button>
                  <button className="library-button filter-chip" type="button" aria-pressed={!punjabiOnly}
                    onClick={() => { if (punjabiOnly) clearResults(); setPunjabiOnly(false); }}>All music</button>
                </div>
                <select aria-label="Sort YouTube results" value={newest ? 'newest' : 'relevance'}
                  onChange={(event) => { setNewest(event.target.value === 'newest'); clearResults(); }}>
                  <option value="relevance">Top matches</option>
                  <option value="newest">Newest uploads</option>
                </select>
              </div>
            </>}
            {(panel.name === 'search' || panel.name === 'punjabi') && !youtubeActive && <>
              <p className="library-hint">Connect YouTube to {panel.name === 'search' ? 'search for music' : 'load your Punjabi playlist'}.</p>
              <button className="library-primary" type="button" onClick={() => onPanel({ name: 'youtube', back: panel.name })}>Connect YouTube</button>
            </>}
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
              <YouTubePlaylists connected={youtubeActive} library={youtubeLibrary} listening={youtubeListening} onShowOnWall={onShowOnWall}
                onPlay={(track, tracks) => onPlay(track, { queue: tracks })} />
            )}
            {panel.name === 'punjabi' && youtubeActive && (
              <PunjabiPlaylist artist={punjabiArtist} onArtist={onPunjabiArtist} liked={youtubeLibrary.liked.result?.data ?? []}
                listening={youtubeListening} onPlay={(track, tracks) => onPlay(track, { queue: tracks })}
                onShowOnWall={onShowOnWall} onSave={onSave} />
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
                {canSaveTrack(selected) && <button className="library-button" type="button" onClick={() => onSave(selected)}>Add to playlist</button>}
                {!isYouTubeTrack(selected) && <button className="library-button" type="button" onClick={() => onPanel({ name: 'share' })}>Share track</button>}
                <a className="library-button" href={panel.watchUrl} target="_blank" rel="noopener noreferrer">{panel.watchLabel}</a>
                {selected.apple && <button className="library-button" type="button" onClick={() => onPanel({ name: 'related' })}>Related tracks</button>}
              </div>
            )}
            {panel.name === 'search' && youtubeActive && search && (
              <>
                {search.loading && <p className="library-hint" role="status">Searching for “{search.term}”…</p>}
                {search.error && <p className="library-hint" role="alert">{search.error}</p>}
                {!search.loading && !search.error && !search.results.length &&
                  <p className="library-hint" role="status">No {punjabiOnly ? 'Punjabi ' : ''}songs found on YouTube for “{search.term}”.</p>}
                {!search.loading && search.results.length > 0 && (
                  <div className="search-result-actions">
                    <button className="library-button" type="button" onClick={() => onShowOnWall(search.results)}>Show on wall</button>
                  </div>
                )}
                <ul className="track-list">
                  {search.results.map((track) => {
                    const uploaded = Date.parse(track.publishedAt);
                    return <TrackRow key={track.id} track={track} detail={Number.isFinite(uploaded) ? `Uploaded ${uploadDateFormat.format(uploaded)}` : undefined}
                      onPlay={() => onPlay(track, { queue: search.results })}>
                      <div className="queue-row-actions">
                        <button className="library-button" type="button" disabled={queued.has(track.id)}
                          aria-label={`Add ${track.title} to queue`} onClick={() => onQueue(track)}>
                          {queued.has(track.id) ? 'Queued' : 'Queue'}
                        </button>
                        <button className="library-button" type="button" aria-label={`Add ${track.title} to playlist`}
                          onClick={() => onSave(track)}>Add</button>
                      </div>
                    </TrackRow>;
                  })}
                </ul>
              </>
            )}

            {panel.name === 'save' && (
              <>
                {panel.back && (
                  <button className="library-button" type="button" onClick={() => onPanel({ name: panel.back })}>
                    {{ search: 'Back to search', related: 'Back to related tracks', punjabi: 'Back to Punjabi playlist' }[panel.back]}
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
                  {playlistTracks.length > 0 &&
                    <button className="library-primary" type="button" onClick={() => onPlay(playlistTracks[0], { queue: playlistTracks })}>
                      Play playlist
                    </button>}
                </div>
                {playlistTracks.length === 0 && <p className="library-hint">Search for a song and add it to this playlist.</p>}
                <ol className="track-list">
                  {playlistTracks.map((track) => (
                    <TrackRow key={track.id} track={track} onPlay={() => onPlay(track, { queue: playlistTracks })}>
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
