import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useGame } from '../context/GameContext';

const MAX_SEGMENTS_VISIBLE = 60; // cap visible tail to keep DOM light

const GameBoard = ({ gameState, playerId }) => {
  const { state } = useGame();
  const boardRef = useRef(null);
  const [feedbackElements, setFeedbackElements] = useState([]);
  const layersRef = useRef({
    segmentsLayer: null,
    foodLayer: null,
    powerUpLayer: null,
    playerSegments: new Map(), // playerId -> Array<HTMLElement>
    foodItems: [],
    powerUpItems: []
  });

  const boardDimensions = useMemo(() => ({
    width: gameState?.boardSize?.width || 40,
    height: gameState?.boardSize?.height || 30
  }), [gameState?.boardSize]);

  // Track previous scores to detect changes
  const prevScores = useRef(new Map());
  const latestGameStateRef = useRef(null);
  latestGameStateRef.current = gameState;

  // Function to show visual feedback
  const showFeedback = (type, text, x, y) => {
    const feedbackId = Date.now() + Math.random();
    const newFeedback = {
      id: feedbackId,
      type,
      text,
      x,
      y
    };
    
    setFeedbackElements(prev => [...prev, newFeedback]);
    
    // Remove feedback after animation
    setTimeout(() => {
      setFeedbackElements(prev => prev.filter(f => f.id !== feedbackId));
    }, 1500);
  };

  // Listen for server-sent feedback events
  useEffect(() => {
    if (!state.socket) return;

    const handleScoreFeedback = (data) => {
      if (data.playerId === playerId && boardRef.current) {
        const rect = boardRef.current.getBoundingClientRect();
        const { width, height } = boardDimensions;
        const cellW = rect.width / width;
        const cellH = rect.height / height;
        
        const x = data.x * cellW + cellW / 2;
        const y = data.y * cellH + cellH / 2;
        showFeedback('score', `+${data.points}`, x, y);
      }
    };

    const handlePowerupFeedback = (data) => {
      if (data.playerId === playerId && boardRef.current) {
        const rect = boardRef.current.getBoundingClientRect();
        const { width, height } = boardDimensions;
        const cellW = rect.width / width;
        const cellH = rect.height / height;
        
        const x = data.x * cellW + cellW / 2;
        const y = data.y * cellH + cellH / 2;
        const powerupNames = {
          speed: 'Speed Boost!',
          slow: 'Slow Effect!',
          invincible: 'Invincible!',
          double: 'Double Points!'
        };
        showFeedback('powerup', powerupNames[data.type] || 'Power-up!', x, y);
      }
    };

    state.socket.on('scoreFeedback', handleScoreFeedback);
    state.socket.on('powerupFeedback', handlePowerupFeedback);

    return () => {
      state.socket.off('scoreFeedback', handleScoreFeedback);
      state.socket.off('powerupFeedback', handlePowerupFeedback);
    };
  }, [state.socket, playerId, boardDimensions]);

  // Create overlay layers once
  useEffect(() => {
    if (!boardRef.current) return;

    const board = boardRef.current;
    board.innerHTML = '';

    const segmentsLayer = document.createElement('div');
    segmentsLayer.style.position = 'absolute';
    segmentsLayer.style.top = '0';
    segmentsLayer.style.left = '0';
    segmentsLayer.style.width = '100%';
    segmentsLayer.style.height = '100%';
    segmentsLayer.style.pointerEvents = 'none';

    const foodLayer = document.createElement('div');
    foodLayer.style.position = 'absolute';
    foodLayer.style.top = '0';
    foodLayer.style.left = '0';
    foodLayer.style.width = '100%';
    foodLayer.style.height = '100%';
    foodLayer.style.pointerEvents = 'none';

    const powerUpLayer = document.createElement('div');
    powerUpLayer.style.position = 'absolute';
    powerUpLayer.style.top = '0';
    powerUpLayer.style.left = '0';
    powerUpLayer.style.width = '100%';
    powerUpLayer.style.height = '100%';
    powerUpLayer.style.pointerEvents = 'none';

    board.appendChild(segmentsLayer);
    board.appendChild(foodLayer);
    board.appendChild(powerUpLayer);

    layersRef.current = {
      segmentsLayer,
      foodLayer,
      powerUpLayer,
      playerSegments: new Map(),
      foodItems: [],
      powerUpItems: []
    };
  }, []);

  // Resize handling via ResizeObserver (DOM-based, no canvas)
  useEffect(() => {
    if (!boardRef.current) return;

    const renderOnResize = () => {
      if (!boardRef.current || !latestGameStateRef.current) return;
      const gs = latestGameStateRef.current;
      const { width, height } = boardDimensions;
      const rect = boardRef.current.getBoundingClientRect();
      const cellW = rect.width / width;
      const cellH = rect.height / height;

      const { segmentsLayer, foodLayer, powerUpLayer, playerSegments } = layersRef.current;

      // Update players from logical positions
      const seenPlayers = new Set();
      gs.players?.forEach(player => {
        if (!player.alive) return;
        seenPlayers.add(player.id);
        const desiredCount = Math.min(player.snake.length, MAX_SEGMENTS_VISIBLE);
        let segList = playerSegments.get(player.id);
        if (!segList) {
          segList = [];
          playerSegments.set(player.id, segList);
        }
        // Ensure pool size
        while (segList.length < desiredCount) {
          const el = document.createElement('div');
          el.className = 'smooth-snake';
          el.style.position = 'absolute';
          segmentsLayer.appendChild(el);
          segList.push(el);
        }
        while (segList.length > desiredCount) {
          const el = segList.pop();
          if (el && el.parentNode) el.parentNode.removeChild(el);
        }
        // Position
        for (let i = 0; i < desiredCount; i++) {
          const segment = player.snake[i];
          const el = segList[i];
          if (!segment || !el) continue;
          el.style.width = `${cellW}px`;
          el.style.height = `${cellH}px`;
          el.style.willChange = 'transform';
          el.style.transition = 'none';
          el.style.zIndex = '100';
          el.style.backgroundColor = player.color;
          el.style.borderRadius = i === 0 ? '50%' : '3px';
          el.style.opacity = i === 0 ? '1' : '0.6';
          const x = segment.x * cellW;
          const y = segment.y * cellH;
          el.style.transform = `translate(${x}px, ${y}px)`;
        }
      });
      // Cleanup missing players
      Array.from(playerSegments.keys()).forEach(pid => {
        if (!seenPlayers.has(pid)) {
          const arr = playerSegments.get(pid) || [];
          arr.forEach(el => { if (el && el.parentNode) el.parentNode.removeChild(el); });
          playerSegments.delete(pid);
        }
      });

      // Rebuild food
      foodLayer.innerHTML = '';
      gs.food?.forEach(food => {
        const el = document.createElement('div');
        el.className = 'smooth-food';
        el.style.position = 'absolute';
        el.style.width = `${cellW}px`;
        el.style.height = `${cellH}px`;
        el.style.borderRadius = '50%';
        el.style.backgroundColor = '#e74c3c';
        el.style.transform = `translate(${food.x * cellW}px, ${food.y * cellH}px)`;
        el.style.zIndex = '50';
        foodLayer.appendChild(el);
      });

      // Rebuild powerups
      powerUpLayer.innerHTML = '';
      const colors = { speed: '#f39c12', slow: '#95a5a6', invincible: '#e67e22', double: '#f1c40f' };
      gs.powerUps?.forEach(powerUp => {
        const el = document.createElement('div');
        el.className = `smooth-powerup ${powerUp.type}`;
        el.style.position = 'absolute';
        el.style.width = `${cellW}px`;
        el.style.height = `${cellH}px`;
        el.style.borderRadius = '50%';
        el.style.backgroundColor = colors[powerUp.type] || '#1abc9c';
        el.style.transform = `translate(${powerUp.x * cellW}px, ${powerUp.y * cellH}px)`;
        el.style.zIndex = '60';
        powerUpLayer.appendChild(el);
      });
    };

    const observer = new ResizeObserver(() => {
      renderOnResize();
    });
    observer.observe(boardRef.current);

    // Fallback for environments without ResizeObserver
    const onWinResize = () => renderOnResize();
    window.addEventListener('resize', onWinResize);

    return () => {
      observer.disconnect();
      window.removeEventListener('resize', onWinResize);
    };
  }, [boardDimensions]);

  // Render/update elements
  useEffect(() => {
    if (!boardRef.current || !gameState) return;

    const { width, height } = boardDimensions;
    const rect = boardRef.current.getBoundingClientRect();
    const cellW = rect.width / width;
    const cellH = rect.height / height;

    const { segmentsLayer, foodLayer, powerUpLayer, playerSegments } = layersRef.current;

    // Check for score changes and show feedback
    gameState.players?.forEach(player => {
      const prevScore = prevScores.current.get(player.id) || 0;
      if (player.score > prevScore && player.id === playerId) {
        // Show score increase feedback at player's head position
        const head = player.snake[0];
        if (head) {
          const x = head.x * cellW + cellW / 2;
          const y = head.y * cellH + cellH / 2;
          showFeedback('score', `+${player.score - prevScore}`, x, y);
        }
      }
      prevScores.current.set(player.id, player.score);
    });

    // Update players (reuse per-player segment elements)
    const seenPlayers = new Set();
    gameState.players?.forEach(player => {
      if (!player.alive) return;
      seenPlayers.add(player.id);

      const desiredCount = Math.min(player.snake.length, MAX_SEGMENTS_VISIBLE);
      let segList = playerSegments.get(player.id);
      if (!segList) {
        segList = [];
        playerSegments.set(player.id, segList);
      }

      // Grow pool if needed
      while (segList.length < desiredCount) {
        const el = document.createElement('div');
        el.className = 'smooth-snake';
        el.style.position = 'absolute';
        el.style.width = `${cellW}px`;
        el.style.height = `${cellH}px`;
        el.style.willChange = 'transform';
        el.style.transition = 'none';
        el.style.zIndex = '100';
        segmentsLayer.appendChild(el);
        segList.push(el);
      }

      // Shrink pool if too many
      while (segList.length > desiredCount) {
        const el = segList.pop();
        if (el && el.parentNode) el.parentNode.removeChild(el);
      }

      // Position segments (head is index 0)
      for (let i = 0; i < desiredCount; i++) {
        const segment = player.snake[i];
        const el = segList[i];
        if (!segment || !el) continue;
        el.style.backgroundColor = player.color;
        el.style.borderRadius = i === 0 ? '50%' : '3px';
        el.style.opacity = i === 0 ? '1' : '0.6';
        el.style.boxShadow = 'none';
        el.style.animation = 'none';
        const x = segment.x * cellW;
        const y = segment.y * cellH;
        el.style.transform = `translate(${x}px, ${y}px)`;
      }
    });

    // Cleanup segments for players no longer present
    Array.from(playerSegments.keys()).forEach(pid => {
      if (!seenPlayers.has(pid)) {
        const arr = playerSegments.get(pid) || [];
        arr.forEach(el => { if (el && el.parentNode) el.parentNode.removeChild(el); });
        playerSegments.delete(pid);
      }
    });

    // Update food
    foodLayer.innerHTML = '';
    gameState.food?.forEach(food => {
      const el = document.createElement('div');
      el.className = 'smooth-food';
      el.style.position = 'absolute';
      el.style.width = `${cellW}px`;
      el.style.height = `${cellH}px`;
      el.style.borderRadius = '50%';
      el.style.backgroundColor = '#e74c3c';
      el.style.boxShadow = 'none';
      el.style.animation = 'none';
      el.style.transform = `translate(${food.x * cellW}px, ${food.y * cellH}px)`;
      el.style.zIndex = '50';
      foodLayer.appendChild(el);
    });

    // Update power-ups
    powerUpLayer.innerHTML = '';
    const colors = { speed: '#f39c12', slow: '#95a5a6', invincible: '#e67e22', double: '#f1c40f' };
    gameState.powerUps?.forEach(powerUp => {
      const el = document.createElement('div');
      el.className = `smooth-powerup ${powerUp.type}`;
      el.style.position = 'absolute';
      el.style.width = `${cellW}px`;
      el.style.height = `${cellH}px`;
      el.style.borderRadius = '50%';
      el.style.backgroundColor = colors[powerUp.type] || '#1abc9c';
      el.style.boxShadow = 'none';
      el.style.animation = 'none';
      el.style.transform = `translate(${powerUp.x * cellW}px, ${powerUp.y * cellH}px)`;
      el.style.zIndex = '60';
      powerUpLayer.appendChild(el);
    });
  }, [gameState, boardDimensions]);

  return (
    <div ref={boardRef} className="game-board">
      {/* Visual feedback elements */}
      {feedbackElements.map(feedback => (
        <div
          key={feedback.id}
          className={feedback.type === 'score' ? 'score-change' : 'powerup-feedback'}
          style={{
            left: feedback.x,
            top: feedback.y,
            transform: 'translate(-50%, -50%)'
          }}
        >
          {feedback.text}
        </div>
      ))}
    </div>
  );
};

export default GameBoard;
