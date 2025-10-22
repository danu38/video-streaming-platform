import React, { useState } from 'react';
import axios from 'axios';
import './VideoUpload.css';

function VideoUpload({ onUploadSuccess }) {
  const [selectedFile, setSelectedFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [dragActive, setDragActive] = useState(false);
  const [error, setError] = useState('');

  const handleFileSelect = (event) => {
    const file = event.target.files[0];
    validateAndSetFile(file);
  };

  const validateAndSetFile = (file) => {
    setError('');

    if (!file) return;

    const validTypes = ['video/mp4', 'video/avi', 'video/x-matroska', 'video/quicktime', 'video/x-msvideo', 'video/x-flv', 'video/webm'];
    const maxSize = 500 * 1024 * 1024; // 500MB

    if (!validTypes.includes(file.type) && !file.name.match(/\.(mp4|avi|mkv|mov|wmv|flv|webm)$/i)) {
      setError('Please select a valid video file (MP4, AVI, MKV, MOV, WMV, FLV, or WEBM)');
      return;
    }

    if (file.size > maxSize) {
      setError('File size must be less than 500MB');
      return;
    }

    setSelectedFile(file);
  };

  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      validateAndSetFile(e.dataTransfer.files[0]);
    }
  };

  const handleUpload = async () => {
    if (!selectedFile) {
      setError('Please select a file first');
      return;
    }

    setUploading(true);
    setUploadProgress(0);
    setError('');

    const formData = new FormData();
    formData.append('video', selectedFile);

    try {
      const response = await axios.post('http://localhost:5000/upload', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
        onUploadProgress: (progressEvent) => {
          const progress = Math.round((progressEvent.loaded * 100) / progressEvent.total);
          setUploadProgress(progress);
        },
      });

      onUploadSuccess(response.data);
      setSelectedFile(null);
      setUploadProgress(0);
    } catch (error) {
      console.error('Upload error:', error);
      setError(error.response?.data?.error || 'Failed to upload video');
    } finally {
      setUploading(false);
    }
  };

  const formatFileSize = (bytes) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
  };

  return (
    <div className="video-upload">
      <h2>Upload Video</h2>

      <div
        className={`upload-area ${dragActive ? 'drag-active' : ''}`}
        onDragEnter={handleDrag}
        onDragLeave={handleDrag}
        onDragOver={handleDrag}
        onDrop={handleDrop}
      >
        <div className="upload-icon">📁</div>
        <p>Drag and drop your video here</p>
        <p className="upload-hint">or</p>
        <label className="file-input-label">
          <input
            type="file"
            accept="video/*"
            onChange={handleFileSelect}
            disabled={uploading}
          />
          <span className="button">Browse Files</span>
        </label>
        <p className="upload-info">Supported formats: MP4, AVI, MKV, MOV, WMV, FLV, WEBM (Max 500MB)</p>
      </div>

      {error && (
        <div className="error-message">
          {error}
        </div>
      )}

      {selectedFile && (
        <div className="file-info">
          <h3>Selected File</h3>
          <div className="file-details">
            <div className="file-name">{selectedFile.name}</div>
            <div className="file-size">{formatFileSize(selectedFile.size)}</div>
          </div>
        </div>
      )}

      {uploading && (
        <div className="upload-progress">
          <div className="progress-label">Uploading: {uploadProgress}%</div>
          <div className="progress-bar">
            <div
              className="progress-fill"
              style={{ width: `${uploadProgress}%` }}
            ></div>
          </div>
        </div>
      )}

      <button
        className="upload-button"
        onClick={handleUpload}
        disabled={!selectedFile || uploading}
      >
        {uploading ? 'Uploading...' : 'Upload & Transcode'}
      </button>

      <div className="info-box">
        <h3>What happens next?</h3>
        <ul>
          <li>Video will be uploaded to the server</li>
          <li>FFmpeg will transcode it into multiple resolutions (360p, 480p, 720p, 1080p)</li>
          <li>HLS segments will be generated for adaptive streaming</li>
          <li>You can watch real-time progress in the Jobs tab</li>
        </ul>
      </div>
    </div>
  );
}

export default VideoUpload;
