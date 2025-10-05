import React from 'react';

const GameMenu = ({ onClose, onPause, onResume, onRestart, onQuit, onLocalPause }) => {

  const handlePause = () => {
    onPause();
    onClose();
  };

  const handleResume = () => {
    onResume();
    onClose();
  };

  const handleRestart = () => {
    onRestart();
    onClose();
  };

  const handleQuit = () => {
    onQuit();
    onClose();
  };


  const handleLocalPause = () => {
    onLocalPause();
    onClose();
  };

  return (
    <div className="game-menu">
      <div className="menu-content">
        <h3>Game Menu</h3>
        <button className="menu-item" onClick={handlePause}>
          Pause Game
        </button>
        <button className="menu-item" onClick={handleResume}>
          Resume Game
        </button>
        <button className="menu-item" onClick={handleRestart}>
          Vote to Restart
        </button>
        <button className="menu-item" onClick={handleQuit}>
          Quit Game
        </button>
        <button className="menu-item" onClick={handleLocalPause}>
          Take a Break (10s)
        </button>
        <button className="menu-item menu-item-secondary" onClick={onClose}>
          Close Menu
        </button>
      </div>
    </div>
  );
};

export default GameMenu;

