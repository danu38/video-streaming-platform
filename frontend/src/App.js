import React, { useState, useEffect } from 'react';
import io from 'socket.io-client';
import VideoUpload from './components/VideoUpload';
import VideoPlayer from './components/VideoPlayer';
import JobsList from './components/JobsList';
import './App.css';

const socket = io('http://localhost:5000');

function App() {
  const [jobs, setJobs] = useState([]);
  const [selectedJob, setSelectedJob] = useState(null);
  const [activeTab, setActiveTab] = useState('upload');

  useEffect(() => {
    fetchJobs();

    socket.on('job-progress', (data) => {
      setJobs(prevJobs =>
        prevJobs.map(job =>
          job.id === data.jobId
            ? { ...job, progress: data.progress, status: 'processing', currentVariant: data.currentVariant }
            : job
        )
      );
    });

    socket.on('job-complete', (data) => {
      setJobs(prevJobs =>
        prevJobs.map(job =>
          job.id === data.jobId
            ? { ...job, status: 'completed', progress: 100, hlsUrl: data.hlsUrl }
            : job
        )
      );
    });

    socket.on('job-failed', (data) => {
      setJobs(prevJobs =>
        prevJobs.map(job =>
          job.id === data.jobId
            ? { ...job, status: 'failed', error: data.error }
            : job
        )
      );
    });

    return () => {
      socket.off('job-progress');
      socket.off('job-complete');
      socket.off('job-failed');
    };
  }, []);

  const fetchJobs = async () => {
    try {
      const response = await fetch('http://localhost:5000/jobs');
      const data = await response.json();
      setJobs(data);
    } catch (error) {
      console.error('Error fetching jobs:', error);
    }
  };

  const handleUploadSuccess = (jobData) => {
    setJobs(prevJobs => [
      {
        id: jobData.jobId,
        originalName: jobData.filename,
        status: 'queued',
        progress: 0,
        createdAt: new Date()
      },
      ...prevJobs
    ]);
    setActiveTab('jobs');
  };

  const handleJobSelect = (job) => {
    if (job.status === 'completed' && job.hlsUrl) {
      setSelectedJob(job);
      setActiveTab('player');
    }
  };

  const handleJobDelete = async (jobId) => {
    try {
      await fetch(`http://localhost:5000/job/${jobId}`, { method: 'DELETE' });
      setJobs(prevJobs => prevJobs.filter(job => job.id !== jobId));
      if (selectedJob && selectedJob.id === jobId) {
        setSelectedJob(null);
      }
    } catch (error) {
      console.error('Error deleting job:', error);
    }
  };

  return (
    <div className="App">
      <header className="App-header">
        <h1>🎥 Video Streaming Platform</h1>
        <p>Upload, Transcode & Stream with HLS</p>
      </header>

      <div className="tabs">
        <button
          className={activeTab === 'upload' ? 'tab active' : 'tab'}
          onClick={() => setActiveTab('upload')}
        >
          Upload Video
        </button>
        <button
          className={activeTab === 'jobs' ? 'tab active' : 'tab'}
          onClick={() => setActiveTab('jobs')}
        >
          Jobs ({jobs.length})
        </button>
        {selectedJob && (
          <button
            className={activeTab === 'player' ? 'tab active' : 'tab'}
            onClick={() => setActiveTab('player')}
          >
            Player
          </button>
        )}
      </div>

      <div className="content">
        {activeTab === 'upload' && (
          <VideoUpload onUploadSuccess={handleUploadSuccess} />
        )}

        {activeTab === 'jobs' && (
          <JobsList
            jobs={jobs}
            onJobSelect={handleJobSelect}
            onJobDelete={handleJobDelete}
            onRefresh={fetchJobs}
          />
        )}

        {activeTab === 'player' && selectedJob && (
          <VideoPlayer job={selectedJob} />
        )}
      </div>

      <footer className="App-footer">
        <p>Built with React, Node.js, FFmpeg & HLS</p>
      </footer>
    </div>
  );
}

export default App;
