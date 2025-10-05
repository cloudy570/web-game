import React, { createContext, useContext, useReducer, useEffect } from 'react';
import io from 'socket.io-client';

const GameContext = createContext();

// Game state reducer
const gameReducer = (state, action) => {
  switch (action.type) {
    case 'SET_SOCKET':
      return { ...state, socket: action.payload };
    case 'SET_PLAYER_ID':
      return { ...state, playerId: action.payload };
    case 'SET_GAME_STATE':
      return { ...state, gameState: action.payload };
    case 'SET_CURRENT_SCREEN':
      return { ...state, currentScreen: action.payload };
    case 'SET_LOADING':
      return { ...state, isLoading: action.payload };
    case 'ADD_MESSAGE':
      return { ...state, messages: [...state.messages, action.payload] };
    case 'CLEAR_MESSAGES':
      return { ...state, messages: [] };
    case 'SET_RESTART_VOTE':
      return { ...state, restartVote: action.payload };
    case 'SET_IS_LEADER':
      return { ...state, isLeader: action.payload };
    default:
      return state;
  }
};

const initialState = {
  socket: null,
  playerId: null,
  gameState: null,
  currentScreen: 'join',
  isLoading: false,
  messages: [],
  restartVote: null,
  isLeader: false
};

export const GameProvider = ({ children }) => {
  const [state, dispatch] = useReducer(gameReducer, initialState);

  useEffect(() => {
    console.log('Initializing socket connection...');
    console.log('Current window location:', window.location.href);
    
    // Connect to the same host as the current page
    const socket = io(window.location.origin);
    dispatch({ type: 'SET_SOCKET', payload: socket });

    // Socket event listeners
    socket.on('connect', () => {
      console.log('✅ Connected to server with socket ID:', socket.id);
      dispatch({ type: 'SET_LOADING', payload: false });
    });

    socket.on('connect_error', (error) => {
      console.error('❌ Connection error:', error);
      dispatch({ type: 'ADD_MESSAGE', payload: { text: `Connection error: ${error.message}`, type: 'error' } });
    });

    socket.on('disconnect', (reason) => {
      console.log('❌ Disconnected from server. Reason:', reason);
      dispatch({ type: 'ADD_MESSAGE', payload: { text: `Connection lost. Reconnecting...`, type: 'warning' } });

      // Attempt to reconnect if server disconnected us
      if (reason === 'io server disconnect') {
        socket.connect();
      }
    });

    socket.on('reconnect', (attemptNumber) => {
      console.log('✅ Reconnected to server after', attemptNumber, 'attempts');
      dispatch({ type: 'ADD_MESSAGE', payload: { text: `Reconnected to server`, type: 'success' } });
    });

    socket.on('reconnect_attempt', (attemptNumber) => {
      console.log('🔄 Reconnection attempt', attemptNumber);
    });

    socket.on('reconnect_error', (error) => {
      console.error('❌ Reconnection error:', error);
    });

    socket.on('reconnect_failed', () => {
      console.error('❌ Reconnection failed');
      dispatch({ type: 'ADD_MESSAGE', payload: { text: `Unable to reconnect to server`, type: 'error' } });
    });

    socket.on('joinedGame', (data) => {
      console.log('✅ Received joinedGame event:', data);
      console.log('🎯 Transitioning to lobby screen...');
      dispatch({ type: 'SET_PLAYER_ID', payload: data.playerId });
      dispatch({ type: 'SET_IS_LEADER', payload: data.isLeader || false });
      dispatch({ type: 'SET_CURRENT_SCREEN', payload: 'lobby' });
      dispatch({ type: 'SET_LOADING', payload: false });
    });

    socket.on('joinError', (data) => {
      console.log('❌ Received joinError event:', data);
      dispatch({ type: 'ADD_MESSAGE', payload: { text: data.message, type: 'error' } });
    });

    socket.on('playerJoined', (data) => {
      // Removed join messages for clean gameplay
    });

    socket.on('playerLeft', (data) => {
      dispatch({ type: 'ADD_MESSAGE', payload: {
        text: `${data.playerName} left the game`,
        type: 'warning'
      }});
    });

    socket.on('gameCountdown', (data) => {
      // Removed countdown popups for clean gameplay
    });

    socket.on('gameStarted', () => {
      dispatch({ type: 'SET_CURRENT_SCREEN', payload: 'game' });
    });

    socket.on('playAgainStarted', () => {
      dispatch({ type: 'SET_CURRENT_SCREEN', payload: 'game' });
    });

    socket.on('gameState', (data) => {
      dispatch({ type: 'SET_GAME_STATE', payload: data });
      if (data.leaderId && state.playerId) {
        dispatch({ type: 'SET_IS_LEADER', payload: data.leaderId === state.playerId });
      }
    });

    socket.on('playerDied', (data) => {
      // Removed death messages
    });

    socket.on('gameEnd', (data) => {
      dispatch({ type: 'SET_CURRENT_SCREEN', payload: 'gameOver' });
      dispatch({ type: 'SET_GAME_STATE', payload: { ...state.gameState, winner: data.winner } });
    });

    socket.on('gamePaused', (data) => {
      dispatch({ type: 'ADD_MESSAGE', payload: {
        text: `${data.playerName} paused the game`,
        type: 'info'
      }});
    });

    socket.on('gameResumed', (data) => {
      dispatch({ type: 'ADD_MESSAGE', payload: {
        text: `${data.playerName} resumed the game`,
        type: 'info'
      }});
    });

    socket.on('playerQuit', (data) => {
      dispatch({ type: 'ADD_MESSAGE', payload: {
        text: `${data.playerName} quit the game`,
        type: 'warning'
      }});
    });

    socket.on('gameReset', () => {
      dispatch({ type: 'SET_CURRENT_SCREEN', payload: 'lobby' });
      dispatch({ type: 'SET_RESTART_VOTE', payload: null });
    });

    socket.on('restartVoteUpdate', (data) => {
      dispatch({ type: 'SET_RESTART_VOTE', payload: data });
    });

    socket.on('restartVoteCancelled', () => {
      dispatch({ type: 'SET_RESTART_VOTE', payload: null });
    });

    socket.on('gameMessage', (data) => {
      // Removed generic game messages
    });

    return () => {
      socket.disconnect();
    };
  }, []); // Empty dependency array ensures this runs only once

  const actions = {
    joinGame: (name) => {
      console.log('🎮 Attempting to join game with name:', name);
      console.log('🔌 Socket connected:', state.socket?.connected);
      console.log('🆔 Socket ID:', state.socket?.id);
      console.log('⏳ Currently loading:', state.isLoading);
      
      if (state.isLoading) {
        console.log('⏳ Already attempting to join, please wait...');
        return;
      }
      
      if (!state.socket) {
        console.error('❌ No socket available');
        dispatch({ type: 'ADD_MESSAGE', payload: { text: 'No connection to server', type: 'error' } });
        return;
      }
      
      if (!state.socket.connected) {
        console.error('❌ Socket not connected');
        dispatch({ type: 'ADD_MESSAGE', payload: { text: 'Not connected to server', type: 'error' } });
        return;
      }
      
      dispatch({ type: 'SET_LOADING', payload: true });
      state.socket.emit('joinGame', { name });
      console.log('📤 Join game event sent');
      
      // Reset loading state after 10 seconds if no response
      setTimeout(() => {
        if (state.isLoading) {
          console.log('⏰ Join timeout - resetting loading state');
          dispatch({ type: 'SET_LOADING', payload: false });
        }
      }, 10000);
    },
    startGame: () => {
      state.socket.emit('startGame');
    },
    leaveLobby: () => {
      state.socket.disconnect();
      dispatch({ type: 'SET_CURRENT_SCREEN', payload: 'join' });
    },
    pauseGame: () => {
      state.socket.emit('pauseGame');
    },
    resumeGame: () => {
      state.socket.emit('resumeGame');
    },
    quitGame: () => {
      state.socket.emit('quitGame');
      dispatch({ type: 'SET_CURRENT_SCREEN', payload: 'lobby' });
    },
    requestRestart: () => {
      state.socket.emit('requestRestart');
    },
    cancelRestartVote: () => {
      state.socket.emit('cancelRestartVote');
    },
    move: (direction) => {
      state.socket.emit('move', { direction });
    },
    playAgain: () => {
      state.socket.emit('playAgain');
    },
    setScreen: (screen) => {
      dispatch({ type: 'SET_CURRENT_SCREEN', payload: screen });
    },
    clearMessages: () => {
      dispatch({ type: 'CLEAR_MESSAGES' });
    }
  };

  return (
    <GameContext.Provider value={{ state, actions }}>
      {children}
    </GameContext.Provider>
  );
};

export const useGame = () => {
  const context = useContext(GameContext);
  if (!context) {
    throw new Error('useGame must be used within a GameProvider');
  }
  return context;
};

