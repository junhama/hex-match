'use strict';

/* ── Game Constants ── */
const BOARD_WIDTH = 8;
const BOARD_HEIGHT = 8;
const TILE_TYPES = 5; // number of different colors/symbols
const TILE_SIZE = 48; // px, will be used for positioning
const SCORE_PER_MATCH = 10;
const STAGE_GOALS = [500, 1200, 2000, 3000, 5000]; // score needed to clear each stage

/* ── Game State ── */
const state = {
  board: [], // 2D array [y][x] of tile type (0..TILE_TYPES-1)
  score: 0,
  stage: 1,
  moves: 0,
  isSwapping: false,
  isProcessing: false,
  selectedTile: null, // {x, y} of first clicked tile
  stageCleared: false
};

/* ── DOM Elements ── */
const scoreValue = document.getElementById('scoreValue');
const stageValue = document.getElementById('stageValue');
const movesValue = document.getElementById('movesValue');
const gameBoard = document.getElementById('gameBoard');
const retryBtn = document.getElementById('retryBtn');
const nextStageBtn = document.getElementById('nextStageBtn');
const toastEl = document.getElementById('toast');

/* ── Toast ── */
function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastEl._hide);
  toastEl._hide = setTimeout(() => toastEl.classList.remove('show'), 2000);
}

/* ── Initialize Board ── */
function initBoard() {
  state.board = [];
  for (let y = 0; y < BOARD_HEIGHT; y++) {
    const row = [];
    for (let x = 0; x < BOARD_WIDTH; x++) {
      // Random tile, but avoid initial matches
      let tile;
      do {
        tile = Math.floor(Math.random() * TILE_TYPES);
      } while (wouldCauseMatch(x, y, tile));
      row.push(tile);
    }
    state.board.push(row);
  }
}

/* ── Check if placing tile at (x,y) would cause a match ── */
function wouldCauseMatch(x, y, tileType) {
  // Check horizontal
  let leftSame = 0;
  for (let i = x - 1; i >= 0 && state.board[y][i] === tileType; i--) leftSame++;
  let rightSame = 0;
  for (let i = x + 1; i < BOARD_WIDTH && state.board[y][i] === tileType; i++) rightSame++;
  if (leftSame + 1 + rightSame >= 3) return true;

  // Check vertical (hex grid: vertical neighbors are same column, offset rows)
  let upSame = 0;
  for (let i = y - 1; i >= 0 && state.board[i][x] === tileType; i--) upSame++;
  let downSame = 0;
  for (let i = y + 1; i < BOARD_HEIGHT && state.board[i][x] === tileType; i++) downSame++;
  if (upSame + 1 + downSame >= 3) return true;

  // For hex grid, we also have diagonal-like neighbors, but we'll keep it simple for now
  return false;
}

/* ── Render Board ── */
function renderBoard() {
  gameBoard.innerHTML = '';
  // Set board dimensions (hex grid layout)
  const hexWidth = TILE_SIZE;
  const hexHeight = TILE_SIZE * 0.866; // approx for regular hex
  const boardWidth = (BOARD_WIDTH + 0.5) * hexWidth;
  const boardHeight = (BOARD_HEIGHT + 0.5) * hexHeight;
  gameBoard.style.width = `${boardWidth}px`;
  gameBoard.style.height = `${boardHeight}px`;
  gameBoard.style.position = 'relative';

  for (let y = 0; y < BOARD_HEIGHT; y++) {
    for (let x = 0; x < BOARD_WIDTH; x++) {
      const tileType = state.board[y][x];
      const hex = document.createElement('div');
      hex.className = 'hex';
      hex.dataset.x = x;
      hex.dataset.y = y;
      
      // Position for hex grid (odd row offset)
      const left = x * hexWidth + (y % 2) * (hexWidth / 2);
      const top = y * hexHeight * 0.75; // vertical spacing
      hex.style.left = `${left}px`;
      hex.style.top = `${top}px`;
      hex.style.width = `${hexWidth}px`;
      hex.style.height = `${hexHeight}px`;

      // Set symbol based on tile type
      const symbols = ['🔴', '🟢', '🔵', '🟡', '🟣'];
      hex.textContent = symbols[tileType];
      
      hex.addEventListener('click', () => handleTileClick(x, y));
      gameBoard.appendChild(hex);
    }
  }
}

/* ── Handle Tile Click ── */
function handleTileClick(x, y) {
  if (state.isSwapping || state.isProcessing) return;
  
  const hex = document.querySelector(`.hex[data-x="${x}"][data-y="${y}"]`);
  if (!hex) return;
  
  if (!state.selectedTile) {
    // First tile selected
    state.selectedTile = {x, y};
    hex.classList.add('active');
    showToast('2番目のタイルを選択してください');
  } else {
    // Second tile selected
    const {x: x1, y: y1} = state.selectedTile;
    // Check if adjacent (including hex adjacency)
    if (isAdjacent(x1, y1, x, y)) {
      state.selectedTile = null;
      hex.classList.remove('active');
      swapTiles(x1, y1, x, y);
    } else {
      // Not adjacent, reset selection
      document.querySelector(`.hex[data-x="${x1}"][data-y="${y1}"]`).classList.remove('active');
      state.selectedTile = {x, y};
      hex.classList.add('active');
      showToast('隣接するタイルを選択してください');
    }
  }
}

/* ── Check if two positions are adjacent (including hex grid) ── */
function isAdjacent(x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  
  // For hex grid with odd-row offset:
  if (y1 % 2 === 0) {
    // Even row
    return (dx === 0 && Math.abs(dy) === 1) || // vertical
           (dx === -1 && dy === 0) || // left
           (dx === 1 && dy === 0) || // right
           (dx === -1 && dy === -1) || // upper left
           (dx === 1 && dy === -1); // upper right
  } else {
    // Odd row
    return (dx === 0 && Math.abs(dy) === 1) || // vertical
           (dx === -1 && dy === 0) || // left
           (dx === 1 && dy === 0) || // right
           (dx === -1 && dy === 1) || // lower left
           (dx === 1 && dy === 1); // lower right
  }
}

/* ── Swap Two Tiles ── */
function swapTiles(x1, y1, x2, y2) {
  state.isSwapping = true;
  state.moves++;
  movesValue.textContent = state.moves;
  
  // Visual swap animation
  const hex1 = document.querySelector(`.hex[data-x="${x1}"][data-y="${y1}"]`);
  const hex2 = document.querySelector(`.hex[data-x="${x2}"][data-y="${y2}"]`);
  
  // Store original positions
  const pos1 = {x: parseFloat(hex1.style.left), y: parseFloat(hex1.style.top)};
  const pos2 = {x: parseFloat(hex2.style.left), y: parseFloat(hex2.style.top)};
  
  // Animate swap
  hex1.style.transition = 'transform 0.3s ease';
  hex2.style.transition = 'transform 0.3s ease';
  
  const dx = pos2.x - pos1.x;
  const dy = pos2.y - pos1.y;
  
  hex1.style.transform = `translate(${dx}px, ${dy}px)`;
  hex2.style.transform = `translate(${-dx}px, ${-dy}px)`;
  
  setTimeout(() => {
    // Actually swap in board array
    const temp = state.board[y1][x1];
    state.board[y1][x1] = state.board[y2][x2];
    state.board[y2][x2] = temp;
    
    // Reset transforms
    hex1.style.transform = '';
    hex2.style.transform = '';
    hex1.style.transition = '';
    hex2.style.transition = '';
    
    state.isSwapping = false;
    
    // Process matches
    processMatches();
  }, 300);
}

/* ── Process Matches and Cascades ── */
function processMatches() {
  state.isProcessing = true;
  const matches = findAllMatches();
  
  if (matches.length === 0) {
    state.isProcessing = false;
    return;
  }
  
  // Remove matched tiles and add score
  const removedTiles = new Set();
  matches.forEach(match => {
    match.forEach(pos => {
      const key = `${pos.x},${pos.y}`;
      removedTiles.add(key);
    });
  });
  
  const matchScore = removedTiles.size * SCORE_PER_MATCH;
  state.score += matchScore;
  scoreValue.textContent = state.score;
  
  // Visual removal
  removedTiles.forEach(key => {
    const [x, y] = key.split(',').map(Number);
    const hex = document.querySelector(`.hex[data-x="${x}"][data-y="${y}"]`);
    if (hex) {
      hex.classList.add('match');
      hex.addEventListener('animationend', () => {
        hex.remove();
      });
    }
  });
  
  // Wait for animation, then drop tiles and fill
  setTimeout(() => {
    dropTiles();
    fillBoard();
    
    // Check for stage clear
    if (state.score >= STAGE_GOALS[state.stage - 1]) {
      stageCleared();
    }
  }, 500);
}

/* ── Find All Matches on Board ── */
function findAllMatches() {
  const matches = [];
  const visited = new Set();
  
  for (let y = 0; y < BOARD_HEIGHT; y++) {
    for (let x = 0; x < BOARD_WIDTH; x++) {
      const key = `${x},${y}`;
      if (visited.has(key)) continue;
      
      const tileType = state.board[y][x];
      
      // Check horizontal line
      let line = [[x, y]];
      let xl = x - 1;
      while (xl >= 0 && state.board[y][xl] === tileType) {
        line.push([xl, y]);
        visited.add(`${xl},${y}`);
        xl--;
      }
      let xr = x + 1;
      while (xr < BOARD_WIDTH && state.board[y][xr] === tileType) {
        line.push([xr, y]);
        visited.add(`${xr},${y}`);
        xr++;
      }
      if (line.length >= 3) {
        matches.push(line.map(p => ({x: p[0], y: p[1]})));
      }
      
      // Check vertical line (reset visited for this check)
      line = [[x, y]];
      visited.delete(key); // allow reuse for vertical check
      let yu = y - 1;
      while (yu >= 0 && state.board[yu][x] === tileType) {
        line.push([x, yu]);
        visited.add(`${x},${yu}`);
        yu--;
      }
      let yd = y + 1;
      while (yd < BOARD_HEIGHT && state.board[yd][x] === tileType) {
        line.push([x, yd]);
        visited.add(`${x},${yd}`);
        yd++;
      }
      if (line.length >= 3) {
        matches.push(line.map(p => ({x: p[0], y: p[1]})));
      }
    }
  }
  
  return matches;
}

/* ── Drop Tiles Down (apply gravity) ── */
function dropTiles() {
  // For each column, drop tiles down to fill empty spaces
  for (let x = 0; x < BOARD_WIDTH; x++) {
    let writePos = BOARD_HEIGHT - 1;
    for (let y = BOARD_HEIGHT - 1; y >= 0; y--) {
      if (state.board[y][x] !== null && state.board[y][x] !== undefined) {
        if (y !== writePos) {
          state.board[writePos][x] = state.board[y][x];
          state.board[y][x] = null;
        }
        writePos--;
      }
    }
    // Fill remaining top with null
    for (let y = 0; y <= writePos; y++) {
      state.board[y][x] = null;
    }
  }
}

/* ── Fill Board with New Tiles ── */
function fillBoard() {
  let needsAnotherPass = false;
  
  for (let y = 0; y < BOARD_HEIGHT; y++) {
    for (let x = 0; x < BOARD_WIDTH; x++) {
      if (state.board[y][x] === null) {
        let tile;
        do {
          tile = Math.floor(Math.random() * TILE_TYPES);
        } while (wouldCauseMatch(x, y, tile));
        state.board[y][x] = tile;
        needsAnotherPass = true; // might create new matches
      }
    }
  }
  
  if (needsAnotherPass) {
    // Cascade: check for new matches after filling
    setTimeout(() => {
      processMatches();
    }, 300);
  } else {
    state.isProcessing = false;
  }
}

/* ── Stage Cleared ── */
function stageCleared() {
  state.stageCleared = true;
  nextStageBtn.disabled = false;
  showToast(`ステージ ${state.stage} クリア！ 次のステージへ`);
}

/* ── Retry Current Stage ── */
function retryStage() {
  state.score = 0;
  state.moves = 0;
  state.stageCleared = false;
  nextStageBtn.disabled = true;
  scoreValue.textContent = '0';
  movesValue.textContent = '0';
  initBoard();
  renderBoard();
  showToast('ステージをリトライしました');
}

/* ── Next Stage ── */
function nextStage() {
  if (state.stage < STAGE_GOALS.length) {
    state.stage++;
    state.stageCleared = false;
    nextStageBtn.disabled = true;
    stageValue.textContent = state.stage;
    state.score = 0;
    state.moves = 0;
    scoreValue.textContent = '0';
    movesValue.textContent = '0';
    initBoard();
    renderBoard();
    showToast(`ステージ ${state.stage} へ`);
  } else {
    showToast('全ステージクリア！ おめでとうございます！');
  }
}

/* ── Initialize Game ── */
function initGame() {
  initBoard();
  renderBoard();
  
  retryBtn.addEventListener('click', retryStage);
  nextStageBtn.addEventListener('click', nextStage);
  
  showToast('🔶 hex-match ようこそ！ 同じ色を3つ揃えて消そう');
}

/* ── Start Game ── */
document.addEventListener('DOMContentLoaded', initGame);