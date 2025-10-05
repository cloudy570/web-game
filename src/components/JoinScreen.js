import React, { useState } from 'react';
import { useGame } from '../context/GameContext';

const JoinScreen = () => {
  const [playerName, setPlayerName] = useState('');
  const { state, actions } = useGame();

  const handleJoin = () => {
    const name = playerName.trim();
    if (!name) {
      actions.addMessage('Please enter a name', 'error', true, 3000);
      return;
    }
    if (name.length > 20) {
      actions.addMessage('Name must be 20 characters or less', 'error', true, 3000);
      return;
    }
    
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
            maxLength={20}
          />
          <button onClick={handleJoin} disabled={state.isLoading}>
            {state.isLoading ? 'Joining...' : 'Join Game'}
          </button>
        </div>
        
        
        {/* Connection Status */}
        <div className="connection-status">
          <div className={`status-indicator ${state.connectionStatus}`}>
            {state.connectionStatus === 'connected' && '🟢 Connected'}
            {state.connectionStatus === 'connecting' && '🟡 Connecting...'}
            {state.connectionStatus === 'reconnecting' && '🟠 Reconnecting...'}
            {state.connectionStatus === 'disconnected' && '🔴 Disconnected'}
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

