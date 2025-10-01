import React from 'react';

const LoadingScreen = () => {
  return (
    <div className="screen active">
      <div className="loading-container">
        <div className="loading-spinner"></div>
        <p>Connecting to game server...</p>
      </div>
    </div>
  );
};

export default LoadingScreen;

