import React, { createContext, useContext, useReducer, useEffect } from 'react';
import io from 'socket.io-client';
import soundManager from '../utils/soundManager';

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
      // ID is added by the addMessage helper or included in payload
      const message = action.payload.id ? action.payload : { ...action.payload, id: Date.now() + Math.random() };
      return { ...state, messages: [...state.messages, message] };
    case 'REMOVE_MESSAGE':
      return { ...state, messages: state.messages.filter(msg => msg.id !== action.payload) };
    case 'CLEAR_MESSAGES':
      return { ...state, messages: [] };
    case 'SET_RESTART_VOTE':
      return { ...state, restartVote: action.payload };
    case 'SET_IS_LEADER':
      return { ...state, isLeader: action.payload };
    case 'SET_CONNECTION_STATUS':
      return { ...state, connectionStatus: action.payload };
    case 'SET_RECONNECT_ATTEMPTS':
      return { ...state, reconnectAttempts: action.payload };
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
  isLeader: false,
  connectionStatus: 'disconnected', // disconnected, connecting, connected, reconnecting
  reconnectAttempts: 0,
  maxReconnectAttempts: 5
};

export const GameProvider = ({ children }) => {
  const [state, dispatch] = useReducer(gameReducer, initialState);

  // Helper function to add messages with auto-dismiss
  const addMessage = (text, type, autoDismiss = true, timeout = 4000) => {
    const messageId = Date.now() + Math.random();
    const message = { text, type, id: messageId };
    dispatch({ type: 'ADD_MESSAGE', payload: message });

    // Auto-dismiss after timeout
    if (autoDismiss) {
      setTimeout(() => {
        dispatch({ type: 'REMOVE_MESSAGE', payload: messageId });
      }, timeout);
    }
  };

  useEffect(() => {
    console.log('Initializing socket connection...');
    console.log('Current window location:', window.location.href);

    // Connect to the same host as the current page with enhanced options
    const socket = io(window.location.origin, {
      transports: ['websocket', 'polling'],
      timeout: 8000,
      forceNew: true,
      reconnection: true,
      reconnectionDelay: 500,
      reconnectionDelayMax: 2000,
      maxReconnectionAttempts: 5,
      autoConnect: true // auto-connect to avoid needing tab-out/in
    });
    
    console.log('Socket created:', socket);
    console.log('Socket connected immediately:', socket.connected);
    
    dispatch({ type: 'SET_SOCKET', payload: socket });
    dispatch({ type: 'SET_CONNECTION_STATUS', payload: socket.connected ? 'connected' : 'connecting' });

    // Socket event listeners
    socket.on('connect', () => {
      console.log('✅ Connected to server with socket ID:', socket.id);
      console.log('🔗 Setting connection status to connected');
      dispatch({ type: 'SET_LOADING', payload: false });
      dispatch({ type: 'SET_CONNECTION_STATUS', payload: 'connected' });
      dispatch({ type: 'SET_RECONNECT_ATTEMPTS', payload: 0 });
    });

    socket.on('connect_error', (error) => {
      console.error('❌ Connection error:', error);
      dispatch({ type: 'SET_CONNECTION_STATUS', payload: 'disconnected' });
      addMessage(`Connection error: ${error.message}`, 'error', true, 3000);
    });

    socket.on('disconnect', (reason) => {
      console.log('❌ Disconnected from server. Reason:', reason);
      dispatch({ type: 'SET_CONNECTION_STATUS', payload: 'disconnected' });
      
      if (reason === 'io server disconnect') {
        addMessage('Server disconnected you. Attempting to reconnect...', 'warning', true, 3000);
        dispatch({ type: 'SET_CONNECTION_STATUS', payload: 'reconnecting' });
      } else if (reason === 'io client disconnect') {
        addMessage('Disconnected from server', 'info', true, 3000);
      } else {
        addMessage('Connection lost. Reconnecting...', 'warning', true, 3000);
        dispatch({ type: 'SET_CONNECTION_STATUS', payload: 'reconnecting' });
      }
    });

    socket.on('reconnect', (attemptNumber) => {
      console.log('✅ Reconnected to server after', attemptNumber, 'attempts');
      dispatch({ type: 'SET_CONNECTION_STATUS', payload: 'connected' });
      dispatch({ type: 'SET_RECONNECT_ATTEMPTS', payload: 0 });
      addMessage('Reconnected to server', 'success', true, 3000);
    });

    socket.on('reconnect_attempt', (attemptNumber) => {
      console.log('🔄 Reconnection attempt', attemptNumber);
      dispatch({ type: 'SET_RECONNECT_ATTEMPTS', payload: attemptNumber });
      dispatch({ type: 'SET_CONNECTION_STATUS', payload: 'reconnecting' });
      addMessage(`Reconnecting... (attempt ${attemptNumber}/5)`, 'warning', true, 3000);
    });

    socket.on('reconnect_error', (error) => {
      console.error('❌ Reconnection error:', error);
      addMessage('Reconnection failed, trying again...', 'error', true, 3000);
    });

    socket.on('reconnect_failed', () => {
      console.error('❌ Reconnection failed');
      dispatch({ type: 'SET_CONNECTION_STATUS', payload: 'disconnected' });
      addMessage('Unable to reconnect to server. Please refresh the page.', 'error', false);
    });

    // Custom ping/pong handling for connection health
    socket.on('pong', () => {
      console.log('🏓 Pong received from server');
    });

    // Send periodic pings to maintain connection
    const pingInterval = setInterval(() => {
      if (socket.connected) {
        socket.emit('ping');
        console.log('🏓 Ping sent to server');
      }
    }, 30000); // Send ping every 30 seconds

    socket.on('joinedGame', (data) => {
      console.log('✅ Received joinedGame event:', data);
      console.log('🎯 Transitioning to lobby screen...');
      dispatch({ type: 'SET_PLAYER_ID', payload: data.playerId });
      dispatch({ type: 'SET_IS_LEADER', payload: data.isLeader || false });
      dispatch({ type: 'SET_CURRENT_SCREEN', payload: 'lobby' });
      dispatch({ type: 'SET_LOADING', payload: false });
      soundManager.playSound('join');
    });

    socket.on('joinError', (data) => {
      console.log('❌ Received joinError event:', data);
      dispatch({ type: 'SET_LOADING', payload: false });
      addMessage(data.message, 'error', true, 3000);
    });

    socket.on('playerJoined', (data) => {
      // Removed join messages for clean gameplay
    });

    socket.on('playerLeft', (data) => {
      addMessage(`${data.playerName} left the game`, 'warning', true, 3000);
      soundManager.playSound('leave');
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
      soundManager.playSound('death');
    });

    socket.on('gameEnd', (data) => {
      dispatch({ type: 'SET_CURRENT_SCREEN', payload: 'gameOver' });
      dispatch({ type: 'SET_GAME_STATE', payload: { ...state.gameState, winner: data.winner } });
    });

    socket.on('gamePaused', (data) => {
      addMessage(`${data.playerName} paused the game`, 'info', false);
      soundManager.playSound('menu');
    });

    socket.on('gameResumed', (data) => {
      addMessage(`${data.playerName} resumed the game`, 'info', false);
      soundManager.playSound('menu');
    });

    socket.on('playerQuit', (data) => {
      addMessage(`${data.playerName} quit the game`, 'warning', true, 3000);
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

    socket.on('playSound', (data) => {
      if (data.sound && soundManager) {
        soundManager.playSound(data.sound);
      }
    });

    socket.on('playerPaused', (data) => {
      addMessage(`${data.playerName} is taking a short break (${data.duration}s)`, 'info', true, 3000);
    });

    socket.on('playerReturned', (data) => {
      addMessage(`${data.playerName} has returned!`, 'success', true, 3000);
    });

    socket.on('localPauseStarted', (data) => {
      addMessage(`You are paused for ${data.duration} seconds`, 'info', true, 3000);
    });

    socket.on('localPauseError', (data) => {
      addMessage(data.message, 'error', true, 3000);
    });

    socket.on('scoreFeedback', (data) => {
      // This will be handled by GameBoard component
    });

    socket.on('powerupFeedback', (data) => {
      // This will be handled by GameBoard component
    });

    return () => {
      clearInterval(pingInterval);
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
        addMessage('Already attempting to join, please wait...', 'warning', true, 2000);
        return;
      }
      
      if (!state.socket) {
        console.error('❌ No socket available');
        addMessage('No connection to server', 'error', true, 3000);
        return;
      }

      if (!state.socket.connected) {
        console.error('❌ Socket not connected');
        addMessage('Not connected to server', 'error', true, 3000);
        return;
      }
      
      dispatch({ type: 'SET_LOADING', payload: true });
      dispatch({ type: 'CLEAR_MESSAGES' }); // Clear any previous error messages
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
      dispatch({ type: 'CLEAR_MESSAGES' });
    },
    quitGame: () => {
      state.socket.emit('quitGame');
      dispatch({ type: 'SET_CURRENT_SCREEN', payload: 'lobby' });
      // Ensure socket remains connected or reconnects when returning to lobby
      if (!state.socket.connected) {
        try {
          state.socket.connect();
        } catch (e) {
          console.warn('Socket reconnection attempt after quit failed:', e);
        }
      }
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
    requestLocalPause: () => {
      state.socket.emit('requestLocalPause');
    },
    setScreen: (screen) => {
      dispatch({ type: 'SET_CURRENT_SCREEN', payload: screen });
    },
    clearMessages: () => {
      dispatch({ type: 'CLEAR_MESSAGES' });
    },
    addMessage: (text, type, autoDismiss = true, timeout = 4000) => {
      addMessage(text, type, autoDismiss, timeout);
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

