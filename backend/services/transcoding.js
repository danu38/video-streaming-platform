const ffmpeg = require('fluent-ffmpeg');
const path = require('path');
const fs = require('fs');

// Configure FFmpeg paths from environment variables (if provided)
// If not provided, it will use system PATH
if (process.env.FFMPEG_PATH) {
  const ffmpegPath = process.env.FFMPEG_PATH;
  if (fs.existsSync(ffmpegPath)) {
    ffmpeg.setFfmpegPath(ffmpegPath);
    console.log('✓ Using custom FFmpeg path:', ffmpegPath);
  } else {
    console.warn('⚠ FFmpeg path specified but not found:', ffmpegPath);
    console.warn('  Falling back to system PATH');
  }
} else {
  console.log('✓ Using FFmpeg from system PATH');
}

if (process.env.FFPROBE_PATH) {
  const ffprobePath = process.env.FFPROBE_PATH;
  if (fs.existsSync(ffprobePath)) {
    ffmpeg.setFfprobePath(ffprobePath);
    console.log('✓ Using custom FFprobe path:', ffprobePath);
  } else {
    console.warn('⚠ FFprobe path specified but not found:', ffprobePath);
    console.warn('  Falling back to system PATH');
  }
} else {
  console.log('✓ Using FFprobe from system PATH');
}

class TranscodingService {
  constructor(io) {
    this.io = io;

    // Resolution profiles for adaptive bitrate streaming
    this.profiles = [
      {
        name: '360p',
        width: 640,
        height: 360,
        videoBitrate: '800k',
        audioBitrate: '96k'
      },
      {
        name: '480p',
        width: 854,
        height: 480,
        videoBitrate: '1400k',
        audioBitrate: '128k'
      },
      {
        name: '720p',
        width: 1280,
        height: 720,
        videoBitrate: '2800k',
        audioBitrate: '128k'
      },
      {
        name: '1080p',
        width: 1920,
        height: 1080,
        videoBitrate: '5000k',
        audioBitrate: '192k'
      }
    ];
  }

  /**
   * Get video metadata
   */
  async getVideoMetadata(inputPath) {
    return new Promise((resolve, reject) => {
      ffmpeg.ffprobe(inputPath, (err, metadata) => {
        if (err) {
          reject(err);
        } else {
          resolve(metadata);
        }
      });
    });
  }

  /**
   * Transcode video to HLS with multiple resolutions
   */
  async transcodeToHLS(inputPath, outputDir, jobId) {
    try {
      // Create output directory
      if (!fs.existsSync(outputDir)) {
        fs.mkdirSync(outputDir, { recursive: true });
      }

      // Get video metadata
      const metadata = await this.getVideoMetadata(inputPath);
      const videoStream = metadata.streams.find(s => s.codec_type === 'video');
      const inputHeight = videoStream.height;

      // Filter profiles based on input resolution
      const applicableProfiles = this.profiles.filter(p => p.height <= inputHeight);

      if (applicableProfiles.length === 0) {
        // If input is smaller than our smallest profile, use a single profile
        applicableProfiles.push({
          name: `${inputHeight}p`,
          width: videoStream.width,
          height: inputHeight,
          videoBitrate: '800k',
          audioBitrate: '96k'
        });
      }

      console.log(`Transcoding ${applicableProfiles.length} variants for job ${jobId}`);

      // Transcode each profile
      const variants = [];
      for (let i = 0; i < applicableProfiles.length; i++) {
        const profile = applicableProfiles[i];
        const variantPath = path.join(outputDir, profile.name);

        if (!fs.existsSync(variantPath)) {
          fs.mkdirSync(variantPath, { recursive: true });
        }

        const playlistPath = path.join(variantPath, 'playlist.m3u8');

        await this.transcodeVariant(inputPath, playlistPath, profile, jobId, i, applicableProfiles.length);

        variants.push({
          resolution: profile.name,
          path: `${profile.name}/playlist.m3u8`,
          bandwidth: this.calculateBandwidth(profile.videoBitrate, profile.audioBitrate),
          width: profile.width,
          height: profile.height
        });
      }

      // Create master playlist
      this.createMasterPlaylist(outputDir, variants);

      console.log(`Transcoding complete for job ${jobId}`);
      return variants;

    } catch (error) {
      console.error('Transcoding error:', error);
      throw error;
    }
  }

  /**
   * Transcode a single variant
   */
  transcodeVariant(inputPath, outputPath, profile, jobId, index, total) {
    return new Promise((resolve, reject) => {
      const command = ffmpeg(inputPath)
        .outputOptions([
          '-c:v libx264',                      // H.264 video codec
          '-c:a aac',                          // AAC audio codec
          `-b:v ${profile.videoBitrate}`,      // Video bitrate
          `-b:a ${profile.audioBitrate}`,      // Audio bitrate
          `-vf scale=${profile.width}:${profile.height}`, // Scale
          '-preset medium',                     // Encoding speed/quality
          '-g 48',                             // GOP size
          '-sc_threshold 0',                   // Scene change threshold
          '-keyint_min 48',                    // Minimum GOP size
          '-hls_time 4',                       // Segment duration
          '-hls_playlist_type vod',            // VOD playlist
          '-hls_segment_filename', path.join(path.dirname(outputPath), 'segment%03d.ts')
        ])
        .output(outputPath)
        .on('start', (commandLine) => {
          console.log(`Started ${profile.name} transcoding: ${commandLine}`);
        })
        .on('progress', (progress) => {
          const percent = progress.percent || 0;
          const overallProgress = ((index + (percent / 100)) / total) * 100;

          this.io.emit('job-progress', {
            jobId,
            progress: Math.round(overallProgress),
            currentVariant: profile.name,
            fps: progress.currentFps,
            speed: progress.currentKbps,
            timemark: progress.timemark
          });
        })
        .on('end', () => {
          console.log(`Finished ${profile.name} transcoding`);
          resolve();
        })
        .on('error', (err, stdout, stderr) => {
          console.error(`Error transcoding ${profile.name}:`, err.message);
          console.error('FFmpeg stderr:', stderr);
          reject(err);
        });

      command.run();
    });
  }

  /**
   * Create master playlist for HLS
   */
  createMasterPlaylist(outputDir, variants) {
    let masterPlaylist = '#EXTM3U\n#EXT-X-VERSION:3\n\n';

    variants.forEach(variant => {
      masterPlaylist += `#EXT-X-STREAM-INF:BANDWIDTH=${variant.bandwidth},RESOLUTION=${variant.width}x${variant.height}\n`;
      masterPlaylist += `${variant.path}\n\n`;
    });

    const masterPath = path.join(outputDir, 'master.m3u8');
    fs.writeFileSync(masterPath, masterPlaylist);
    console.log('Master playlist created:', masterPath);
  }

  /**
   * Calculate bandwidth from bitrates
   */
  calculateBandwidth(videoBitrate, audioBitrate) {
    const videoKbps = parseInt(videoBitrate.replace('k', '')) || 0;
    const audioKbps = parseInt(audioBitrate.replace('k', '')) || 0;
    return (videoKbps + audioKbps) * 1000;
  }
}

module.exports = TranscodingService;
