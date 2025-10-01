import React, { useEffect } from 'react';
import { useGame } from '../context/GameContext';

const LobbyScreen = () => {
  const { state, actions } = useGame();

  const canStartGame = state.gameState?.players?.length >= 2;

  return (
    <div className="screen active">
      <div className="lobby-container">
        <h2>Game Lobby</h2>
        
        <div className="player-list">
          {state.gameState?.players?.map((player, index) => (
            <div key={index} className="player-item">
              <div className="player-name">{player.name}</div>
              <div className="player-status">Ready to play</div>
            </div>
          ))}
        </div>
        
        <div className="lobby-controls">
          <button 
            className="start-button"
            onClick={actions.startGame}
            disabled={!canStartGame}
          >
            Start Game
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

