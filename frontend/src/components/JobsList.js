import React from 'react';
import './JobsList.css';

function JobsList({ jobs, onJobSelect, onJobDelete, onRefresh }) {
  const formatDate = (date) => {
    return new Date(date).toLocaleString();
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'completed':
        return '#4caf50';
      case 'processing':
        return '#2196f3';
      case 'failed':
        return '#f44336';
      case 'queued':
        return '#ff9800';
      default:
        return '#9e9e9e';
    }
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'completed':
        return '✓';
      case 'processing':
        return '⟳';
      case 'failed':
        return '✗';
      case 'queued':
        return '⋯';
      default:
        return '?';
    }
  };

  return (
    <div className="jobs-list">
      <div className="jobs-header">
        <h2>Transcoding Jobs</h2>
        <button className="refresh-button" onClick={onRefresh}>
          Refresh
        </button>
      </div>

      {jobs.length === 0 ? (
        <div className="empty-state">
          <p>No jobs yet. Upload a video to get started!</p>
        </div>
      ) : (
        <div className="jobs-container">
          {jobs.map((job) => (
            <div key={job.id} className="job-card">
              <div className="job-header">
                <div className="job-title">
                  <span className="job-icon">{getStatusIcon(job.status)}</span>
                  <span className="job-name">{job.originalName}</span>
                </div>
                <div
                  className="job-status"
                  style={{ backgroundColor: getStatusColor(job.status) }}
                >
                  {job.status}
                </div>
              </div>

              <div className="job-details">
                <div className="job-detail-item">
                  <span className="detail-label">Job ID:</span>
                  <span className="detail-value">{job.id}</span>
                </div>
                <div className="job-detail-item">
                  <span className="detail-label">Created:</span>
                  <span className="detail-value">{formatDate(job.createdAt)}</span>
                </div>
                {job.currentVariant && (
                  <div className="job-detail-item">
                    <span className="detail-label">Current Variant:</span>
                    <span className="detail-value">{job.currentVariant}</span>
                  </div>
                )}
              </div>

              {job.status === 'processing' && (
                <div className="job-progress">
                  <div className="progress-info">
                    <span>Progress: {job.progress}%</span>
                  </div>
                  <div className="progress-bar">
                    <div
                      className="progress-fill"
                      style={{ width: `${job.progress}%` }}
                    ></div>
                  </div>
                </div>
              )}

              {job.error && (
                <div className="job-error">
                  <strong>Error:</strong> {job.error}
                </div>
              )}

              <div className="job-actions">
                {job.status === 'completed' && (
                  <button
                    className="action-button play-button"
                    onClick={() => onJobSelect(job)}
                  >
                    Play Video
                  </button>
                )}
                <button
                  className="action-button delete-button"
                  onClick={() => {
                    if (window.confirm('Are you sure you want to delete this job?')) {
                      onJobDelete(job.id);
                    }
                  }}
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default JobsList;
