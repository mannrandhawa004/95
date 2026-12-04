import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import Artwork, { ArtworkContext } from './Artwork.jsx';
import { artworkKey, findArtwork, loadWallArtwork, lookupSong, matchesText, recordImage } from './catalog.js';
import { canSaveTrack, covers, isYouTubeTrack, recordInk, roomImage, shelf } from './records.js';
import Library from './Library.jsx';
import Player from './Player.jsx';
import { readPlaylists, writePlaylists } from './playlists.js';
import { emptyFilters, readPreferences, recentSearches, savedPanels, trackUrl, validTrackId, writePreferences } from './preferences.js';
import { moveTrack, nextTrack, shuffleUpcoming } from './queue.js';
import { subscribeToYouTube, youtubeConnected } from './youtube.js';

const STAGE_WIDTH = 1600;
const STAGE_HEIGHT = 893;
const COVER_STEP = 129;
const SPINE_STEP = 18.3;
const clockTime = new Intl.DateTimeFormat('en-GB', {
  hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
});

function getLayout() {
  const { innerWidth: width, innerHeight: height } = window;
  const scale = Math.max(width / STAGE_WIDTH, height / STAGE_HEIGHT);
  const x = (width - STAGE_WIDTH * scale) / 2;
  const y = (height - STAGE_HEIGHT * scale) / 2;
  const visibleLeft = -x / scale;
  const visibleRight = (width - x) / scale;
  const left = Math.max(240, visibleLeft) + 8;
  const right = Math.min(1265, visibleRight) - 8;
  const top = Math.max(62, -y / scale) + 8;
  const wallWidth = right - left;
  const shelfLeft = Math.max(420, visibleLeft);
  const shelfRight = Math.min(1226, visibleRight);

  return {
    transform: `translate(${x}px, ${y}px) scale(${scale})`,
    scale,
    left,
    top,
    wallWidth,
    shelfLeft,
    shelfWidth: Math.max(0, shelfRight - shelfLeft),
    recordScale: Math.max(0.45, Math.min(1, (wallWidth - 24) / 398)),
  };
}

function Header() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <header id="hdr">
      <div className="me">
        <span className="nm">95</span>
      </div>
      <time className="clk" dateTime={now.toISOString()}>
        <span className="t">{clockTime.format(now)}</span>
        <span className="d">{now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}</span>
      </time>
    </header>
  );
}

function RecordFace({ record }) {
  return (
    <Artwork record={record} fallback={
      <span className={`plain pattern-${record.pattern ?? 0}`} style={{ backgroundColor: record.color, color: recordInk(record.color) }}>
        <span className="pa">{record.artist}</span>
        <span className="py">{record.year}</span>
        <span className="pt">{record.title}</span>
      </span>
    } />
  );
}

function Shelf({ layout, selected, records, startAtBeginning, onSelect }) {
  const shelfRef = useRef(null);
  const contentWidth = records.length * SPINE_STEP;

  useEffect(() => {
    const scroller = shelfRef.current;
    scroller.scrollLeft = startAtBeginning ? 0 : Math.max(0, (contentWidth - scroller.clientWidth) / 2);
  }, [contentWidth, layout.shelfWidth, startAtBeginning]);

  return (
    <div id="spines" ref={shelfRef} style={{ left: layout.shelfLeft, width: layout.shelfWidth }} aria-label="Record shelf" role="group">
      <div className="spine-row" style={{ width: contentWidth }}>
        {records.map((record, index) => {
          const label = record.album || record.title;
          const height = 101 + (index * 37) % 11;
          const isSelected = selected?.id === record.id;
          const style = {
            '--c': record.color,
            '--tx': recordInk(record.color),
            '--a': `${((index * 53) % 17 - 8) / 10}deg`,
            height,
            left: index * SPINE_STEP,
          };
          return (
            <button
              key={record.id} type="button" className={`sp ${isSelected ? 'out' : ''}`}
              style={style} onClick={() => onSelect(record)} aria-pressed={isSelected}
              aria-label={`${label} by ${record.artist}`}
            >
              <span className="lbl"><b>{label}</b><i>{record.artist}</i></span>
              <span className="ring" aria-hidden="true" />
              <span className="tip" aria-hidden="true"><b>{label}</b><span>{record.artist}</span></span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default function App() {
  const [layout, setLayout] = useState(getLayout);
  const [focusId, setFocusId] = useState(covers[6].id);
  const [preferences, setPreferences] = useState(readPreferences);
  const [selection, setSelection] = useState(null);
  const [queue, setQueue] = useState([]);
  const [playing, setPlaying] = useState(false);
  const [panel, setPanel] = useState(null);
  const [routeReady, setRouteReady] = useState(false);
  const [notice, setNotice] = useState('');
  const [playlists, setPlaylists] = useState(readPlaylists);
  const [storageAvailable, setStorageAvailable] = useState(true);
  const [artworks, setArtworks] = useState({});
  const [wallLoading, setWallLoading] = useState(true);
  const [wallView, setWallView] = useState(null);
  const youtubeActive = useSyncExternalStore(subscribeToYouTube, youtubeConnected);
  const [youtubeListening, setYouTubeListening] = useState(() => new Map());
  const [dragOffset, setDragOffset] = useState(null);
  const drag = useRef(null);
  const lastWheel = useRef(-Infinity);
  const player = useRef(null);
  const routeRequest = useRef(null);
  const collectionFocus = useRef(focusId);
  const pendingQueue = useRef([]);
  const queueOrder = useRef([]);
  const initial = useRef({ preferences, playlists });
  const hadYouTube = useRef(youtubeActive);
  const selected = selection?.record;
  const wallResults = wallView?.tracks;
  const { filters, favorites, recent, repeat, shuffle } = preferences;
  const likedIds = new Set(favorites.map((record) => record.id));
  const filtering = !wallResults && Boolean(filters.text || filters.facets.length || filters.favoritesOnly);
  const visibleShelf = wallResults ?? (filtering ? shelf.filter((record) =>
    matchesText(record, filters.text) && (!filters.favoritesOnly || likedIds.has(record.id)) &&
    ['genre', 'mood'].every((category) => {
      const values = filters.facets.filter((facet) => facet.startsWith(category + ':'));
      return !values.length || values.includes(category + ':' + record[category]);
    }),
  ) : shelf);
  const visibleCovers = wallResults ?? (filtering ? visibleShelf.filter((record) => record.catalogId || recordImage(record)) : covers);
  const focus = Math.max(0, visibleCovers.findIndex((record) => record.id === focusId));
  const needsArtwork = Boolean(selected && !recordImage(selected) && !artworks[artworkKey(selected)] &&
    (!selected.catalogId || !wallLoading));
  const previousTrack = nextTrack(queue, selected?.id, -1, repeat === 'all');
  const followingTrack = nextTrack(queue, selected?.id, 1, repeat === 'all');

  function updatePreference(change) {
    setPreferences((current) => ({ ...current, ...change }));
  }

  function rememberSearch(term) {
    setPreferences((current) => current.searchHistory[0] === term ? current : ({
      ...current,
      searchHistory: recentSearches([term, ...current.searchHistory]),
    }));
  }

  function moveFocus(amount) {
    const index = Math.max(0, Math.min(visibleCovers.length - 1, focus + amount));
    if (visibleCovers[index]) setFocusId(visibleCovers[index].id);
  }

  function activateRecord(record, play, showVideo) {
    if (visibleCovers.some((cover) => cover.id === record.id)) setFocusId(record.id);
    setPlaying(false);
    setSelection((previous) => ({
      record,
      play: Boolean(play),
      showVideo: Boolean(showVideo),
      revision: (previous?.revision ?? 0) + 1,
    }));
  }

  function selectRecord(record, { queue: source, playlistId, inQueue = false } = {}) {
    if (!record || (selected?.id === record.id && !source && !playlistId && !inQueue)) return;
    routeRequest.current?.abort();
    if (!routeReady) {
      setRouteReady(true);
      setNotice('');
    }
    if (!inQueue) {
      const tracks = source ?? playlists.find((list) => list.id === playlistId)?.tracks ??
        (visibleCovers.some((cover) => cover.id === record.id) ? visibleCovers : record.apple ? [record] : visibleShelf);
      const entries = new Map(tracks.map((item) => [item.id, item]));
      entries.set(record.id, record);
      for (const item of pendingQueue.current) entries.set(item.id, item);
      pendingQueue.current = [];
      const records = [...entries.values()];
      queueOrder.current = records;
      setQueue(shuffle ? shuffleUpcoming([record, ...records.filter((item) => item.id !== record.id)], record.id) : records);
    }
    activateRecord(record, true, false);
  }

  function returnToWall() {
    if (!routeReady) {
      routeRequest.current?.abort();
      setRouteReady(true);
      setNotice('');
    }
    setSelection(null);
    setPlaying(false);
  }

  function stepRecord(amount, play, showVideo) {
    const next = amount < 0 ? previousTrack : followingTrack;
    if (next) activateRecord(next, play, showVideo);
  }

  function playFromLibrary(record, source) {
    selectRecord(record, source);
    setPanel(null);
  }

  function showResultsOnWall(records, source) {
    if (!wallResults) collectionFocus.current = visibleCovers[focus]?.id ?? focusId;
    setWallView({ tracks: records, source });
    setFocusId(records[0].id);
    returnToWall();
    setPanel(null);
  }

  function showCollection() {
    setWallView(null);
    setFocusId(collectionFocus.current);
  }

  function openSave(track) {
    if (!canSaveTrack(track)) return;
    setPanel((current) => ({ name: 'save', track, back: ['search', 'related', 'punjabi'].includes(current?.name) ? current.name : null }));
  }

  function addToQueue(record) {
    if (!selected) pendingQueue.current = [...new Map([...pendingQueue.current, record].map((item) => [item.id, item])).values()];
    if (!queueOrder.current.some((item) => item.id === record.id)) queueOrder.current = [...queueOrder.current, record];
    setQueue((current) => current.some((item) => item.id === record.id) ? current : [...current, record]);
  }

  function removeFromQueue(id) {
    pendingQueue.current = pendingQueue.current.filter((record) => record.id !== id);
    queueOrder.current = queueOrder.current.filter((record) => record.id !== id);
    setQueue((current) => current.filter((record) => record.id !== id));
  }

  function reorderQueue(id, direction) {
    pendingQueue.current = moveTrack(pendingQueue.current, id, direction);
    queueOrder.current = moveTrack(queueOrder.current, id, direction);
    setQueue((current) => moveTrack(current, id, direction));
  }

  function changeShuffle() {
    updatePreference({ shuffle: !shuffle });
    if (shuffle) setQueue(queueOrder.current);
    else setQueue((current) => shuffleUpcoming(current, selected?.id));
  }

  function toggleFavorite(record) {
    if (isYouTubeTrack(record)) return;
    setPreferences((current) => ({
      ...current,
      favorites: current.favorites.some((item) => item.id === record.id)
        ? current.favorites.filter((item) => item.id !== record.id)
        : [record, ...current.favorites],
    }));
  }

  function recordPlayback(record) {
    const at = Date.now();
    if (isYouTubeTrack(record) && youtubeConnected()) {
      setYouTubeListening((current) => {
        const listening = new Map(current);
        const id = record.youtube;
        listening.set(id, {
          track: { ...record, id: `yt-${id}` },
          at,
          count: (current.get(id)?.count ?? 0) + 1,
        });
        return listening;
      });
    }
    setPreferences((current) => ({
      ...current,
      recent: [{ track: record, at }, ...current.recent.filter(({ track }) => track.id !== record.id)].slice(0, 20),
    }));
  }

  function createPlaylist(name, firstTrack) {
    const id = globalThis.crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const list = { id, name, tracks: firstTrack ? [firstTrack] : [] };
    setPlaylists((current) => [...current, list]);
    return id;
  }

  function addToPlaylist(id, track) {
    setPlaylists((current) => current.map((list) =>
      list.id === id && !list.tracks.some((item) => item.id === track.id)
        ? { ...list, tracks: [...list.tracks, track] }
        : list,
    ));
  }

  function removeFromPlaylist(id, trackId) {
    setPlaylists((current) => current.map((list) =>
      list.id === id ? { ...list, tracks: list.tracks.filter((track) => track.id !== trackId) } : list,
    ));
  }

  useEffect(() => {
    if (!youtubeActive && hadYouTube.current) {
      setYouTubeListening(new Map());
      if (isYouTubeTrack(selected)) returnToWall();
      if (wallResults?.some(isYouTubeTrack)) showCollection();
      pendingQueue.current = pendingQueue.current.filter((track) => !isYouTubeTrack(track));
      queueOrder.current = queueOrder.current.filter((track) => !isYouTubeTrack(track));
      setQueue((current) => current.filter((track) => !isYouTubeTrack(track)));
      setPreferences((current) => ({
        ...current,
        recent: current.recent.filter((item) => !isYouTubeTrack(item.track)),
      }));
    }
    hadYouTube.current = youtubeActive;
  }, [youtubeActive, selected, wallResults]);

  useEffect(() => {
    const controller = new AbortController();
    routeRequest.current = controller;
    const { preferences: saved, playlists: savedLists } = initial.current;
    const requested = new URL(window.location.href).searchParams.get('track');
    const id = requested ?? saved.track?.id;
    const known = [
      ...shelf, ...saved.favorites, ...saved.recent.map((entry) => entry.track), ...saved.queue,
      ...savedLists.flatMap((list) => list.tracks), saved.track,
    ].find((record) => record?.id === id);

    function finish(record, error) {
      if (controller.signal.aborted) return;
      if (record) {
        const matchingQueue = saved.track?.id === record.id && saved.queue.length;
        const tracks = matchingQueue ? saved.queue : covers.some((cover) => cover.id === record.id) ? covers : [record];
        queueOrder.current = matchingQueue && saved.queueOrder.length ? saved.queueOrder : tracks;
        setQueue(tracks);
        activateRecord(record, false, false);
      } else if (!requested) {
        pendingQueue.current = saved.queue;
        queueOrder.current = saved.queueOrder.length ? saved.queueOrder : saved.queue;
        setQueue(saved.queue);
      }
      if (saved.panel && (!requested || requested === saved.track?.id)) setPanel({ name: saved.panel });
      if (error) setNotice(error);
      setRouteReady(true);
    }

    if (known || !requested) finish(known);
    else if (validTrackId(requested) && requested.startsWith('apple-')) {
      setNotice('Loading shared track…');
      lookupSong(requested.slice(6), controller.signal).then((record) => {
        finish(record, record ? '' : 'This shared track is unavailable.');
        if (record && !controller.signal.aborted) setNotice('');
      }).catch(() => finish(null, 'Could not load the shared track. Try searching for it.'));
    } else {
      finish(null, 'This shared track was not found.');
    }
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!routeReady) return;
    const url = trackUrl(isYouTubeTrack(selected) ? null : selected?.id);
    if (url.href !== window.location.href) window.history.replaceState(window.history.state, '', url);
  }, [routeReady, selected?.id]);

  useEffect(() => {
    if (!routeReady) return;
    try {
      const savedPanel = panel?.name === 'save' ? panel.back : panel?.name;
      writePreferences({ ...preferences, track: selected ?? null, queue, queueOrder: queueOrder.current, panel: savedPanels.includes(savedPanel) ? savedPanel : null });
    } catch {
      setStorageAvailable(false);
    }
  }, [routeReady, preferences, selected, queue, panel]);

  useEffect(() => {
    if (!notice || !routeReady) return;
    const timer = window.setTimeout(() => setNotice(''), 4500);
    return () => window.clearTimeout(timer);
  }, [notice, routeReady]);

  useEffect(() => {
    if (!selected) return;
    const upcoming = [];
    let cursor = selected.id;
    for (let step = 0; step < 2; step += 1) {
      const track = nextTrack(queue, cursor, 1, repeat === 'all');
      if (!track || upcoming.some((item) => item.id === track.id) || track.id === selected.id) break;
      upcoming.push(track);
      cursor = track.id;
    }
    const links = [];
    for (const [index, track] of upcoming.entries()) {
      const image = recordImage(track);
      if (image) { const img = new Image(); img.src = image; }
      if (track.youtube) {
        if (index === 0) {
          const link = document.createElement('link');
          link.rel = 'prefetch';
          link.as = 'document';
          link.href = `https://www.youtube.com/embed/${track.youtube}?autoplay=1&enablejsapi=1&playsinline=1`;
          document.head.append(link);
          links.push(link);
        }
      }
    }
    return () => links.forEach((link) => link.remove());
  }, [selected, queue, repeat]);

  useEffect(() => {
    if (!needsArtwork) return;
    const controller = new AbortController();
    const key = artworkKey(selected);
    findArtwork(selected, controller.signal).then((image) => {
      if (controller.signal.aborted || !image) return;
      setArtworks((current) => ({ ...current, [key]: image }));
    });
    return () => controller.abort();
  }, [selected, needsArtwork]);

  useEffect(() => {
    const controller = new AbortController();
    loadWallArtwork(controller.signal).then((result) => {
      if (!controller.signal.aborted) setArtworks((current) => ({ ...current, ...result }));
    }).catch(() => {
      // The cover buttons still show the track name when artwork cannot be loaded.
    }).finally(() => {
      if (!controller.signal.aborted) setWallLoading(false);
    });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    try {
      writePlaylists(playlists);
      setStorageAvailable(true);
    } catch {
      setStorageAvailable(false);
    }
  }, [playlists]);

  useEffect(() => {
    function resize() { setLayout(getLayout()); }
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, []);

  useEffect(() => {
    function onKey(event) {
      if (event.altKey || event.metaKey || event.ctrlKey || !(event.target instanceof Element)) return;
      if (panel || event.target.closest('.popup')) return;
      if (event.key === 'Escape') {
        returnToWall();
        return;
      }
      if (event.target.closest('.library, input, textarea, select, [contenteditable]')) return;
      if (event.key === '?') {
        event.preventDefault();
        setPanel({ name: 'shortcuts' });
        return;
      }
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        if (event.target.closest('#spines')) return;
        event.preventDefault();
        const amount = event.key === 'ArrowLeft' ? -1 : 1;
        if (selected) player.current?.step(amount);
        else moveFocus(amount);
      } else if (event.key === ' ' && selected && !event.target.closest('button, a, input, select, textarea')) {
        event.preventDefault();
        if (!event.repeat) player.current?.toggle();
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selected, panel, focus, visibleCovers, routeReady]);

  function onWheel(event) {
    if (selected || panel || event.target.closest('#spines, .library, .player')) return;
    const now = performance.now();
    const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
    if (now - lastWheel.current < 420 || Math.abs(delta) < 2) return;
    lastWheel.current = now;
    moveFocus(Math.sign(delta));
  }

  function startDrag(event) {
    if (!event.isPrimary || event.button !== 0) return;
    drag.current = { x: event.clientX, pointerId: event.pointerId, moved: false };
  }

  function moveDrag(event) {
    const gesture = drag.current;
    if (gesture?.pointerId !== event.pointerId) return;
    const distance = (event.clientX - gesture.x) / layout.scale;
    if (gesture.moved || Math.abs(distance) > 7) {
      gesture.moved = true;
      event.currentTarget.setPointerCapture(event.pointerId);
      setDragOffset(distance);
    }
  }

  function endDrag(event) {
    const gesture = drag.current;
    if (gesture?.pointerId !== event.pointerId) return;
    if (event.type === 'pointerup' && gesture.moved) {
      const distance = (event.clientX - gesture.x) / layout.scale;
      moveFocus(-Math.sign(distance) * Math.max(1, Math.round(Math.abs(distance) / COVER_STEP)));
    }
    drag.current = null;
    setDragOffset(null);
  }

  const focused = visibleCovers[focus];
  const narrow = layout.wallWidth < 700;
  const recordWidth = 376 * layout.recordScale;
  const recordLeft = layout.left + (layout.wallWidth - recordWidth) / 2;
  const labelLeft = layout.left + 28;
  const titleStyle = narrow
    ? { left: labelLeft, top: layout.top + 166 + 260 * layout.recordScale, bottom: 'auto', width: layout.wallWidth - 56 }
    : { left: labelLeft, width: recordLeft - labelLeft - 20 };

  return (
    <ArtworkContext.Provider value={artworks}>
    <main id="view" onWheel={onWheel}>
      <div id="stage" className={narrow ? 'narrow' : ''} style={{ transform: layout.transform }}>
        <img id="photo" src={roomImage} alt="" />
        <div className="ambient-glow" aria-hidden="true"
          style={{ '--record-glow': selected?.color ?? 'transparent', opacity: selected ? (playing ? 0.26 : 0.16) : 0 }} />
        <div id="shadow" />
        <Shelf layout={layout} selected={selected} records={visibleShelf}
          startAtBeginning={Boolean(wallResults?.some(isYouTubeTrack))} onSelect={(record) => selectRecord(record)} />
        <div id="wall" style={{ left: layout.left, top: layout.top, width: layout.wallWidth }}>
          <Header />
          <div id="tog" aria-label="View" role="group">
            <button type="button" className={!selected ? 'on' : ''} aria-pressed={!selected} onClick={returnToWall}>Wall</button>
            <button type="button" className={selected ? 'on' : ''} aria-pressed={Boolean(selected)} disabled={!focused && !selected}
              onClick={() => !selected && selectRecord(focused)}>Shelf</button>
          </div>
          {!selected && (
            <>
              <div className="wall-tools">
                {wallResults
                  ? <button className="library-button" type="button" onClick={showCollection}>Back to collection</button>
                  : <button className="library-button" type="button" aria-haspopup="dialog"
                      onClick={() => setPanel({ name: 'filters' })}>Filter wall</button>}
                {wallView?.source && (
                  <a className="library-button youtube-wall-source" href={wallView.source.url}
                    target="_blank" rel="noopener noreferrer">YouTube · {wallView.source.title}</a>
                )}
                {!wallResults && filters.facets.map((facet) => (
                  <button className="library-button filter-chip" type="button" key={facet}
                    aria-label={`Remove ${facet.split(':')[1]} filter`} aria-pressed="true"
                    onClick={() => updatePreference({ filters: { ...filters, facets: filters.facets.filter((item) => item !== facet) } })}>
                    {facet.split(':')[1]} ×
                  </button>
                ))}
              </div>
              <div
                id="strip" className={dragOffset !== null ? 'drag' : ''} role="group" aria-label="Album covers" aria-busy={wallLoading && !wallResults}
                onPointerDown={startDrag} onPointerMove={moveDrag} onPointerUp={endDrag}
                onPointerCancel={endDrag} onPointerLeave={(event) => !drag.current?.moved && endDrag(event)}
              >
                {visibleCovers.map((record, index) => {
                  const distance = index - focus;
                  const left = layout.wallWidth / 2 + distance * COVER_STEP + Math.sign(distance) * 18 - 60;
                  return (
                    <button
                      key={record.id} type="button" className={`cov ${index === focus ? 'f' : ''}`}
                      style={{ left: left + (dragOffset ?? 0), backgroundColor: record.color }}
                      aria-label={`Play ${record.title} by ${record.artist}`} tabIndex={index === focus ? 0 : -1}
                      onClick={() => selectRecord(record)}
                    >
                      <Artwork record={record} loading={Math.abs(distance) > 4 ? 'lazy' : undefined} fallback={
                        <span className="wall-artwork-placeholder" style={{ color: recordInk(record.color) }}>
                          <strong>{record.title}</strong><span>{record.artist}</span>
                        </span>
                      } />
                    </button>
                  );
                })}
              </div>
              <div id="cap" aria-live="polite">
                {focused ? <><div className="ar">{focused.artist}{isYouTubeTrack(focused) && focused.artist !== 'YouTube' ? ' · YouTube' : ''}</div>
                  <div>{focused.album || focused.title}</div><div className="yr">{focused.year}</div></>
                  : <div>{visibleShelf.length ? 'Matches are on the shelf.' : 'No records match these filters.'}</div>}
              </div>
              {focused && !isYouTubeTrack(focused) && (
                <button className="wall-favorite" type="button" aria-label="Favorite focused record"
                  aria-pressed={likedIds.has(focused.id)} onClick={() => toggleFavorite(focused)}>
                  {likedIds.has(focused.id) ? '♥' : '♡'}
                </button>
              )}
              <button className="browse browse-prev" type="button" aria-label="Previous cover" onClick={() => moveFocus(-1)} disabled={focus === 0}>‹</button>
              <button className="browse browse-next" type="button" aria-label="Next cover" onClick={() => moveFocus(1)} disabled={focus >= visibleCovers.length - 1}>›</button>
              <div id="hint" style={{ top: 530 - layout.top }}>
                {filtering ? <button type="button" className="clear-wall-filter" onClick={() => updatePreference({ filters: emptyFilters })}>Clear wall filters</button>
                  : 'Choose a cover to play'}
              </div>
            </>
          )}
        </div>
        {selected && (
          <>
            <div className="record-display" key={selected.id} style={{ left: recordLeft, top: layout.top + 148, scale: layout.recordScale }}>
              <button
                type="button" id="disc" className={`show ${playing ? 'play' : ''}`}
                aria-label={playing ? 'Pause recording' : 'Open playback controls'}
                onClick={() => player.current?.toggle()}
              >
                <span className="lab" style={{ background: selected.color }} />
              </button>
              <div id="arm" className={`show ${playing ? 'play' : ''}`} aria-hidden="true">
                <span className="base" /><span className="rod" /><span className="head" />
              </div>
              <button type="button" id="sleeve" className="open" aria-label="Return record to the shelf" onClick={returnToWall}>
                <span className="face"><RecordFace record={selected} /></span>
              </button>
            </div>
            <div id="ttl" className="show" style={titleStyle}>
              <div className="ta">{selected.artist}</div>
              <div className="tt" title={selected.album || selected.title}>{selected.album || selected.title}</div>
              <div className="tm">{selected.year}</div>
            </div>
          </>
        )}
      </div>
      {selected && (
        <Player key={`${selected.id}-${selection.revision}`} ref={player} record={selected}
          play={selection.play} showVideo={selection.showVideo}
          playing={playing} onPlaying={setPlaying} onPlayback={recordPlayback} onStep={stepRecord}
          canPrevious={Boolean(previousTrack)} canNext={Boolean(followingTrack)}
          volume={preferences.volume} muted={preferences.muted}
          repeat={repeat === 'all' && queue.length === 1 && queue[0].id === selected.id ? 'one' : repeat}
          onPreference={updatePreference}
          favorite={likedIds.has(selected.id)} onFavorite={() => toggleFavorite(selected)}
          onPanel={setPanel} onClose={returnToWall}
          onShowVideo={(value) => setSelection((current) => current ? { ...current, showVideo: value } : current)} />
      )}
      <Library panel={panel} onPanel={setPanel} playlists={playlists} storageAvailable={storageAvailable}
        youtubeActive={youtubeActive} youtubeListening={youtubeListening}
        punjabiArtist={preferences.punjabiArtist} onPunjabiArtist={(punjabiArtist) => updatePreference({ punjabiArtist })}
        searchHistory={preferences.searchHistory} onRememberSearch={rememberSearch}
        onClearSearchHistory={() => updatePreference({ searchHistory: [] })}
        onCreate={createPlaylist} onAdd={addToPlaylist} onRemove={removeFromPlaylist}
        onPlay={playFromLibrary} onShowOnWall={showResultsOnWall} onSave={openSave}
        selected={selected} favorites={favorites} recent={recent} filters={filters} onFilters={(value) => updatePreference({ filters: value })}
        onFavorite={toggleFavorite} queue={queue} shuffle={shuffle} repeat={repeat} onShuffle={changeShuffle}
        onRepeat={(value) => updatePreference({ repeat: value })} onQueue={addToQueue} onRemoveQueued={removeFromQueue} onReorder={reorderQueue} />
      {notice && <p className="app-notice" role="status">{notice}</p>}
    </main>
    </ArtworkContext.Provider>
  );
}
