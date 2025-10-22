require('dotenv').config();
const express = require('express');
const multer = require('multer');
const path = require('path');
const cors = require('cors');
const { Server } = require('socket.io');
const http = require('http');
const fs = require('fs');
const TranscodingService = require('./services/transcoding');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: "http://localhost:3000",
    methods: ["GET", "POST"]
  }
});

const PORT = 5000;

// Middleware
app.use(cors());
app.use(express.json());

// Create necessary directories
const uploadsDir = path.join(__dirname, 'uploads');
const outputDir = path.join(__dirname, 'output');
const hlsDir = path.join(__dirname, 'hls');

[uploadsDir, outputDir, hlsDir].forEach(dir => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
});

// Serve static files
app.use('/hls', express.static(hlsDir));
app.use('/output', express.static(outputDir));

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (req, file, cb) => {
    const uniqueName = `${Date.now()}-${file.originalname}`;
    cb(null, uniqueName);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 500 * 1024 * 1024 }, // 500MB limit
  fileFilter: (req, file, cb) => {
    const allowedTypes = /mp4|avi|mkv|mov|wmv|flv|webm/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);

    if (mimetype && extname) {
      return cb(null, true);
    } else {
      cb(new Error('Only video files are allowed!'));
    }
  }
});

// Store active transcoding jobs
const jobs = new Map();

// Socket.IO connection handling
io.on('connection', (socket) => {
  console.log('Client connected:', socket.id);

  socket.on('disconnect', () => {
    console.log('Client disconnected:', socket.id);
  });
});

// Routes

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', message: 'Video streaming backend is running' });
});

// Upload video endpoint
app.post('/upload', upload.single('video'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No video file provided' });
    }

    const jobId = `job-${Date.now()}`;
    const videoPath = req.file.path;
    const outputPath = path.join(hlsDir, jobId);

    // Create job entry
    const job = {
      id: jobId,
      originalName: req.file.originalname,
      status: 'queued',
      progress: 0,
      videoPath,
      outputPath,
      createdAt: new Date()
    };

    jobs.set(jobId, job);

    // Start transcoding
    const transcodingService = new TranscodingService(io);

    res.json({
      message: 'Video uploaded successfully',
      jobId,
      filename: req.file.originalname
    });

    // Start transcoding asynchronously
    transcodingService.transcodeToHLS(videoPath, outputPath, jobId)
      .then(() => {
        job.status = 'completed';
        job.progress = 100;
        job.hlsUrl = `/hls/${jobId}/master.m3u8`;
        jobs.set(jobId, job);
        io.emit('job-complete', { jobId, hlsUrl: job.hlsUrl });
      })
      .catch((error) => {
        console.error('Transcoding error:', error);
        job.status = 'failed';
        job.error = error.message;
        jobs.set(jobId, job);
        io.emit('job-failed', { jobId, error: error.message });
      });

  } catch (error) {
    console.error('Upload error:', error);
    res.status(500).json({ error: 'Failed to upload video' });
  }
});

// Get job status
app.get('/job/:jobId', (req, res) => {
  const { jobId } = req.params;
  const job = jobs.get(jobId);

  if (!job) {
    return res.status(404).json({ error: 'Job not found' });
  }

  res.json(job);
});

// Get all jobs
app.get('/jobs', (req, res) => {
  const allJobs = Array.from(jobs.values());
  res.json(allJobs);
});

// Delete job
app.delete('/job/:jobId', (req, res) => {
  const { jobId } = req.params;
  const job = jobs.get(jobId);

  if (!job) {
    return res.status(404).json({ error: 'Job not found' });
  }

  // Clean up files
  try {
    if (fs.existsSync(job.videoPath)) {
      fs.unlinkSync(job.videoPath);
    }
    if (fs.existsSync(job.outputPath)) {
      fs.rmSync(job.outputPath, { recursive: true, force: true });
    }
    jobs.delete(jobId);
    res.json({ message: 'Job deleted successfully' });
  } catch (error) {
    console.error('Delete error:', error);
    res.status(500).json({ error: 'Failed to delete job' });
  }
});

server.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  console.log(`WebSocket server ready for real-time updates`);
});
