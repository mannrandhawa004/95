import React, { useEffect, useEffectEvent, useImperativeHandle, useRef, useState } from 'react';
import Artwork from './Artwork.jsx';
import { findMusicVideo } from './catalog.js';
import { isYouTubeTrack } from './records.js';

let youtubeApi;

function loadYouTube() {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (youtubeApi) return youtubeApi;

  youtubeApi = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    const timeout = window.setTimeout(fail, 12000);

    function fail() {
      window.clearTimeout(timeout);
      delete window.onYouTubeIframeAPIReady;
      script.remove();
      reject(new Error('The YouTube player could not load.'));
    }

    window.onYouTubeIframeAPIReady = () => {
      window.clearTimeout(timeout);
      delete window.onYouTubeIframeAPIReady;
      resolve(window.YT);
    };
    script.src = 'https://www.youtube.com/iframe_api';
    script.onerror = fail;
    document.head.append(script);
  }).catch((error) => {
    youtubeApi = undefined;
    throw error;
  });

  return youtubeApi;
}

function Icon({ name }) {
  const paths = {
    previous: 'M3 3h2v10H3zM14 3v10L6 8z',
    next: 'M11 3h2v10h-2zM2 3v10l8-5z',
    play: 'M4 2.5v11l9.5-5.5z',
    pause: 'M3.5 2.5h3v11h-3zM9.5 2.5h3v11h-3z',
    close: 'M3 4.4 4.4 3 8 6.6 11.6 3 13 4.4 9.4 8l3.6 3.6-1.4 1.4L8 9.4 4.4 13 3 11.6 6.6 8z',
    heart: 'M8 13.6 2.5 8.1a3.5 3.5 0 0 1 5-5l.5.5.5-.5a3.5 3.5 0 0 1 5 5z',
    more: 'M4 8a1 1 0 1 1-2 0 1 1 0 0 1 2 0m5 0a1 1 0 1 1-2 0 1 1 0 0 1 2 0m5 0a1 1 0 1 1-2 0 1 1 0 0 1 2 0',
    collapse: 'M3 5.5 8 10l5-4.5L14 7l-6 5.5L2 7z',
    expand: 'M3 10.5 8 6l5 4.5 1-1.5-6-5.5L2 9z',
  };
  return <svg viewBox="0 0 16 16" aria-hidden="true"><path d={paths[name]} /></svg>;
}

function formatTime(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(total / 60);
  return `${minutes}:${String(total % 60).padStart(2, '0')}`;
}

export default function Player({
  ref, record, play, showVideo, playing, onPlaying, onPlayback, onStep,
  canPrevious, canNext, volume, muted, repeat, onPreference, favorite, onFavorite, onPanel, onSave, onClose, onShowVideo,
}) {
  const imported = isYouTubeTrack(record);
  const [videoMode, setVideoMode] = useState(Boolean(play || showVideo));
  const [videoVisible, setVideoVisible] = useState(Boolean(showVideo || (play && imported)));
  const [autoplay, setAutoplay] = useState(Boolean(play));
  const [collapsed, setCollapsed] = useState(false);
  const [videoError, setVideoError] = useState(false);
  const [catalogVideo, setCatalogVideo] = useState(null);
  const [ready, setReady] = useState(false);
  const [notice, setNotice] = useState('');
  const [timeline, setTimeline] = useState({ elapsed: 0, duration: 0 });
  const host = useRef(null);
  const player = useRef(null);
  const catalogYouTubeId = catalogVideo?.url?.match(/youtube\.com\/embed\/([\w-]{11})/)?.[1];
  const youtubeId = record.youtube || catalogYouTubeId;
  const showYouTube = Boolean(videoMode && youtubeId && !videoError);
  const showCatalogVideo = videoMode && !youtubeId && catalogVideo?.url;
  const videoPending = videoMode && !youtubeId && !catalogVideo;
  const hasVideo = showYouTube || showCatalogVideo;
  const showBanner = !videoVisible || !hasVideo;
  const watchUrl = youtubeId
    ? `https://www.youtube.com/watch?v=${youtubeId}`
    : `https://www.youtube.com/results?search_query=${encodeURIComponent(`${record.title} ${record.artist} official music video`)}`;
  const advance = useEffectEvent((target) => {
    if (repeat === 'one') {
      target.seekTo(0, true);
      target.playVideo();
    } else {
      onStep(1, true, videoVisible);
    }
  });
  const reportPlayback = useEffectEvent(() => onPlayback(record));

  function readTimeline() {
    const target = player.current;
    if (!target) return;
    const elapsed = target.getCurrentTime?.() || 0;
    const duration = target.getDuration?.() || 0;
    setTimeline((current) => current.elapsed === elapsed && current.duration === duration ? current : { elapsed, duration });
  }

  function seek(event) {
    const elapsed = Number(event.target.value);
    player.current?.seekTo(elapsed, true);
    setTimeline((current) => ({ ...current, elapsed }));
  }

  function toggle() {
    if (showYouTube) {
      if (!ready) return;
      if (playing) player.current?.pauseVideo();
      else player.current?.playVideo();
      return;
    }
    changeVideoMode(true, false);
  }

  function changeVideoMode(next, visible = next) {
    setVideoMode(next);
    setAutoplay(next);
    if (imported) setVideoVisible(next);
    else if (next) setVideoVisible(visible);
    if (next && catalogVideo?.failed) setCatalogVideo(null);
    setVideoError(false);
    setReady(false);
    setNotice('');
    onPlaying(false);
  }

  function switchMode() {
    if (videoVisible && hasVideo) {
      if (imported) changeVideoMode(false);
      else setVideoVisible(false);
      onShowVideo?.(false);
      return;
    }
    if (hasVideo) {
      setVideoVisible(true);
      onShowVideo?.(true);
      return;
    }
    changeVideoMode(true, true);
  }

  function toggleCollapse() {
    if (!collapsed && videoMode) changeVideoMode(false);
    setCollapsed(!collapsed);
  }

  useImperativeHandle(ref, () => ({ toggle, step: (amount) => onStep(amount, videoMode, videoVisible) }));

  useEffect(() => {
    if (!showYouTube || !ready) return;
    const target = player.current;
    target.setVolume?.(volume);
    if (muted) target.mute?.();
    else target.unMute?.();
  }, [showYouTube, ready, volume, muted]);

  useEffect(() => {
    if (!showYouTube || !ready) return;
    readTimeline();
    if (!playing) return;
    const timer = window.setInterval(readTimeline, 350);
    return () => window.clearInterval(timer);
  }, [showYouTube, ready, playing]);

  useEffect(() => {
    if (!videoPending) return;
    const controller = new AbortController();
    findMusicVideo(record, controller.signal).then((url) => {
      if (!controller.signal.aborted) setCatalogVideo({ url });
    }).catch(() => {
      if (!controller.signal.aborted) setCatalogVideo({ failed: true });
    });
    return () => controller.abort();
  }, [videoPending, record]);

  useEffect(() => {
    if (!showYouTube) return;

    let active = true;
    let reported = false;
    let apiPlayer;
    const container = host.current;
    const frame = document.createElement('iframe');
    const params = new URLSearchParams({
      autoplay: autoplay ? '1' : '0',
      enablejsapi: '1',
      origin: window.location.origin,
      playsinline: '1',
    });
    frame.title = `${record.title} on YouTube`;
    frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    frame.allowFullscreen = true;
    frame.referrerPolicy = 'strict-origin-when-cross-origin';
    frame.src = `https://www.youtube.com/embed/${youtubeId}?${params}`;
    container.append(frame);

    const timeout = window.setTimeout(videoUnavailable, 14000);

    function videoUnavailable() {
      if (!active) return;
      window.clearTimeout(timeout);
      setReady(false);
      onPlaying(false);
      setVideoError(true);
    }

    loadYouTube().then((api) => {
      if (!active) return;
      apiPlayer = new api.Player(frame, {
        events: {
          onReady({ target }) {
            if (!active) return;
            window.clearTimeout(timeout);
            player.current = target;
            setReady(true);
            updatePlayback(target.getPlayerState());
            if (autoplay) target.playVideo?.();
          },
          onStateChange({ data, target }) {
            if (!active) return;
            updatePlayback(data);
            if (data === api.PlayerState.ENDED) advance(target ?? player.current);
          },
          onAutoplayBlocked() {
            if (!active) return;
            setNotice('Press play to start.');
          },
          onError: videoUnavailable,
        },
      });

      function updatePlayback(state) {
        const playingNow = state === api.PlayerState.PLAYING;
        onPlaying(playingNow);
        if (playingNow) {
          setNotice('');
          if (!reported) {
            reported = true;
            reportPlayback();
          }
        }
        readTimeline();
      }
    }).catch(videoUnavailable);

    return () => {
      active = false;
      window.clearTimeout(timeout);
      player.current = null;
      apiPlayer?.destroy();
      container.replaceChildren();
    };
  }, [showYouTube, youtubeId, record, onPlaying, autoplay]);

  return (
    <section className={`player ${collapsed ? 'player-collapsed' : ''}`} aria-label="Record player">
      {showYouTube && <div className={`video ${videoVisible ? '' : 'video-hidden'}`} ref={host} />}
      {showCatalogVideo && (
        <div className={`video ${videoVisible ? '' : 'video-hidden'}`}>
          <iframe title={`${record.title} music video`} src={catalogVideo.url}
            allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowFullScreen />
        </div>
      )}
      <div className={`player-details ${showBanner ? 'player-banner' : ''}`} style={{ '--record-color': record.color }}>
        {showBanner && <Artwork className="player-art" record={record} size={160} />}
        <div className="player-track" aria-live="polite" aria-atomic="true">
          <strong>{record.title}</strong>
          <span>{imported && record.artist !== 'YouTube' ? `${record.artist} · YouTube` : record.artist}</span>
        </div>
        {!imported && <button className="player-icon player-heart" type="button" aria-label="Favorite track" aria-pressed={favorite} onClick={onFavorite}>
          <Icon name="heart" />
        </button>}
        <button className="player-icon player-collapse" type="button" aria-label={collapsed ? 'Expand player' : 'Collapse player'}
          aria-expanded={!collapsed} onClick={toggleCollapse}><Icon name={collapsed ? 'expand' : 'collapse'} /></button>
        <button type="button" className="player-close" aria-label="Close player" onClick={onClose}><Icon name="close" /></button>
      </div>
      {showYouTube && videoVisible && (
        <div className="player-media">
          <div className="player-progress">
            <span>{formatTime(timeline.elapsed)}</span>
            <input type="range" min="0" max={timeline.duration || 1} step=".1" value={Math.min(timeline.elapsed, timeline.duration)}
              disabled={!timeline.duration || !ready} aria-label="Seek" aria-valuetext={`${formatTime(timeline.elapsed)} of ${formatTime(timeline.duration)}`}
              onChange={seek} />
            <span>{formatTime(timeline.duration)}</span>
          </div>

        </div>
      )}
      <div className="player-controls">
        <div className="player-navigation">
          <button className="player-icon" type="button" aria-label="Previous track" disabled={!canPrevious}
            onClick={() => onStep(-1, videoMode, videoVisible)}><Icon name="previous" /></button>
          {showYouTube && (
            <button className="player-icon" type="button" aria-label={playing ? 'Pause video' : 'Play video'}
              disabled={!ready} onClick={toggle}><Icon name={playing ? 'pause' : 'play'} /></button>
          )}
          <button className="player-icon" type="button" aria-label="Next track" disabled={!canNext}
            onClick={() => onStep(1, videoMode, videoVisible)}><Icon name="next" /></button>
        </div>
        <div className="player-actions">
          {showBanner && !videoMode && !playing && (
            <button className="library-primary listen-button" type="button" onClick={() => changeVideoMode(true, false)}>
              <Icon name="play" /> Play
            </button>
          )}
          <button className="library-button player-secondary" type="button" onClick={switchMode}>
            {videoVisible && hasVideo ? 'Hide video' : 'Show video'}
          </button>
          <button className="library-button player-secondary" type="button" onClick={() => onPanel({ name: 'queue' })}>Queue</button>
          {!imported && !showBanner && <button className="library-button player-secondary" type="button" onClick={() => onSave(record)}>Add to playlist</button>}
          <button className="player-icon player-secondary" type="button" aria-label="Track options" aria-haspopup="dialog"
            onClick={() => onPanel({ name: 'track-options' })}><Icon name="more" /></button>
        </div>
      </div>
      {videoPending && <p className="player-notice" role="status">Looking for a music video…</p>}
      {videoMode && (videoError || (catalogVideo && !catalogVideo.url)) && (
        <p className="player-notice" role="status">
          {videoError || catalogVideo.failed ? 'Video playback is unavailable here.' : 'No matching music video was found.'}
        </p>
      )}
      {showYouTube && notice && <p className="player-notice" role="status">{notice}</p>}
      {videoMode && (
        <div className="player-links">
          <a href={watchUrl} target="_blank" rel="noopener noreferrer">{record.youtube ? 'Open on YouTube' : 'Find on YouTube'}</a>
        </div>
      )}
      {!record.youtube && showBanner && !videoPending && !catalogVideo?.url && (
        <p className="player-notice"><a href={watchUrl} target="_blank" rel="noopener noreferrer">Search on YouTube</a></p>
      )}
    </section>
  );
}

