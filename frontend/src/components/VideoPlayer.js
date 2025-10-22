import React, { useEffect, useRef, useState } from 'react';
import Hls from 'hls.js';
import './VideoPlayer.css';

function VideoPlayer({ job }) {
  const videoRef = useRef(null);
  const hlsRef = useRef(null);
  const [stats, setStats] = useState({
    currentLevel: 0,
    currentBitrate: 0,
    bufferLength: 0,
    droppedFrames: 0,
    currentResolution: ''
  });
  const [isPlaying, setIsPlaying] = useState(false);

  useEffect(() => {
    if (!job || !job.hlsUrl) return;

    const video = videoRef.current;
    const hlsUrl = `http://localhost:5000${job.hlsUrl}`;

    if (Hls.isSupported()) {
      const hls = new Hls({
        debug: false,
        enableWorker: true,
        lowLatencyMode: false,
        backBufferLength: 90
      });

      hlsRef.current = hls;

      hls.loadSource(hlsUrl);
      hls.attachMedia(video);

      hls.on(Hls.Events.MANIFEST_PARSED, (event, data) => {
        console.log('Manifest loaded, found ' + data.levels.length + ' quality levels');
      });

      hls.on(Hls.Events.LEVEL_SWITCHED, (event, data) => {
        const level = hls.levels[data.level];
        setStats(prev => ({
          ...prev,
          currentLevel: data.level,
          currentBitrate: Math.round(level.bitrate / 1000),
          currentResolution: `${level.width}x${level.height}`
        }));
      });

      hls.on(Hls.Events.ERROR, (event, data) => {
        console.error('HLS error:', data);
        if (data.fatal) {
          switch (data.type) {
            case Hls.ErrorTypes.NETWORK_ERROR:
              console.log('Network error, trying to recover...');
              hls.startLoad();
              break;
            case Hls.ErrorTypes.MEDIA_ERROR:
              console.log('Media error, trying to recover...');
              hls.recoverMediaError();
              break;
            default:
              console.log('Fatal error, cannot recover');
              hls.destroy();
              break;
          }
        }
      });

      // Update stats periodically
      const statsInterval = setInterval(() => {
        if (video && !video.paused) {
          const buffered = video.buffered;
          const bufferLength = buffered.length > 0
            ? buffered.end(buffered.length - 1) - video.currentTime
            : 0;

          setStats(prev => ({
            ...prev,
            bufferLength: bufferLength.toFixed(2),
            droppedFrames: video.getVideoPlaybackQuality
              ? video.getVideoPlaybackQuality().droppedVideoFrames
              : 0
          }));
        }
      }, 1000);

      return () => {
        clearInterval(statsInterval);
        if (hls) {
          hls.destroy();
        }
      };
    } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
      // For Safari
      video.src = hlsUrl;
    }
  }, [job]);

  const handlePlayPause = () => {
    const video = videoRef.current;
    if (video.paused) {
      video.play();
      setIsPlaying(true);
    } else {
      video.pause();
      setIsPlaying(false);
    }
  };

  const handleQualityChange = (levelIndex) => {
    if (hlsRef.current) {
      hlsRef.current.currentLevel = levelIndex;
    }
  };

  const getAvailableLevels = () => {
    if (hlsRef.current && hlsRef.current.levels) {
      return hlsRef.current.levels.map((level, index) => ({
        index,
        height: level.height,
        bitrate: Math.round(level.bitrate / 1000)
      }));
    }
    return [];
  };

  return (
    <div className="video-player">
      <h2>Video Player</h2>
      <div className="player-info">
        <strong>{job.originalName}</strong>
      </div>

      <div className="player-container">
        <video
          ref={videoRef}
          controls
          className="video-element"
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
        />
      </div>

      <div className="player-stats">
        <h3>Playback Statistics</h3>
        <div className="stats-grid">
          <div className="stat-item">
            <span className="stat-label">Current Resolution:</span>
            <span className="stat-value">{stats.currentResolution || 'Loading...'}</span>
          </div>
          <div className="stat-item">
            <span className="stat-label">Current Bitrate:</span>
            <span className="stat-value">{stats.currentBitrate} kbps</span>
          </div>
          <div className="stat-item">
            <span className="stat-label">Buffer Length:</span>
            <span className="stat-value">{stats.bufferLength}s</span>
          </div>
          <div className="stat-item">
            <span className="stat-label">Dropped Frames:</span>
            <span className="stat-value">{stats.droppedFrames}</span>
          </div>
        </div>
      </div>

      <div className="quality-selector">
        <h3>Quality Levels</h3>
        <div className="quality-buttons">
          <button
            className={hlsRef.current?.currentLevel === -1 ? 'quality-button active' : 'quality-button'}
            onClick={() => handleQualityChange(-1)}
          >
            Auto
          </button>
          {getAvailableLevels().map((level) => (
            <button
              key={level.index}
              className={hlsRef.current?.currentLevel === level.index ? 'quality-button active' : 'quality-button'}
              onClick={() => handleQualityChange(level.index)}
            >
              {level.height}p ({level.bitrate} kbps)
            </button>
          ))}
        </div>
      </div>

      <div className="player-features">
        <h3>HLS Features</h3>
        <ul>
          <li>✓ Adaptive Bitrate Streaming</li>
          <li>✓ Multi-resolution support</li>
          <li>✓ Buffer management</li>
          <li>✓ Quality switching</li>
          <li>✓ Error recovery</li>
        </ul>
      </div>
    </div>
  );
}

export default VideoPlayer;
