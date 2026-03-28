// ═══════════════════════════════════════════════
// STATE
// ═══════════════════════════════════════════════

const socket = io();
let currentScreen = null;
let myName = '';
let currentRanking = [];

// ═══════════════════════════════════════════════
// SCREEN MANAGEMENT
// ═══════════════════════════════════════════════

function showScreen(id) {
  if (currentScreen) {
    document.getElementById(currentScreen).classList.add('hidden');
  }
  document.getElementById(id).classList.remove('hidden');
  currentScreen = id;
}

// ═══════════════════════════════════════════════
// JOIN GAME
// ═══════════════════════════════════════════════

const params = new URLSearchParams(window.location.search);
const roomCode = params.get('code');
const playerName = params.get('name');

if (!roomCode || !playerName) {
  window.location.href = '/';
} else {
  myName = playerName;
  socket.emit('player:join', { roomCode, name: playerName });
}

// ═══════════════════════════════════════════════
// DRAG-TO-REORDER
// ═══════════════════════════════════════════════

let draggedItem = null;
let dragStartY = 0;
let dragOffsetY = 0;
let placeholder = null;

function buildRankingList(players) {
  const listEl = document.getElementById('ranking-list');
  listEl.innerHTML = '';

  // Shuffle players so there's no bias
  currentRanking = [...players].sort(() => Math.random() - 0.5);

  currentRanking.forEach((name, i) => {
    const item = createRankItem(name, i + 1);
    listEl.appendChild(item);
  });
}

function createRankItem(name, rank) {
  const div = document.createElement('div');
  div.className = 'rank-item flex items-center gap-3 p-4 bg-darker rounded-xl select-none touch-none transition-transform';
  div.dataset.name = name;

  div.innerHTML = `
    <span class="rank-number text-lg font-black text-primary w-8 text-center">${rank}</span>
    <span class="drag-handle text-gray-500 text-xl cursor-grab">&#x2630;</span>
    <span class="text-lg font-semibold flex-1">${name}</span>
  `;

  // Touch events
  div.addEventListener('touchstart', onDragStart, { passive: false });
  div.addEventListener('touchmove', onDragMove, { passive: false });
  div.addEventListener('touchend', onDragEnd);

  // Mouse events
  div.addEventListener('mousedown', onDragStart);

  return div;
}

function onDragStart(e) {
  e.preventDefault();
  const touch = e.touches ? e.touches[0] : e;
  draggedItem = e.currentTarget;
  const rect = draggedItem.getBoundingClientRect();
  dragOffsetY = touch.clientY - rect.top;
  dragStartY = touch.clientY;

  // Create placeholder
  placeholder = document.createElement('div');
  placeholder.className = 'h-14 bg-primary/10 border-2 border-dashed border-primary/30 rounded-xl transition-all';

  draggedItem.classList.add('dragging');
  draggedItem.style.position = 'fixed';
  draggedItem.style.left = rect.left + 'px';
  draggedItem.style.width = rect.width + 'px';
  draggedItem.style.zIndex = '1000';
  draggedItem.style.top = (touch.clientY - dragOffsetY) + 'px';

  draggedItem.parentNode.insertBefore(placeholder, draggedItem);

  if (!e.touches) {
    document.addEventListener('mousemove', onDragMove);
    document.addEventListener('mouseup', onDragEnd);
  }
}

function onDragMove(e) {
  if (!draggedItem) return;
  e.preventDefault();
  const touch = e.touches ? e.touches[0] : e;
  draggedItem.style.top = (touch.clientY - dragOffsetY) + 'px';

  // Find the item we're hovering over
  const listEl = document.getElementById('ranking-list');
  const items = Array.from(listEl.querySelectorAll('.rank-item:not(.dragging)'));

  for (const item of items) {
    const rect = item.getBoundingClientRect();
    const midY = rect.top + rect.height / 2;

    if (touch.clientY < midY) {
      listEl.insertBefore(placeholder, item);
      return;
    }
  }
  // If below all items, append
  listEl.appendChild(placeholder);
}

function onDragEnd(e) {
  if (!draggedItem) return;

  // Place item where placeholder is
  const listEl = document.getElementById('ranking-list');
  listEl.insertBefore(draggedItem, placeholder);
  placeholder.remove();

  draggedItem.classList.remove('dragging');
  draggedItem.style.position = '';
  draggedItem.style.left = '';
  draggedItem.style.width = '';
  draggedItem.style.zIndex = '';
  draggedItem.style.top = '';

  // Update ranking numbers
  const items = listEl.querySelectorAll('.rank-item');
  currentRanking = [];
  items.forEach((item, i) => {
    item.querySelector('.rank-number').textContent = i + 1;
    currentRanking.push(item.dataset.name);
  });

  draggedItem = null;
  placeholder = null;

  document.removeEventListener('mousemove', onDragMove);
  document.removeEventListener('mouseup', onDragEnd);
}

// ═══════════════════════════════════════════════
// GAME ACTIONS
// ═══════════════════════════════════════════════

function submitRanking() {
  socket.emit('player:submit-ranking', { ranking: currentRanking });
  showScreen('screen-submitted');
}

// ═══════════════════════════════════════════════
// SOCKET EVENTS
// ═══════════════════════════════════════════════

socket.on('game:joined', ({ name }) => {
  document.getElementById('display-name').textContent = name;
  showScreen('screen-waiting');
});

socket.on('game:join-error', ({ message }) => {
  document.getElementById('error-message').textContent = message;
  showScreen('screen-error');
});

socket.on('game:started', () => {
  // Game started, wait for first question
});

socket.on('game:show-question', ({ statement, roundNum, totalRounds, players }) => {
  document.getElementById('player-round').textContent = `Round ${roundNum} of ${totalRounds}`;
  document.getElementById('player-question').textContent = statement;
  buildRankingList(players);
  document.getElementById('submit-btn').disabled = false;
  showScreen('screen-ranking');
});

socket.on('game:ranking-received', ({ count, total }) => {
  if (currentScreen === 'screen-submitted') {
    document.getElementById('submit-progress').textContent = `${count} of ${total} players ranked`;
  }
});

socket.on('game:reveal-ranking', ({ consensus, roundScores, scoreboard, isLastRound, statement }) => {
  // Show reveal on player side
  document.getElementById('player-reveal-statement').textContent = statement;

  const listEl = document.getElementById('player-reveal-list');
  listEl.innerHTML = '';

  consensus.forEach((name, i) => {
    const card = document.createElement('div');
    const isMe = name === myName;
    card.className = `flex items-center gap-3 p-3 rounded-xl animate-slide-in ${isMe ? 'bg-primary/20 border border-primary' : 'bg-darker'}`;
    card.style.animationDelay = `${i * 100}ms`;

    card.innerHTML = `
      <span class="text-lg font-black ${i === 0 ? 'text-gold' : 'text-gray-500'} w-8 text-center">#${i + 1}</span>
      <span class="text-lg font-semibold ${isMe ? 'text-primary' : ''}">${name}</span>
    `;
    listEl.appendChild(card);
  });

  const myScore = roundScores[myName] || 0;
  document.getElementById('player-round-score').innerHTML = `
    <p class="text-gray-400 text-sm">Your score this round</p>
    <p class="text-4xl font-black text-gold">+${myScore}</p>
  `;

  showScreen('screen-reveal');

  // After a delay, show scoreboard
  setTimeout(() => {
    if (isLastRound) {
      renderPlayerFinal(scoreboard);
    } else {
      renderPlayerScoreboard(scoreboard);
    }
  }, 5000);
});

socket.on('game:final-scores', ({ scoreboard }) => {
  renderPlayerFinal(scoreboard);
});

socket.on('game:host-disconnected', () => {
  document.getElementById('error-message').textContent = 'The host disconnected. Game over!';
  showScreen('screen-error');
});

socket.on('disconnect', () => {
  document.getElementById('error-message').textContent = 'Connection lost!';
  showScreen('screen-error');
});

// ═══════════════════════════════════════════════
// RENDER HELPERS
// ═══════════════════════════════════════════════

function renderPlayerScoreboard(scoreboard) {
  const listEl = document.getElementById('player-scoreboard');
  listEl.innerHTML = '';

  scoreboard.forEach((entry, i) => {
    const isMe = entry.name === myName;
    const card = document.createElement('div');
    card.className = `flex items-center justify-between p-3 rounded-xl animate-slide-in ${isMe ? 'bg-primary/20 border border-primary' : 'bg-darker'}`;
    card.style.animationDelay = `${i * 80}ms`;

    card.innerHTML = `
      <div class="flex items-center gap-3">
        <span class="text-lg font-black text-gray-500 w-6">${i + 1}</span>
        <span class="font-semibold ${isMe ? 'text-primary' : ''}">${entry.name}</span>
      </div>
      <span class="font-bold text-gold">${entry.score}</span>
    `;
    listEl.appendChild(card);
  });

  showScreen('screen-scores');
}

function renderPlayerFinal(scoreboard) {
  const listEl = document.getElementById('player-final-scoreboard');
  listEl.innerHTML = '';

  scoreboard.forEach((entry, i) => {
    const isMe = entry.name === myName;
    const card = document.createElement('div');
    let extra = isMe ? 'border border-primary bg-primary/10' : 'bg-darker';
    if (i === 0) extra = 'border-2 border-gold bg-gold/10';

    card.className = `flex items-center justify-between p-4 rounded-xl ${extra} animate-slide-in`;
    card.style.animationDelay = `${i * 100}ms`;

    const trophies = ['&#x1F451;', '&#x1F948;', '&#x1F949;'];
    const trophy = i < 3 ? trophies[i] : `<span class="text-gray-600">${i + 1}</span>`;

    card.innerHTML = `
      <div class="flex items-center gap-3">
        <span class="text-xl w-8 text-center">${trophy}</span>
        <span class="text-lg font-bold ${isMe ? 'text-primary' : ''}">${entry.name}</span>
      </div>
      <span class="text-xl font-black text-gold">${entry.score}</span>
    `;
    listEl.appendChild(card);
  });

  showScreen('screen-final');

  // Winner confetti on player side too
  if (scoreboard[0] && scoreboard[0].name === myName) {
    const container = document.getElementById('player-confetti');
    container.innerHTML = '';
    const colors = ['#ffd93d', '#6c63ff', '#ff6b9d', '#4ade80', '#f97316'];
    for (let i = 0; i < 50; i++) {
      const piece = document.createElement('div');
      piece.className = 'confetti-piece';
      piece.style.left = Math.random() * 100 + '%';
      piece.style.backgroundColor = colors[Math.floor(Math.random() * colors.length)];
      piece.style.animationDelay = Math.random() * 3 + 's';
      piece.style.animationDuration = (2 + Math.random() * 3) + 's';
      container.appendChild(piece);
    }
  }
}
