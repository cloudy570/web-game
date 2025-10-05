import React, { useEffect } from 'react';
import { useGame } from '../context/GameContext';

const GameOverScreen = () => {
  const { state, actions } = useGame();

  const winner = state.gameState?.winner;

  return (
    <div className="screen active">
      <div className="game-over-container">
        <h2>
          {winner?.isTie ? `🤝 ${winner.message}` : 
           winner ? `🎉 ${winner.name} Wins! 🎉` : 
           "Game Over - Time's Up!"}
        </h2>
        
        <div className="final-scores">
          {state.gameState?.players
            ?.sort((a, b) => b.score - a.score)
            .map((player, index) => (
              <div key={index} className={`final-score-item ${index === 0 && !winner?.isTie ? 'winner' : ''}`}>
                <div className="final-score-name">
                  <div 
                    className="final-score-color" 
                    style={{ backgroundColor: player.color }}
                  ></div>
                  <span>{player.name}</span>
                </div>
                <div className="final-score-value">{player.score}</div>
              </div>
            ))}
        </div>
        
        <div className="game-over-controls">
          <button 
            className={`play-again-button ${!state.isLeader ? 'disabled' : ''}`}
            onClick={state.isLeader ? actions.playAgain : undefined}
            disabled={!state.isLeader}
          >
            {state.isLeader ? 'Play Again' : 'Waiting for Leader...'}
          </button>
          <button 
            className="back-to-lobby-button"
            onClick={() => actions.setScreen('lobby')}
          >
            Back to Lobby
          </button>
        </div>
      </div>
    </div>
  );
};

export default GameOverScreen;

