import React, { useEffect, useRef } from 'react';

const GameBoard = ({ gameState }) => {
  const boardRef = useRef(null);

  useEffect(() => {
    if (!gameState || !boardRef.current) return;

    const board = boardRef.current;
    const boardWidth = gameState.boardSize?.width || 40;
    const boardHeight = gameState.boardSize?.height || 30;

    // Clear board
    board.innerHTML = '';

    // Update CSS grid
    board.style.gridTemplateColumns = `repeat(${boardWidth}, 1fr)`;
    board.style.gridTemplateRows = `repeat(${boardHeight}, 1fr)`;

    // Create cells
    for (let y = 0; y < boardHeight; y++) {
      for (let x = 0; x < boardWidth; x++) {
        const cell = document.createElement('div');
        cell.className = 'cell';
        cell.style.gridColumn = x + 1;
        cell.style.gridRow = y + 1;
        board.appendChild(cell);
      }
    }

    // Render snakes
    gameState.players?.forEach(player => {
      if (!player.alive) return;

      player.snake.forEach((segment, index) => {
        const cellIndex = segment.y * boardWidth + segment.x;
        const cell = board.children[cellIndex];
        if (cell) {
          cell.classList.add('snake');
          cell.style.backgroundColor = player.color;
          if (index === 0) {
            // Head
            cell.style.opacity = '1';
            cell.style.boxShadow = `0 0 10px ${player.color}`;
          } else {
            // Body
            cell.style.opacity = '0.8';
          }
        }
      });
    });

    // Render food
    gameState.food?.forEach(food => {
      const cellIndex = food.y * boardWidth + food.x;
      const cell = board.children[cellIndex];
      if (cell) {
        cell.classList.add('food');
      }
    });

    // Render power-ups
    gameState.powerUps?.forEach(powerUp => {
      const cellIndex = powerUp.y * boardWidth + powerUp.x;
      const cell = board.children[cellIndex];
      if (cell) {
        cell.classList.add('powerup', powerUp.type);
      }
    });
  }, [gameState]);

  return <div ref={boardRef} className="game-board"></div>;
};

export default GameBoard;

