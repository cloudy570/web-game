import React from 'react';
import JoinScreen from './components/JoinScreen';
import LobbyScreen from './components/LobbyScreen';
import GameScreen from './components/GameScreen';
import GameOverScreen from './components/GameOverScreen';
import LoadingScreen from './components/LoadingScreen';
import FPSCounter from './components/FPSCounter';
import { GameProvider, useGame } from './context/GameContext';

function AppContent() {
  const { state } = useGame();

  const renderScreen = () => {
    switch (state.currentScreen) {
      case 'join':
        return <JoinScreen />;
      case 'lobby':
        return <LobbyScreen />;
      case 'game':
        return <GameScreen />;
      case 'gameOver':
        return <GameOverScreen />;
      default:
        return <JoinScreen />;
    }
  };

  return (
    <div className="app">
      {state.isLoading && <LoadingScreen />}
      {renderScreen()}
    </div>
  );
}

function App() {
  return (
    <GameProvider>
        <FPSCounter />
      <AppContent />
    </GameProvider>
  );
}

export default App;

