import React from 'react';

const GameMenu = ({ onClose, onPause, onResume, onRestart, onQuit }) => {
  return (
    <div className="game-menu">
      <div className="menu-content">
        <h3>Game Menu</h3>
        <button className="menu-item" onClick={onPause}>
          Pause Game
        </button>
        <button className="menu-item" onClick={onResume}>
          Resume Game
        </button>
        <button className="menu-item" onClick={onRestart}>
          Request Restart
        </button>
        <button className="menu-item" onClick={onQuit}>
          Quit Game
        </button>
      </div>
    </div>
  );
};

export default GameMenu;

