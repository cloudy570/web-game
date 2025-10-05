import React, { useEffect, useRef, useState } from 'react';
import { useGame } from '../context/GameContext';
import GameBoard from './GameBoard';
import GameMenu from './GameMenu';
import RestartVoteDialog from './RestartVoteDialog';
import FPSCounter from './FPSCounter';
import soundManager from '../utils/soundManager';

const GameScreen = () => {
  const { state, actions } = useGame();
  const [showMenu, setShowMenu] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(soundManager.enabled);
  const animationRef = useRef();
  const lastFrameTime = useRef(performance.now());
  const targetFPS = 60;
  const frameInterval = 1000 / targetFPS;

  useEffect(() => {
    const handleKeyPress = (e) => {
      if (state.currentScreen !== 'game' || !state.gameState) return;

      const player = state.gameState.players.find(p => p.id === state.playerId);
      if (!player || !player.alive) return;

      let direction = { x: 0, y: 0 };

      switch (e.key) {
        case 'ArrowUp':
          direction = { x: 0, y: -1 };
          break;
        case 'ArrowDown':
          direction = { x: 0, y: 1 };
          break;
        case 'ArrowLeft':
          direction = { x: -1, y: 0 };
          break;
        case 'ArrowRight':
          direction = { x: 1, y: 0 };
          break;
        case ' ':
          e.preventDefault();
          setShowMenu(!showMenu);
          return;
        default:
          return;
      }

      actions.move(direction);
    };

    document.addEventListener('keydown', handleKeyPress);
    return () => document.removeEventListener('keydown', handleKeyPress);
  }, [state.currentScreen, state.gameState, state.playerId, actions, showMenu]);

  const gameLoop = (currentTime = performance.now()) => {
    if (state.currentScreen !== 'game') return;

    // Check if game is paused - keep RAF running but don't process frames
    if (state.gameState?.gameStatus === 'paused') {
      animationRef.current = requestAnimationFrame(gameLoop);
      return;
    }

    const deltaTime = currentTime - lastFrameTime.current;

    if (deltaTime >= frameInterval) {
      // Trigger re-render by updating a state or calling a callback
      lastFrameTime.current = currentTime - (deltaTime % frameInterval);
    }

    animationRef.current = requestAnimationFrame(gameLoop);
  };

  useEffect(() => {
    if (state.currentScreen === 'game') {
      lastFrameTime.current = performance.now();
      gameLoop();
    }

    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, [state.currentScreen]);

  const formatTime = (seconds) => {
    const minutes = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const handleSoundToggle = () => {
    const newState = soundManager.toggle();
    setSoundEnabled(newState);
    // Only play sound if we're turning it on
    if (newState) {
      soundManager.playSound('menu');
    }
  };

  return (
    <div className="screen active">
      {/* Game UI */}
      <div className="game-ui">
        <div className="top-bar">
          <div className="timer-container">
            <span className="timer-label">Time:</span>
            <span className="timer">
              {formatTime(state.gameState?.gameTimer || 0)}
            </span>
          </div>
          <div className="connection-status">
            <span className={`status-indicator ${state.connectionStatus}`}>
              {state.connectionStatus === 'connected' && '🟢'}
              {state.connectionStatus === 'connecting' && '🟡'}
              {state.connectionStatus === 'reconnecting' && '🟠'}
              {state.connectionStatus === 'disconnected' && '🔴'}
            </span>
            <span className="status-text">
              {state.connectionStatus === 'connected' && 'Connected'}
              {state.connectionStatus === 'connecting' && 'Connecting...'}
              {state.connectionStatus === 'reconnecting' && `Reconnecting... (${state.reconnectAttempts}/5)`}
              {state.connectionStatus === 'disconnected' && 'Disconnected'}
            </span>
          </div>
          <div className="controls-container">
            <FPSCounter />
            <button 
              className="sound-toggle-button"
              onClick={handleSoundToggle}
              title={soundEnabled ? 'Sound On' : 'Sound Off'}
            >
              {soundEnabled ? '🔊' : '🔇'}
            </button>
            <button 
              className="menu-button"
              onClick={() => setShowMenu(!showMenu)}
            >
              ☰
            </button>
          </div>
        </div>
        
        <div className="scores-container">
          <div className="player-scores">
            {state.gameState?.players
              ?.sort((a, b) => b.score - a.score)
              .map((player, index) => (
                <div key={index} className="score-item">
                  <div 
                    className="score-color" 
                    style={{ backgroundColor: player.color }}
                  ></div>
                  <span className="score-name">{player.name}</span>
                  <span className="score-value">{player.score}</span>
                </div>
              ))}
          </div>
        </div>
      </div>

      {/* Game Board */}
      <GameBoard gameState={state.gameState} playerId={state.playerId} />

      {/* Pause Overlay */}
      {state.gameState?.gameStatus === 'paused' && (
        <div className="pause-overlay">
          <div className="pause-content">
            <h2>⏸️ GAME PAUSED</h2>
            <p>Press Space or click ☰ to open menu</p>
          </div>
        </div>
      )}

      {/* Game Menu */}
      {showMenu && (
        <GameMenu
          onClose={() => setShowMenu(false)}
          onPause={actions.pauseGame}
          onResume={actions.resumeGame}
          onRestart={actions.requestRestart}
          onQuit={actions.quitGame}
          onLocalPause={actions.requestLocalPause}
        />
      )}

      {/* Game Messages - Display player actions */}
      {state.messages.length > 0 && (
        <div className="game-messages">
          {state.messages.slice(-3).map((msg) => (
            <div key={msg.id} className={`game-message message-${msg.type}`}>
              {msg.text}
            </div>
          ))}
        </div>
      )}

      {/* Restart Vote Dialog */}
      {state.restartVote && (
        <RestartVoteDialog
          voteData={state.restartVote}
          onVoteYes={actions.requestRestart}
          onVoteNo={actions.cancelRestartVote}
        />
      )}
    </div>
  );
};

export default GameScreen;

