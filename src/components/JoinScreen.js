import React, { useState } from 'react';
import { useGame } from '../context/GameContext';

const JoinScreen = () => {
  const [playerName, setPlayerName] = useState('');
  const [error, setError] = useState('');
  const { state, actions } = useGame();

  const handleJoin = () => {
    const name = playerName.trim();
    if (!name) {
      setError('Please enter a name');
      return;
    }
    if (name.length > 15) {
      setError('Name must be 15 characters or less');
      return;
    }
    
    setError('');
    actions.joinGame(name);
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter') {
      handleJoin();
    }
  };

  return (
    <div className="screen active">
      <div className="join-container">
        <h1>🐍 Snake Battle Royale</h1>
        <p className="subtitle">Multiplayer Snake Game for 2-4 Players</p>
        
        <div className="join-form">
          <input
            type="text"
            value={playerName}
            onChange={(e) => setPlayerName(e.target.value)}
            onKeyPress={handleKeyPress}
            placeholder="Enter your name"
            maxLength={15}
          />
          <button onClick={handleJoin} disabled={state.isLoading}>
            {state.isLoading ? 'Joining...' : 'Join Game'}
          </button>
        </div>
        
        {error && <div className="error-message">{error}</div>}
        
        {/* Connection Status */}
        <div className="connection-status">
          <div className={`status-indicator ${state.socket?.connected ? 'connected' : 'disconnected'}`}>
            {state.socket?.connected ? '🟢 Connected' : '🔴 Disconnected'}
          </div>
          {state.socket?.id && (
            <div className="socket-id">Socket ID: {state.socket.id}</div>
          )}
        </div>
        
        <div className="game-info">
          <h3>How to Play:</h3>
          <ul>
            <li>Use arrow keys to move your snake</li>
            <li>Eat food to grow and score points</li>
            <li>Collect power-ups for special abilities</li>
            <li>Last snake standing wins!</li>
            <li>Game lasts 5 minutes or until one player remains</li>
          </ul>
        </div>
      </div>
    </div>
  );
};

export default JoinScreen;

