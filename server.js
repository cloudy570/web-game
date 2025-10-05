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
  },
  pingTimeout: 60000, // 60 seconds
  pingInterval: 25000, // 25 seconds
  transports: ['websocket', 'polling']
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
  gameDuration: 300, // 5 minutes in seconds (countdown from this value)
  boardSize: { width: 40, height: 30 },
  food: [],
  powerUps: [],
  gameInterval: null,
  restartVotes: new Map(), // Track restart votes
  leaderId: null, // Track the game leader
  pendingEnd: false // Prevent multiple end triggers and allow delayed finish
};

// Game constants
const GAME_SPEED = 100; // milliseconds between moves (optimized for 60 FPS)
const FOOD_COUNT = 20;
const POWERUP_COUNT = 3;
let lastTimerUpdate = 0; // Track when timer was last updated
let lastStateUpdate = 0; // Track when game state was last sent to clients
let playerMoveTimers = new Map(); // Individual timers for each player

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
  const colors = ['#e74c3c', '#9b59b6', '#3498db', '#2ecc71'];
  const color = colors[gameState.players.size % colors.length];
  
  return {
    id: playerId,
    name: name,
    snake: [{ x: position.x, y: position.y }],
    direction: { x: 1, y: 0 },
    nextDirection: { x: 1, y: 0 },
    inputBuffer: null, // For input buffering - stores one buffered input
    hasInputThisTick: false, // Track if player has input this tick
    score: 0,
    color: color,
    alive: true,
    speed: 1,
    invincible: false,
    invincibleUntil: 0,
    paused: false, // Local pause state
    pauseUntil: 0, // When pause ends
    hasPaused: false, // Track if player has used their one pause
    pauseInvulnerable: false // Temporary invulnerability during pause
  };
}

// Start individual timer for a player
function startPlayerTimer(playerId) {
  const player = gameState.players.get(playerId);
  if (!player) return;
  
  // Clear existing timer if any
  if (playerMoveTimers.has(playerId)) {
    clearInterval(playerMoveTimers.get(playerId));
  }
  
  // Calculate move interval based on player speed
  // Speed 0.5 = 200ms (slow), Speed 1.0 = 100ms (normal), Speed 1.5 = 67ms (fast)
  const moveInterval = Math.max(50, Math.min(300, GAME_SPEED / player.speed));
  
  const timer = setInterval(() => {
    if (gameState.gameStatus !== 'playing' || gameState.pendingEnd) {
      clearInterval(timer);
      playerMoveTimers.delete(playerId);
      return;
    }
    movePlayer(playerId);
  }, moveInterval);
  
  playerMoveTimers.set(playerId, timer);
  console.log(`⏱️ Started timer for ${player.name} with ${moveInterval}ms interval (speed: ${player.speed})`);
}

// Stop individual timer for a player
function stopPlayerTimer(playerId) {
  if (playerMoveTimers.has(playerId)) {
    clearInterval(playerMoveTimers.get(playerId));
    playerMoveTimers.delete(playerId);
    console.log(`⏹️ Stopped timer for player ${playerId}`);
  }
}

// Update player timer when speed changes
function updatePlayerTimer(playerId) {
  const player = gameState.players.get(playerId);
  if (!player || !player.alive) return;
  
  // Restart timer with new speed
  startPlayerTimer(playerId);
}

function movePlayer(playerId) {
  const player = gameState.players.get(playerId);
  if (!player || !player.alive) return;
  
  const now = Date.now();
  
  // Handle pause state
  if (player.paused && now > player.pauseUntil) {
    // Pause ended
    player.paused = false;
    player.pauseInvulnerable = false;
    player.pauseUntil = 0;
    io.emit('playerReturned', { playerName: player.name });
    console.log(`🔄 ${player.name} has returned from pause`);
  }
  
  // Skip movement if player is paused
  if (player.paused) {
    return;
  }
  
  // Update power-up effects
  if (player.invincible && now > player.invincibleUntil) {
    player.invincible = false;
  }

  // Apply buffered input if available
  if (player.inputBuffer) {
    player.nextDirection = player.inputBuffer;
    player.inputBuffer = null;
  }
  player.hasInputThisTick = false;
  
  // Update direction
  player.direction = { ...player.nextDirection };
  
  // Move snake head
  const head = { ...player.snake[0] };
  const originalX = head.x;
  const originalY = head.y;
  head.x += player.direction.x;
  head.y += player.direction.y;
  
  // Movement debug log removed for performance
  
  // Check wall collision - perform bounce
  if (head.x < 0 || head.x >= gameState.boardSize.width || 
      head.y < 0 || head.y >= gameState.boardSize.height) {
    // Bounce logic - reverse direction and move back one step
    if (head.x < 0) {
      head.x = 0;
      player.direction.x = 1;
      player.nextDirection.x = 1;
    } else if (head.x >= gameState.boardSize.width) {
      head.x = gameState.boardSize.width - 1;
      player.direction.x = -1;
      player.nextDirection.x = -1;
    }
    
    if (head.y < 0) {
      head.y = 0;
      player.direction.y = 1;
      player.nextDirection.y = 1;
    } else if (head.y >= gameState.boardSize.height) {
      head.y = gameState.boardSize.height - 1;
      player.direction.y = -1;
      player.nextDirection.y = -1;
    }
  }
  
  // Self collision removed for more casual gameplay
  // Players can now pass through their own body without dying

  // Check collision with other players - kill colliding player(s), don't end game yet
  if (!player.invincible && !player.pauseInvulnerable) {
    for (let [otherId, otherPlayer] of gameState.players) {
      if (otherId !== playerId && otherPlayer.alive) {
        // Check head-on collision (both heads at same position)
        const otherHead = otherPlayer.snake[0];
        if (head.x === otherHead.x && head.y === otherHead.y) {
          console.log(`💥 Head-on collision: ${player.name} vs ${otherPlayer.name} - both die`);
          // Emit collision sound for both players
          io.emit('playSound', { sound: 'collision', playerId: playerId });
          io.emit('playSound', { sound: 'collision', playerId: otherId });
          killPlayer(playerId);
          killPlayer(otherId);
          return; // Stop processing this player's move
        }

        // Check collision with other player's body (skip head since we checked that above)
        for (let i = 1; i < otherPlayer.snake.length; i++) {
          const segment = otherPlayer.snake[i];
          if (head.x === segment.x && head.y === segment.y) {
            console.log(`💥 ${player.name} collided with ${otherPlayer.name}'s body - ${player.name} dies`);
            // Emit collision sound before killing player
            io.emit('playSound', { sound: 'collision', playerId: playerId });
            killPlayer(playerId);
            return; // Stop processing this player's move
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
    // Emit sound event for eating food
    io.emit('playSound', { sound: 'eat', playerId: playerId });
    // Emit visual feedback event
    io.emit('scoreFeedback', { playerId: playerId, points: 10, x: head.x, y: head.y });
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
    // Emit sound event for collecting power-up
    io.emit('playSound', { sound: 'powerup', playerId: playerId });
    // Emit visual feedback event for power-up
    io.emit('powerupFeedback', { playerId: playerId, type: powerUp.type, x: head.x, y: head.y });
  }
  
}

function applyPowerUp(playerId, type) {
  const player = gameState.players.get(playerId);
  if (!player) return;
  
  switch (type) {
    case 'speed':
      // Speed boost: increase speed multiplier (faster movement)
      player.speed = Math.min(2.0, player.speed + 0.5);
      console.log(`🚀 ${player.name} got speed boost! New speed: ${player.speed}`);
      updatePlayerTimer(playerId); // Update timer with new speed
      break;
    case 'slow':
      // Slow effect: decrease speed multiplier (slower movement)
      player.speed = Math.max(0.3, player.speed - 0.4);
      console.log(`🐌 ${player.name} got slowed down! New speed: ${player.speed}`);
      updatePlayerTimer(playerId); // Update timer with new speed
      break;
    case 'invincible':
      player.invincible = true;
      player.invincibleUntil = Date.now() + 5000; // 5 seconds
      console.log(`🛡️ ${player.name} is now invincible for 5 seconds!`);
      break;
    case 'double':
      player.score += 20;
      console.log(`💰 ${player.name} got double points! +20 points`);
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

function determineWinner() {
  const alivePlayers = Array.from(gameState.players.values()).filter(p => p.alive);
  
  if (alivePlayers.length === 1) {
    return alivePlayers[0];
  }
  
  // Find player with highest score
  let winner = null;
  let highestScore = -1;
  gameState.players.forEach(player => {
    if (player.score > highestScore) {
      highestScore = player.score;
      winner = player;
    }
  });
  
  return winner;
}

function checkGameEnd() {
  if (gameState.pendingEnd) return false;
  
  const alivePlayers = Array.from(gameState.players.values()).filter(p => p.alive);
  console.log(`👥 Alive players: ${alivePlayers.length}/${gameState.players.size}`);
  
  if (alivePlayers.length <= 1 || gameState.gameTimer <= 0) {
    gameState.pendingEnd = true;
    gameState.gameStatus = 'finished';
    const winner = determineWinner();
    io.emit('gameEnd', { winner });
    return true;
  }
  
  return false;
}

function gameLoop() {
  if (gameState.gameStatus !== 'playing' || gameState.pendingEnd) return;
  
  const now = Date.now();
  
  // Update timer only once per second (not every game loop)
  if (now - lastTimerUpdate >= 1000) {
    gameState.gameTimer--;
    lastTimerUpdate = now;
    console.log(`⏰ Timer: ${gameState.gameTimer} seconds remaining`);
  }
  
  // Check game end conditions
  if (checkGameEnd()) {
    console.log('🏁 Game ended!');
    return;
  }
  
  // Send game state to clients at ~60 FPS (every ~16ms) for lowest latency
  if (now - lastStateUpdate >= 16) {
    io.emit('gameState', {
      players: Array.from(gameState.players.values()),
      food: gameState.food,
      powerUps: gameState.powerUps,
      gameTimer: gameState.gameTimer,
      gameStatus: gameState.gameStatus,
      leaderId: gameState.leaderId
    });
    lastStateUpdate = now;
  }
}

// Connection tracking for debugging
const connectionStats = {
  totalConnections: 0,
  activeConnections: 0,
  disconnections: 0,
  reconnections: 0
};

// Socket.io connection handling
io.on('connection', (socket) => {
  connectionStats.totalConnections++;
  connectionStats.activeConnections++;
  console.log(`🔌 Player connected: ${socket.id} (Total: ${connectionStats.totalConnections}, Active: ${connectionStats.activeConnections})`);
  
  // Track connection time for debugging
  socket.connectedAt = Date.now();
  socket.lastPing = Date.now();
  
  // Handle ping/pong for connection health monitoring
  socket.on('ping', () => {
    socket.lastPing = Date.now();
    socket.emit('pong');
    console.log(`🏓 Ping received from ${socket.id}, connection healthy`);
  });
  
  // Enhanced logging for all socket events
  const originalEmit = socket.emit;
  socket.emit = function(event, ...args) {
    console.log(`📤 Emitting ${event} to ${socket.id}:`, args.length > 0 ? args[0] : 'no data');
    return originalEmit.apply(this, [event, ...args]);
  };
  
  socket.on('joinGame', (data) => {
    console.log('🎮 Received joinGame request from:', socket.id, 'with data:', data);
    const { name } = data;
    
    if (!name || name.trim() === '') {
      console.log('❌ Invalid name provided');
      socket.emit('joinError', { message: 'Please provide a valid name' });
      return;
    }
    
    // Trim whitespace and validate name length
    const trimmedName = name.trim();
    if (trimmedName.length < 1 || trimmedName.length > 20) {
      console.log('❌ Name length invalid:', trimmedName.length);
      socket.emit('joinError', { message: 'Name must be 1-20 characters long' });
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
    
    // Check for duplicate names (case-insensitive)
    const existingNames = Array.from(gameState.players.values()).map(p => p.name.toLowerCase());
    if (existingNames.includes(trimmedName.toLowerCase())) {
      console.log('❌ Name already taken:', trimmedName);
      socket.emit('joinError', { message: 'Name already taken' });
      return;
    }
    
    console.log('✅ Creating player:', trimmedName);
    const player = createPlayer(socket.id, trimmedName);
    gameState.players.set(socket.id, player);
    
    // Assign first player as leader
    if (gameState.players.size === 1) {
      gameState.leaderId = socket.id;
      player.isLeader = true;
      console.log('👑 Assigned', name, 'as game leader');
    }
    
    console.log('📤 Sending joinedGame event to player');
    socket.emit('joinedGame', { playerId: socket.id, player, isLeader: player.isLeader || false });
    
    console.log('📤 Broadcasting playerJoined event');
    io.emit('playerJoined', { 
      playerId: socket.id, 
      name: player.name,
      playerCount: gameState.players.size,
      isLeader: player.isLeader || false
    });
    
    // Send current game state to all players
    console.log('📤 Broadcasting gameState');
    io.emit('gameState', {
      players: Array.from(gameState.players.values()),
      food: gameState.food || [],
      powerUps: gameState.powerUps || [],
      gameTimer: gameState.gameTimer,
      gameStatus: gameState.gameStatus,
      boardSize: gameState.boardSize,
      leaderId: gameState.leaderId
    });
  });
  
  socket.on('startGame', () => {
    // Only leader can start the game
    if (socket.id !== gameState.leaderId) {
      socket.emit('startError', { message: 'Only the game leader can start the game' });
      return;
    }
    if (gameState.players.size < 2) {
      socket.emit('startError', { message: 'Need at least 2 players to start' });
      return;
    }
    
    if (gameState.gameStatus === 'waiting') {
      gameState.gameStatus = 'playing';
      gameState.gameTimer = gameState.gameDuration; // Start countdown from 5 minutes
      lastTimerUpdate = Date.now(); // Initialize timer tracking
      lastStateUpdate = Date.now(); // Initialize state update tracking
      gameState.pendingEnd = false;
      initializeGameBoard();
      
      // Reset all players to alive state
      console.log('🎮 Starting game with', gameState.players.size, 'players');
      // Clear all existing player timers
      for (let [playerId] of playerMoveTimers) {
        stopPlayerTimer(playerId);
      }
      playerMoveTimers.clear();
      
      for (let [playerId, player] of gameState.players) {
        player.alive = true;
        // Use getRandomPosition to ensure no collisions
        const position = getRandomPosition();
        player.snake = [{ x: position.x, y: position.y }];
        player.direction = { x: 1, y: 0 };
        player.nextDirection = { x: 1, y: 0 };
        player.inputBuffer = null;
        player.hasInputThisTick = false;
        player.score = 0;
        player.speed = 1; // Reset speed to default
        player.invincible = false;
        player.invincibleUntil = 0;
        player.paused = false;
        player.pauseUntil = 0;
        player.hasPaused = false;
        player.pauseInvulnerable = false;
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
        
        // Start individual timers for each player
        for (let [playerId, player] of gameState.players) {
          if (player.alive) {
            startPlayerTimer(playerId);
          }
        }
        
        // Start game loop for timer and state updates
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
    if (!player || !player.alive || player.paused) return;
    
    const { direction } = data;
    
    // Prevent moving in opposite direction
    if (player.direction.x === -direction.x && player.direction.y === -direction.y) {
      return;
    }
    
    if (player.hasInputThisTick) {
      // Player already has input this tick
      if (player.inputBuffer) {
        // Already have a buffered input, ignore this one (third+ input)
        return;
      }
      // Store second input in buffer
      player.inputBuffer = direction;
      return;
    }

    // First input - apply immediately
    player.hasInputThisTick = true;
    player.nextDirection = direction;
  });

  socket.on('requestLocalPause', () => {
    const player = gameState.players.get(socket.id);
    if (!player || !player.alive || player.hasPaused || player.paused) {
      socket.emit('localPauseError', { message: 'Cannot pause at this time' });
      return;
    }

    // Start local pause with 10-second duration
    const now = Date.now();
    player.paused = true;
    player.pauseUntil = now + 10000; // 10 seconds
    player.hasPaused = true;
    player.pauseInvulnerable = true;
    
    console.log(`⏸️ ${player.name} is taking a short break (10s)`);
    io.emit('playerPaused', { playerName: player.name, duration: 10 });
    
    // Send confirmation to the requesting player
    socket.emit('localPauseStarted', { duration: 10 });
  });
  
  socket.on('pauseGame', () => {
    if (gameState.gameStatus === 'playing') {
      gameState.gameStatus = 'paused';
      if (gameState.gameInterval) {
        clearInterval(gameState.gameInterval);
        gameState.gameInterval = null;
      }
      const playerName = gameState.players.get(socket.id)?.name;
      io.emit('gamePaused', { playerName });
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
      const playerName = gameState.players.get(socket.id)?.name;
      io.emit('gameResumed', { playerName });
    }
  });
  
  socket.on('quitGame', () => {
    const player = gameState.players.get(socket.id);
    if (player) {
      // Stop player timer
      stopPlayerTimer(socket.id);
      
      io.emit('playerQuit', { playerName: player.name });
      gameState.players.delete(socket.id);
      
      // If leader disconnected, assign new leader
      if (socket.id === gameState.leaderId && gameState.players.size > 0) {
        const newLeaderId = gameState.players.keys().next().value;
        const newLeader = gameState.players.get(newLeaderId);
        gameState.leaderId = newLeaderId;
        newLeader.isLeader = true;
        console.log('👑 Reassigned', newLeader.name, 'as new game leader');
        io.emit('leaderChanged', { newLeaderId, newLeaderName: newLeader.name });
      }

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

    // Fix: With 2 players require both votes (2/2), with 3+ require majority
    const votesNeeded = gameState.players.size === 2
      ? 2
      : Math.ceil(gameState.players.size / 2);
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

  // Leader-only: start a fresh game after game over
  socket.on('playAgain', () => {
    console.log('🎮 Received playAgain request from:', socket.id);
    console.log('🎮 Current game status:', gameState.gameStatus);
    console.log('🎮 Current leader ID:', gameState.leaderId);
    console.log('🎮 Requesting player ID:', socket.id);
    
    // Only leader can start a new game
    if (socket.id !== gameState.leaderId) {
      console.log('❌ Non-leader tried to play again');
      socket.emit('startError', { message: 'Only the game leader can start a new game' });
      return;
    }
    
    if (gameState.gameStatus === 'finished') {
      console.log('✅ Starting new game from finished state');
      // Reset game state for new game
      gameState.gameStatus = 'playing';
      gameState.gameTimer = gameState.gameDuration; // Start countdown from 5 minutes
      lastTimerUpdate = Date.now(); // Initialize timer tracking
      lastStateUpdate = Date.now(); // Initialize state update tracking
      gameState.food = [];
      gameState.powerUps = [];
      gameState.restartVotes.clear();
      gameState.pendingEnd = false;
      
      if (gameState.gameInterval) {
        clearInterval(gameState.gameInterval);
        gameState.gameInterval = null;
      }
      
      // Initialize new game board
      initializeGameBoard();
      
      // Reset all players with new positions
      // Clear all existing player timers
      for (let [playerId] of playerMoveTimers) {
        stopPlayerTimer(playerId);
      }
      playerMoveTimers.clear();
      
      for (let [playerId, player] of gameState.players) {
        player.alive = true;
        player.score = 0;
        player.speed = 1; // Reset speed to default
        player.invincible = false;
        player.invincibleUntil = 0;
        // Give players new random positions
        const position = getRandomPosition();
        player.snake = [{ x: position.x, y: position.y }];
        player.direction = { x: 1, y: 0 };
        player.nextDirection = { x: 1, y: 0 };
        player.inputBuffer = null;
        player.hasInputThisTick = false;
        player.paused = false;
        player.pauseUntil = 0;
        player.hasPaused = false;
        player.pauseInvulnerable = false;
        console.log(`📍 Player ${player.name} respawned at (${position.x}, ${position.y})`);
      }
      
      // Start new game immediately
      io.emit('playAgainStarted');
      io.emit('gameStarted');
      
      // Start individual timers for each player
      for (let [playerId, player] of gameState.players) {
        if (player.alive) {
          startPlayerTimer(playerId);
        }
      }
      
      // Start game loop for timer and state updates
      gameState.gameInterval = setInterval(() => {
        if (gameState.gameStatus !== 'playing') {
          clearInterval(gameState.gameInterval);
          gameState.gameInterval = null;
          return;
        }
        gameLoop();
      }, GAME_SPEED);
    }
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
    // Clear all existing player timers
    for (let [playerId] of playerMoveTimers) {
      stopPlayerTimer(playerId);
    }
    playerMoveTimers.clear();
    
    for (let [playerId, player] of gameState.players) {
      player.alive = true;
      player.score = 0;
      player.speed = 1; // Reset speed to default
      player.snake = [{ x: Math.floor(Math.random() * gameState.boardSize.width), y: Math.floor(Math.random() * gameState.boardSize.height) }];
      player.direction = { x: 1, y: 0 };
      player.nextDirection = { x: 1, y: 0 };
      player.upcomingDirection = undefined;
      player.movedThisTick = false;
      player.invincible = false;
      player.invincibleUntil = 0;
      player.paused = false;
      player.pauseUntil = 0;
      player.hasPaused = false;
      player.pauseInvulnerable = false;
    }
    
    io.emit('gameReset');
    io.emit('gameMessage', { message: 'Game restarted by majority vote!', type: 'success' });
  }
  
  socket.on('disconnect', (reason) => {
    connectionStats.activeConnections--;
    connectionStats.disconnections++;
    const connectionDuration = Date.now() - socket.connectedAt;
    
    console.log(`🔌 Player disconnected: ${socket.id}, reason: ${reason}, duration: ${Math.round(connectionDuration/1000)}s`);
    console.log(`📊 Connection stats - Total: ${connectionStats.totalConnections}, Active: ${connectionStats.activeConnections}, Disconnected: ${connectionStats.disconnections}`);
    
    const player = gameState.players.get(socket.id);
    if (player) {
      // Stop player timer
      stopPlayerTimer(socket.id);
      
      console.log(`👤 Player ${player.name} left the game`);
      io.emit('playerLeft', { playerName: player.name });
      gameState.players.delete(socket.id);
      
      // If leader disconnected, assign new leader
      if (socket.id === gameState.leaderId && gameState.players.size > 0) {
        const newLeaderId = gameState.players.keys().next().value;
        const newLeader = gameState.players.get(newLeaderId);
        gameState.leaderId = newLeaderId;
        newLeader.isLeader = true;
        console.log('👑 Reassigned', newLeader.name, 'as new game leader');
        io.emit('leaderChanged', { newLeaderId, newLeaderName: newLeader.name });
      }

      if (gameState.players.size === 0) {
        gameState.gameStatus = 'waiting';
        gameState.gameTimer = 0;
        gameState.leaderId = null;
        console.log('🏁 All players left, resetting game to waiting state');
      }
    }
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`Game accessible at http://localhost:${PORT}`);
});

