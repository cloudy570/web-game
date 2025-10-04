import React, { useEffect } from 'react';
import { useGame } from '../context/GameContext';

const LobbyScreen = () => {
  const { state, actions } = useGame();

  const canStartGame = state.gameState?.players?.length >= 2 && state.isLeader;

  return (
    <div className="screen active">
      <div className="lobby-container">
        <h2>Game Lobby</h2>
        
        <div className="player-list">
          {state.gameState?.players?.map((player, index) => (
            <div key={index} className={`player-item ${player.isLeader ? 'leader' : ''}`}>
              <div className="player-name">
                {player.name}
                {player.isLeader && <span className="leader-badge">👑</span>}
              </div>
              <div className="player-status">
                {player.isLeader ? 'Game Leader' : 'Ready to play'}
              </div>
            </div>
          ))}
        </div>
        
        <div className="lobby-controls">
          <button 
            className="start-button"
            onClick={actions.startGame}
            disabled={!canStartGame}
          >
            {state.isLeader ? 'Start Game' : 'Waiting for Leader...'}
          </button>
          <button 
            className="leave-button"
            onClick={actions.leaveLobby}
          >
            Leave Game
          </button>
        </div>
        
        {state.messages.length > 0 && (
          <div className="lobby-message">
            {state.messages[state.messages.length - 1].text}
          </div>
        )}
      </div>
    </div>
  );
};

export default LobbyScreen;

