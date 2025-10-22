# Video Streaming Platform

A full-stack video transcoding and streaming platform built with React, Node.js, FFmpeg, and HLS (HTTP Live Streaming).

## Features

- **Video Upload**: Drag-and-drop interface with support for multiple video formats
- **Multi-Resolution Transcoding**: Automatic transcoding to 360p, 480p, 720p, and 1080p
- **HLS Streaming**: Adaptive bitrate streaming using HLS protocol
- **Real-Time Progress**: WebSocket-based live updates during transcoding
- **Interactive Player**: Custom video player with quality selection and statistics
- **Playback Analytics**: Display buffer length, bitrate, resolution, and dropped frames

## Tech Stack

### Backend
- **Node.js** with Express
- **FFmpeg** for video transcoding
- **fluent-ffmpeg** for FFmpeg control
- **Socket.IO** for real-time updates
- **Multer** for file uploads

### Frontend
- **React** for UI
- **hls.js** for HLS playback
- **Socket.IO Client** for real-time updates
- **Axios** for HTTP requests

## Prerequisites

Before running this application, make sure you have the following installed:

1. **Node.js** (v14 or higher)
   - Download from: https://nodejs.org/

2. **FFmpeg**
   - **Windows**:
     - Download from https://ffmpeg.org/download.html
     - Extract and add to PATH environment variable
     - Or use Chocolatey: `choco install ffmpeg`

   - **macOS**:
     ```bash
     brew install ffmpeg
     ```

   - **Linux**:
     ```bash
     sudo apt-get install ffmpeg
     ```

3. **Verify FFmpeg installation**:
   ```bash
   ffmpeg -version
   ```

## Installation

### 1. Clone or Navigate to the Project
```bash
cd video-streaming-platform
```

### 2. Install Backend Dependencies
```bash
cd backend
npm install
```

### 3. Install Frontend Dependencies
```bash
cd ../frontend
npm install
```

## Running the Application

### Option 1: Run Both Servers Separately

**Terminal 1 - Backend Server:**
```bash
cd backend
npm start
```
The backend will run on http://localhost:5000

**Terminal 2 - Frontend Server:**
```bash
cd frontend
npm start
```
The frontend will run on http://localhost:3000

### Option 2: Run with Nodemon (Development)

**Backend with auto-reload:**
```bash
cd backend
npm run dev
```

## Usage Guide

### 1. Upload a Video
- Navigate to the "Upload Video" tab
- Drag and drop a video file or click "Browse Files"
- Supported formats: MP4, AVI, MKV, MOV, WMV, FLV, WEBM
- Maximum file size: 500MB
- Click "Upload & Transcode"

### 2. Monitor Progress
- Switch to the "Jobs" tab to see all transcoding jobs
- Real-time progress updates via WebSocket
- See current variant being processed (360p, 480p, 720p, 1080p)

### 3. Watch the Video
- Once transcoding is complete, click "Play Video"
- The player will open with your video
- Toggle between quality levels
- View real-time playback statistics

### 4. Playback Features
- **Auto Quality**: Automatically selects the best quality based on bandwidth
- **Manual Quality Selection**: Choose specific resolution
- **Statistics Dashboard**: View current resolution, bitrate, buffer length, and dropped frames

## Project Structure

```
video-streaming-platform/
├── backend/
│   ├── server.js                 # Express server with API endpoints
│   ├── services/
│   │   └── transcoding.js        # FFmpeg transcoding logic
│   ├── uploads/                  # Uploaded video files
│   ├── output/                   # Transcoded video outputs
│   ├── hls/                      # HLS segments and playlists
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── App.js                # Main application component
│   │   ├── App.css               # Global styles
│   │   ├── components/
│   │   │   ├── VideoUpload.js    # Upload interface
│   │   │   ├── VideoUpload.css
│   │   │   ├── VideoPlayer.js    # HLS video player
│   │   │   ├── VideoPlayer.css
│   │   │   ├── JobsList.js       # Jobs management
│   │   │   └── JobsList.css
│   │   └── index.js
│   └── package.json
└── README.md
```

## API Endpoints

### POST /upload
Upload a video file for transcoding
- **Request**: multipart/form-data with 'video' field
- **Response**: `{ jobId, filename, message }`

### GET /jobs
Get all transcoding jobs
- **Response**: Array of job objects

### GET /job/:jobId
Get specific job status
- **Response**: Job object with status and progress

### DELETE /job/:jobId
Delete a job and its files
- **Response**: `{ message }`

### GET /hls/:jobId/master.m3u8
Get HLS master playlist for a completed job

## WebSocket Events

### Client → Server
- None (server broadcasts to all clients)

### Server → Client
- `job-progress`: Transcoding progress update
  ```json
  {
    "jobId": "job-123",
    "progress": 45,
    "currentVariant": "720p",
    "fps": 30,
    "speed": "1.2x"
  }
  ```

- `job-complete`: Transcoding completed
  ```json
  {
    "jobId": "job-123",
    "hlsUrl": "/hls/job-123/master.m3u8"
  }
  ```

- `job-failed`: Transcoding failed
  ```json
  {
    "jobId": "job-123",
    "error": "Error message"
  }
  ```

## How It Works

### 1. Video Upload
- User uploads video through the web interface
- Multer middleware handles file upload to the `uploads/` directory
- Server creates a new job entry and returns job ID

### 2. Transcoding Process
- FFmpeg transcodes video into multiple resolutions (360p, 480p, 720p, 1080p)
- Each resolution is encoded with appropriate bitrate:
  - 360p: 800 kbps video, 96 kbps audio
  - 480p: 1400 kbps video, 128 kbps audio
  - 720p: 2800 kbps video, 128 kbps audio
  - 1080p: 5000 kbps video, 192 kbps audio
- HLS segments are created (4-second chunks)
- Progress updates are sent via WebSocket

### 3. HLS Packaging
- Each variant gets its own playlist (playlist.m3u8)
- Master playlist references all variants
- Client player uses master playlist to enable adaptive streaming

### 4. Streaming
- hls.js library handles HLS playback in the browser
- Automatically switches quality based on network conditions
- Supports manual quality selection

## Troubleshooting

### FFmpeg Not Found
If you get "FFmpeg not found" errors:
1. Verify FFmpeg is installed: `ffmpeg -version`
2. Make sure FFmpeg is in your system PATH
3. Restart your terminal/command prompt after installation

### Port Already in Use
If ports 3000 or 5000 are in use:
- **Backend**: Edit `backend/server.js` and change `PORT` constant
- **Frontend**: Set `PORT` environment variable before starting

### CORS Errors
Make sure the backend CORS configuration allows your frontend URL. Check `backend/server.js`:
```javascript
app.use(cors()); // Allows all origins in development
```

### WebSocket Connection Failed
Ensure both frontend and backend are running. Check Socket.IO configuration in:
- Frontend: `src/App.js` - `io('http://localhost:5000')`
- Backend: `server.js` - CORS settings for Socket.IO

### Large File Upload Fails
Increase the file size limit in `backend/server.js`:
```javascript
const upload = multer({
  storage,
  limits: { fileSize: 500 * 1024 * 1024 } // Increase this value
});
```

## Performance Tips

1. **Video Input**: Use H.264 encoded MP4 for fastest processing
2. **Resolution**: Transcoding 1080p videos takes significant time
3. **Concurrent Jobs**: Process one job at a time for best performance
4. **Disk Space**: Each transcoded video creates multiple files (3-5x original size)

## Future Enhancements

- [ ] DASH (Dynamic Adaptive Streaming over HTTP) support
- [ ] Cloud storage integration (AWS S3, Google Cloud Storage)
- [ ] Video thumbnails generation
- [ ] Progress persistence (resume after server restart)
- [ ] User authentication
- [ ] Video metadata editor
- [ ] Subtitle support
- [ ] CDN integration (CloudFront, Cloudflare)
- [ ] Queue management for multiple concurrent jobs
- [ ] Admin dashboard

## License

MIT License - Feel free to use this project for learning and development.

## Credits

Built with:
- [FFmpeg](https://ffmpeg.org/) - Video processing
- [React](https://reactjs.org/) - Frontend framework
- [Node.js](https://nodejs.org/) - Backend runtime
- [hls.js](https://github.com/video-dev/hls.js/) - HLS player
- [Socket.IO](https://socket.io/) - Real-time communication

## Support

For issues or questions:
1. Check the Troubleshooting section
2. Verify all prerequisites are installed
3. Check console logs in both browser and terminal
4. Ensure FFmpeg is properly installed and accessible

---

Happy Streaming! 🎥
