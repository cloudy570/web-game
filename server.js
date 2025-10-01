const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"],
    credentials: true
  }
});

// Serve static files
app.use(express.static(path.join(__dirname, 'public')));

// Game state
let gameState = {
  players: new Map(),
  gameBoard: null,
  gameStatus: 'waiting', // waiting, playing, paused, finished
  gameTimer: 0,
  maxPlayers: 4,
  gameDuration: 300, // 5 minutes in seconds
  boardSize: { width: 40, height: 30 },
  food: [],
  powerUps: [],
  gameInterval: null,
  restartVotes: new Map() // Track restart votes
};

// Game constants
const GAME_SPEED = 300; // milliseconds between moves (slower for better gameplay)
const FOOD_COUNT = 20;
const POWERUP_COUNT = 3;

// Initialize game board
function initializeGameBoard() {
  gameState.gameBoard = Array(gameState.boardSize.height).fill(null).map(() => 
    Array(gameState.boardSize.width).fill(null)
  );
  
  // Generate initial food
  gameState.food = [];
  for (let i = 0; i < FOOD_COUNT; i++) {
    addFood();
  }
  
  // Generate power-ups
  gameState.powerUps = [];
  for (let i = 0; i < POWERUP_COUNT; i++) {
    addPowerUp();
  }
}

function addFood() {
  let x, y;
  do {
    x = Math.floor(Math.random() * gameState.boardSize.width);
    y = Math.floor(Math.random() * gameState.boardSize.height);
  } while (isPositionOccupied(x, y));
  
  gameState.food.push({ x, y, type: 'normal' });
}

function addPowerUp() {
  let x, y;
  do {
    x = Math.floor(Math.random() * gameState.boardSize.width);
    y = Math.floor(Math.random() * gameState.boardSize.height);
  } while (isPositionOccupied(x, y));
  
  const powerUpTypes = ['speed', 'slow', 'invincible', 'double'];
  const type = powerUpTypes[Math.floor(Math.random() * powerUpTypes.length)];
  
  gameState.powerUps.push({ x, y, type, duration: 10000 }); // 10 seconds
}

function isPositionOccupied(x, y) {
  // Check if position is occupied by any player
  for (let [playerId, player] of gameState.players) {
    for (let segment of player.snake) {
      if (segment.x === x && segment.y === y) {
        return true;
      }
    }
  }
  
  // Check if position is occupied by food or power-ups
  return gameState.food.some(f => f.x === x && f.y === y) ||
         gameState.powerUps.some(p => p.x === x && p.y === y);
}

function getRandomPosition() {
  let x, y;
  do {
    x = Math.floor(Math.random() * gameState.boardSize.width);
    y = Math.floor(Math.random() * gameState.boardSize.height);
  } while (isPositionOccupied(x, y));
  return { x, y };
}

function createPlayer(playerId, name) {
  const position = getRandomPosition();
  const colors = ['#ff6b6b', '#4ecdc4', '#45b7d1', '#96ceb4'];
  const color = colors[gameState.players.size % colors.length];
  
  return {
    id: playerId,
    name: name,
    snake: [{ x: position.x, y: position.y }],
    direction: { x: 1, y: 0 },
    nextDirection: { x: 1, y: 0 },
    score: 0,
    color: color,
    alive: true,
    speed: 1,
    invincible: false,
    invincibleUntil: 0
  };
}

function movePlayer(playerId) {
  const player = gameState.players.get(playerId);
  if (!player || !player.alive) return;
  
  // Update direction
  player.direction = { ...player.nextDirection };
  
  // Move snake head
  const head = { ...player.snake[0] };
  head.x += player.direction.x;
  head.y += player.direction.y;
  
  console.log(`🐍 Player ${player.name} moving from (${player.snake[0].x}, ${player.snake[0].y}) to (${head.x}, ${head.y})`);
  
  // Check wall collision
  if (head.x < 0 || head.x >= gameState.boardSize.width || 
      head.y < 0 || head.y >= gameState.boardSize.height) {
    console.log(`💥 Player ${player.name} hit wall at (${head.x}, ${head.y})`);
    killPlayer(playerId);
    return;
  }
  
  // Check self collision
  if (!player.invincible) {
    for (let segment of player.snake) {
      if (head.x === segment.x && head.y === segment.y) {
        killPlayer(playerId);
        return;
      }
    }
  }
  
  // Check collision with other players
  if (!player.invincible) {
    for (let [otherId, otherPlayer] of gameState.players) {
      if (otherId !== playerId && otherPlayer.alive) {
        for (let segment of otherPlayer.snake) {
          if (head.x === segment.x && head.y === segment.y) {
            killPlayer(playerId);
            return;
          }
        }
      }
    }
  }
  
  player.snake.unshift(head);
  
  // Check food collision
  const foodIndex = gameState.food.findIndex(f => f.x === head.x && f.y === head.y);
  if (foodIndex !== -1) {
    gameState.food.splice(foodIndex, 1);
    player.score += 10;
    addFood();
  } else {
    player.snake.pop();
  }
  
  // Check power-up collision
  const powerUpIndex = gameState.powerUps.findIndex(p => p.x === head.x && p.y === head.y);
  if (powerUpIndex !== -1) {
    const powerUp = gameState.powerUps[powerUpIndex];
    gameState.powerUps.splice(powerUpIndex, 1);
    applyPowerUp(playerId, powerUp.type);
    addPowerUp();
  }
  
  // Update power-up effects
  const now = Date.now();
  if (player.invincible && now > player.invincibleUntil) {
    player.invincible = false;
  }
}

function applyPowerUp(playerId, type) {
  const player = gameState.players.get(playerId);
  if (!player) return;
  
  switch (type) {
    case 'speed':
      player.speed = Math.max(0.5, player.speed - 0.1);
      break;
    case 'slow':
      player.speed = Math.min(2, player.speed + 0.2);
      break;
    case 'invincible':
      player.invincible = true;
      player.invincibleUntil = Date.now() + 5000; // 5 seconds
      break;
    case 'double':
      player.score += 20;
      break;
  }
}

function killPlayer(playerId) {
  const player = gameState.players.get(playerId);
  if (player) {
    console.log(`💀 Player ${player.name} died!`);
    player.alive = false;
    io.emit('playerDied', { playerId, name: player.name });
  }
}

function checkGameEnd() {
  const alivePlayers = Array.from(gameState.players.values()).filter(p => p.alive);
  console.log(`👥 Alive players: ${alivePlayers.length}/${gameState.players.size}`);
  
  if (alivePlayers.length <= 1) {
    console.log('🏁 Game ended: Not enough alive players');
    gameState.gameStatus = 'finished';
    const winner = alivePlayers.length === 1 ? alivePlayers[0] : null;
    io.emit('gameEnd', { winner });
    return true;
  }
  
  if (gameState.gameTimer >= gameState.gameDuration) {
    console.log('🏁 Game ended: Time limit reached');
    gameState.gameStatus = 'finished';
    const winner = Array.from(gameState.players.values())
      .sort((a, b) => b.score - a.score)[0];
    io.emit('gameEnd', { winner });
    return true;
  }
  
  return false;
}

function gameLoop() {
  if (gameState.gameStatus !== 'playing') return;
  
  console.log(`🎯 Game loop tick ${gameState.gameTimer + 1}`);
  
  // Move all players
  for (let [playerId] of gameState.players) {
    movePlayer(playerId);
  }
  
  // Check game end conditions
  if (checkGameEnd()) {
    console.log('🏁 Game ended!');
    return;
  }
  
  // Update timer
  gameState.gameTimer++;
  
  // Send game state to all clients
  io.emit('gameState', {
    players: Array.from(gameState.players.values()),
    food: gameState.food,
    powerUps: gameState.powerUps,
    gameTimer: gameState.gameTimer,
    gameStatus: gameState.gameStatus
  });
}

// Socket.io connection handling
io.on('connection', (socket) => {
  console.log('Player connected:', socket.id);
  
  socket.on('joinGame', (data) => {
    console.log('🎮 Received joinGame request from:', socket.id, 'with data:', data);
    const { name } = data;
    
    if (!name || name.trim() === '') {
      console.log('❌ Invalid name provided');
      socket.emit('joinError', { message: 'Please provide a valid name' });
      return;
    }
    
    if (gameState.players.size >= gameState.maxPlayers) {
      console.log('❌ Game is full');
      socket.emit('joinError', { message: 'Game is full' });
      return;
    }
    
    if (gameState.gameStatus === 'playing') {
      console.log('❌ Game is already in progress');
      socket.emit('joinError', { message: 'Game is already in progress' });
      return;
    }
    
    // Check for duplicate names
    const existingNames = Array.from(gameState.players.values()).map(p => p.name);
    if (existingNames.includes(name)) {
      console.log('❌ Name already taken:', name);
      socket.emit('joinError', { message: 'Name already taken' });
      return;
    }
    
    console.log('✅ Creating player:', name);
    const player = createPlayer(socket.id, name);
    gameState.players.set(socket.id, player);
    
    console.log('📤 Sending joinedGame event to player');
    socket.emit('joinedGame', { playerId: socket.id, player });
    
    console.log('📤 Broadcasting playerJoined event');
    io.emit('playerJoined', { 
      playerId: socket.id, 
      name: player.name,
      playerCount: gameState.players.size 
    });
    
    // Send current game state to all players
    console.log('📤 Broadcasting gameState');
    io.emit('gameState', {
      players: Array.from(gameState.players.values()),
      food: gameState.food || [],
      powerUps: gameState.powerUps || [],
      gameTimer: gameState.gameTimer,
      gameStatus: gameState.gameStatus,
      boardSize: gameState.boardSize
    });
  });
  
  socket.on('startGame', () => {
    if (gameState.players.size < 2) {
      socket.emit('startError', { message: 'Need at least 2 players to start' });
      return;
    }
    
    if (gameState.gameStatus === 'waiting') {
      gameState.gameStatus = 'playing';
      gameState.gameTimer = 0;
      initializeGameBoard();
      
      // Reset all players to alive state
      console.log('🎮 Starting game with', gameState.players.size, 'players');
      for (let [playerId, player] of gameState.players) {
        player.alive = true;
        // Use getRandomPosition to ensure no collisions
        const position = getRandomPosition();
        player.snake = [{ x: position.x, y: position.y }];
        player.direction = { x: 1, y: 0 };
        player.nextDirection = { x: 1, y: 0 };
        player.score = 0;
        player.invincible = false;
        player.invincibleUntil = 0;
        console.log(`📍 Player ${player.name} spawned at (${position.x}, ${position.y})`);
      }
      
      // Send countdown
      io.emit('gameCountdown', { message: 'Game starting in 3...' });
      
      setTimeout(() => {
        io.emit('gameCountdown', { message: 'Game starting in 2...' });
      }, 1000);
      
      setTimeout(() => {
        io.emit('gameCountdown', { message: 'Game starting in 1...' });
      }, 2000);
      
      setTimeout(() => {
        io.emit('gameStarted');
        
        // Start game loop
        if (gameState.gameInterval) {
          clearInterval(gameState.gameInterval);
        }
        gameState.gameInterval = setInterval(() => {
          if (gameState.gameStatus !== 'playing') {
            clearInterval(gameState.gameInterval);
            gameState.gameInterval = null;
            return;
          }
          gameLoop();
        }, GAME_SPEED);
      }, 3000);
    }
  });
  
  socket.on('move', (data) => {
    const player = gameState.players.get(socket.id);
    if (!player || !player.alive) return;
    
    const { direction } = data;
    
    // Prevent moving in opposite direction
    if (player.direction.x === -direction.x && player.direction.y === -direction.y) {
      return;
    }
    
    player.nextDirection = direction;
  });
  
  socket.on('pauseGame', () => {
    if (gameState.gameStatus === 'playing') {
      gameState.gameStatus = 'paused';
      if (gameState.gameInterval) {
        clearInterval(gameState.gameInterval);
        gameState.gameInterval = null;
      }
      io.emit('gamePaused', { playerName: gameState.players.get(socket.id)?.name });
    }
  });
  
  socket.on('resumeGame', () => {
    if (gameState.gameStatus === 'paused') {
      gameState.gameStatus = 'playing';
      // Restart game loop
      gameState.gameInterval = setInterval(() => {
        if (gameState.gameStatus !== 'playing') {
          clearInterval(gameState.gameInterval);
          gameState.gameInterval = null;
          return;
        }
        gameLoop();
      }, GAME_SPEED);
      io.emit('gameResumed', { playerName: gameState.players.get(socket.id)?.name });
    }
  });
  
  socket.on('quitGame', () => {
    const player = gameState.players.get(socket.id);
    if (player) {
      io.emit('playerQuit', { playerName: player.name });
      gameState.players.delete(socket.id);
      
      if (gameState.players.size === 0) {
        gameState.gameStatus = 'waiting';
        gameState.gameTimer = 0;
        if (gameState.gameInterval) {
          clearInterval(gameState.gameInterval);
          gameState.gameInterval = null;
        }
      }
    }
  });

  socket.on('requestRestart', () => {
    const player = gameState.players.get(socket.id);
    if (!player) return;
    
    // Add vote for restart
    gameState.restartVotes.set(socket.id, true);
    
    const votesNeeded = Math.ceil(gameState.players.size / 2); // Majority vote
    const currentVotes = gameState.restartVotes.size;
    
    io.emit('restartVoteUpdate', {
      requestedBy: player.name,
      votesNeeded: votesNeeded,
      currentVotes: currentVotes,
      voters: Array.from(gameState.restartVotes.keys()).map(id => gameState.players.get(id)?.name).filter(Boolean)
    });
    
    // Check if majority reached
    if (currentVotes >= votesNeeded) {
      performGameRestart();
    }
  });

  socket.on('cancelRestartVote', () => {
    gameState.restartVotes.delete(socket.id);
    io.emit('restartVoteCancelled');
  });

  function performGameRestart() {
    // Reset game state for new game
    gameState.gameStatus = 'waiting';
    gameState.gameTimer = 0;
    gameState.food = [];
    gameState.powerUps = [];
    gameState.restartVotes.clear();
    
    if (gameState.gameInterval) {
      clearInterval(gameState.gameInterval);
      gameState.gameInterval = null;
    }
    
    // Reset all players
    for (let [playerId, player] of gameState.players) {
      player.alive = true;
      player.score = 0;
      player.snake = [{ x: Math.floor(Math.random() * gameState.boardSize.width), y: Math.floor(Math.random() * gameState.boardSize.height) }];
      player.direction = { x: 1, y: 0 };
      player.nextDirection = { x: 1, y: 0 };
      player.invincible = false;
      player.invincibleUntil = 0;
    }
    
    io.emit('gameReset');
    io.emit('gameMessage', { message: 'Game restarted by majority vote!', type: 'success' });
  }
  
  socket.on('disconnect', () => {
    const player = gameState.players.get(socket.id);
    if (player) {
      io.emit('playerLeft', { playerName: player.name });
      gameState.players.delete(socket.id);
      
      if (gameState.players.size === 0) {
        gameState.gameStatus = 'waiting';
        gameState.gameTimer = 0;
      }
    }
    console.log('Player disconnected:', socket.id);
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`Game accessible at http://localhost:${PORT}`);
});

