import React, { useEffect, useMemo, useRef } from 'react';

const MAX_SEGMENTS_VISIBLE = 60; // cap visible tail to keep DOM light

const GameBoard = ({ gameState }) => {
  const boardRef = useRef(null);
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

  // Render/update elements
  useEffect(() => {
    if (!boardRef.current || !gameState) return;

    const { width, height } = boardDimensions;
    const rect = boardRef.current.getBoundingClientRect();
    const cellW = rect.width / width;
    const cellH = rect.height / height;

    const { segmentsLayer, foodLayer, powerUpLayer, playerSegments } = layersRef.current;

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

  return <div ref={boardRef} className="game-board"></div>;
};

export default GameBoard;
