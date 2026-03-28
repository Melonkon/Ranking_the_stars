// ═══════════════════════════════════════════════
// PREBUILT STATEMENTS
// ═══════════════════════════════════════════════

const PREBUILT_STATEMENTS = {
  'Funny': [
    'Who would survive the longest in a zombie apocalypse?',
    'Who is the worst cook?',
    'Who would be the funniest stand-up comedian?',
    'Who talks the most in their sleep?',
    'Who would accidentally set their kitchen on fire?',
    'Who is most likely to laugh at the worst moment?',
    'Who would get lost in their own city?',
    'Who has the weirdest eating habits?',
    'Who would be the worst at keeping a poker face?',
    'Who would cry first during a scary movie?',
    'Who is most likely to trip over nothing?',
    'Who would forget their own birthday?',
    'Who gives the worst directions?',
    'Who would accidentally send a text to the wrong person?',
  ],
  'Spicy': [
    'Who has the most secrets?',
    'Who is the biggest flirt?',
    'Who is the worst liar?',
    'Who would be the most dramatic in a breakup?',
    'Who gossips the most?',
    'Who has the most embarrassing guilty pleasure?',
    'Who is the most stubborn?',
    'Who would ghost someone without thinking twice?',
    'Who judges others the most (secretly)?',
    'Who is most likely to start an argument for fun?',
    'Who has the wildest stories they haven\'t told anyone?',
    'Who takes the longest to get ready?',
  ],
  'Wholesome': [
    'Who gives the best advice?',
    'Who would you call at 3 AM?',
    'Who brightens up any room they walk into?',
    'Who is the best listener?',
    'Who would drop everything to help a friend?',
    'Who gives the best hugs?',
    'Who would be the best parent?',
    'Who is the most generous?',
    'Who has the most contagious laugh?',
    'Who would make the best teacher?',
    'Who always knows the right thing to say?',
    'Who remembers everyone\'s birthday?',
    'Who is the most likely to cry at a happy ending?',
  ],
  'Wild': [
    'Who would be the best spy?',
    'Who is most likely to accidentally start a cult?',
    'Who would be the first to try something crazy?',
    'Who would survive longest on a desert island?',
    'Who is most likely to become famous?',
    'Who would be the best president?',
    'Who is most likely to accidentally go viral?',
    'Who would win in a dance-off?',
    'Who would be the best villain in a movie?',
    'Who is most likely to become a millionaire?',
    'Who would last longest without their phone?',
    'Who would be the best reality TV contestant?',
    'Who is most likely to move to another country?',
    'Who would win a survival competition?',
  ],
};

const CATEGORY_COLORS = {
  'Funny': 'bg-yellow-500',
  'Spicy': 'bg-red-500',
  'Wholesome': 'bg-green-500',
  'Wild': 'bg-purple-500',
  'Custom': 'bg-blue-500',
};

// ═══════════════════════════════════════════════
// STATE
// ═══════════════════════════════════════════════

const socket = io();
let selectedStatements = new Set();
let currentScreen = null;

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
// LOBBY SETUP
// ═══════════════════════════════════════════════

function initLobby(roomCode) {
  document.getElementById('room-code').textContent = roomCode;
  document.getElementById('join-url').textContent = window.location.host;
  buildStatementPicker();
  showScreen('screen-lobby');
}

function buildStatementPicker() {
  const tabsEl = document.getElementById('category-tabs');
  const listEl = document.getElementById('statement-list');
  tabsEl.innerHTML = '';
  listEl.innerHTML = '';

  // Category toggle buttons
  Object.keys(PREBUILT_STATEMENTS).forEach(cat => {
    const btn = document.createElement('button');
    btn.className = `${CATEGORY_COLORS[cat]} text-white text-sm font-bold py-1.5 px-4 rounded-full transition-all opacity-60 hover:opacity-100`;
    btn.textContent = cat;
    btn.dataset.category = cat;
    btn.onclick = () => toggleCategory(cat, btn);
    tabsEl.appendChild(btn);
  });

  // Select All / Deselect All
  const selectAllBtn = document.createElement('button');
  selectAllBtn.className = 'bg-gray-600 text-white text-sm font-bold py-1.5 px-4 rounded-full transition-all hover:bg-gray-500';
  selectAllBtn.textContent = 'Select All';
  selectAllBtn.onclick = () => toggleAll(true);
  tabsEl.appendChild(selectAllBtn);

  const deselectBtn = document.createElement('button');
  deselectBtn.className = 'bg-gray-700 text-white text-sm font-bold py-1.5 px-4 rounded-full transition-all hover:bg-gray-600';
  deselectBtn.textContent = 'Deselect All';
  deselectBtn.onclick = () => toggleAll(false);
  tabsEl.appendChild(deselectBtn);

  // Statement items
  Object.entries(PREBUILT_STATEMENTS).forEach(([cat, statements]) => {
    statements.forEach(stmt => {
      listEl.appendChild(createStatementItem(stmt, cat));
    });
  });

  updateSelectedCount();
}

function createStatementItem(text, category) {
  const div = document.createElement('div');
  div.className = 'flex items-center gap-3 p-3 bg-dark rounded-xl cursor-pointer transition-all hover:bg-dark/50 group';
  div.dataset.statement = text;
  div.dataset.category = category;

  const checkbox = document.createElement('div');
  checkbox.className = 'w-5 h-5 rounded border-2 border-gray-500 flex-shrink-0 flex items-center justify-center transition-colors';

  const dot = document.createElement('span');
  dot.className = `w-2 h-2 rounded-full ${CATEGORY_COLORS[category]} opacity-50`;

  const label = document.createElement('span');
  label.className = 'text-gray-300 text-sm group-hover:text-white transition-colors';
  label.textContent = text;

  const removeBtn = document.createElement('button');
  removeBtn.className = 'ml-auto text-gray-600 hover:text-red-400 transition-colors hidden';
  removeBtn.innerHTML = '&times;';
  removeBtn.onclick = (e) => {
    e.stopPropagation();
    selectedStatements.delete(text);
    div.remove();
    updateSelectedCount();
  };
  if (category === 'Custom') removeBtn.classList.remove('hidden');

  div.appendChild(checkbox);
  div.appendChild(dot);
  div.appendChild(label);
  div.appendChild(removeBtn);

  div.onclick = () => {
    if (selectedStatements.has(text)) {
      selectedStatements.delete(text);
      checkbox.className = 'w-5 h-5 rounded border-2 border-gray-500 flex-shrink-0 flex items-center justify-center transition-colors';
      label.className = 'text-gray-300 text-sm group-hover:text-white transition-colors';
    } else {
      selectedStatements.add(text);
      checkbox.className = 'w-5 h-5 rounded border-2 border-primary bg-primary flex-shrink-0 flex items-center justify-center transition-colors';
      label.className = 'text-white text-sm transition-colors';
    }
    updateSelectedCount();
  };

  return div;
}

function toggleCategory(category, btn) {
  const items = document.querySelectorAll(`[data-category="${category}"]`);
  const categoryStatements = PREBUILT_STATEMENTS[category] || [];
  const allSelected = categoryStatements.every(s => selectedStatements.has(s));

  items.forEach(div => {
    if (div.dataset.statement) {
      div.click(); // toggle each
      // Only click if we need to change state
    }
  });

  // Simpler: just toggle all on or all off
  if (allSelected) {
    categoryStatements.forEach(s => selectedStatements.delete(s));
  } else {
    categoryStatements.forEach(s => selectedStatements.add(s));
  }

  rebuildStatementList();
}

function toggleAll(select) {
  Object.values(PREBUILT_STATEMENTS).flat().forEach(s => {
    if (select) selectedStatements.add(s);
    else selectedStatements.delete(s);
  });
  // Keep custom ones if selecting all
  rebuildStatementList();
}

function rebuildStatementList() {
  const listEl = document.getElementById('statement-list');
  listEl.innerHTML = '';

  Object.entries(PREBUILT_STATEMENTS).forEach(([cat, statements]) => {
    statements.forEach(stmt => {
      const item = createStatementItem(stmt, cat);
      if (selectedStatements.has(stmt)) {
        item.click(); // select it
      }
      listEl.appendChild(item);
    });
  });

  // Re-add custom statements
  selectedStatements.forEach(s => {
    const isPrebuilt = Object.values(PREBUILT_STATEMENTS).flat().includes(s);
    if (!isPrebuilt) {
      const item = createStatementItem(s, 'Custom');
      item.click();
      listEl.appendChild(item);
    }
  });

  updateSelectedCount();
}

function addCustomStatement() {
  const input = document.getElementById('custom-statement');
  const text = input.value.trim();
  if (!text) return;

  selectedStatements.add(text);
  const listEl = document.getElementById('statement-list');
  const item = createStatementItem(text, 'Custom');
  item.click(); // auto-select
  listEl.appendChild(item);
  input.value = '';
  updateSelectedCount();
}

// Enter key for custom statement
document.getElementById('custom-statement').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') addCustomStatement();
});

function updateSelectedCount() {
  const count = selectedStatements.size;
  document.getElementById('selected-count').textContent = `${count} statement${count !== 1 ? 's' : ''} selected`;

  const startBtn = document.getElementById('start-btn');
  const playerCount = document.querySelectorAll('#player-list .player-item').length;
  startBtn.disabled = count === 0 || playerCount < 2;
}

// ═══════════════════════════════════════════════
// GAME ACTIONS
// ═══════════════════════════════════════════════

function startGame() {
  const statements = Array.from(selectedStatements);
  // Shuffle statements
  for (let i = statements.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [statements[i], statements[j]] = [statements[j], statements[i]];
  }
  socket.emit('host:start-game', { statements });
}

function nextRound() {
  socket.emit('host:next-round');
}

function forceReveal() {
  socket.emit('host:force-reveal');
}

// ═══════════════════════════════════════════════
// REVEAL ANIMATION
// ═══════════════════════════════════════════════

function animateReveal(consensus, statement) {
  document.getElementById('reveal-statement').textContent = statement;
  const listEl = document.getElementById('reveal-list');
  listEl.innerHTML = '';
  showScreen('screen-reveal');

  // Build cards (hidden initially), reveal bottom-up
  const reversed = [...consensus].reverse();
  const total = reversed.length;

  reversed.forEach((name, i) => {
    const rank = total - i;
    const card = document.createElement('div');
    card.className = 'reveal-card flex items-center gap-4 p-4 rounded-xl opacity-0';

    const medal = rank === 1 ? 'text-gold' : rank === 2 ? 'text-gray-300' : rank === 3 ? 'text-amber-600' : 'text-gray-500';

    card.innerHTML = `
      <span class="text-3xl font-black ${medal} w-12 text-center">#${rank}</span>
      <span class="text-2xl font-bold">${name}</span>
    `;

    // Color based on rank
    if (rank === 1) card.style.background = 'linear-gradient(135deg, #ffd93d33, #ffd93d11)';
    else if (rank === 2) card.style.background = 'linear-gradient(135deg, #c0c0c033, #c0c0c011)';
    else if (rank === 3) card.style.background = 'linear-gradient(135deg, #cd7f3233, #cd7f3211)';
    else card.style.background = 'rgba(255,255,255,0.05)';

    listEl.prepend(card); // prepend so #1 ends up at top
  });

  // Animate each card appearing with delay
  const cards = listEl.querySelectorAll('.reveal-card');
  // Cards are in order #1 (top) to #N (bottom), reveal bottom-up
  const cardsArray = Array.from(cards).reverse();

  cardsArray.forEach((card, i) => {
    setTimeout(() => {
      card.classList.add('animate-slide-in');
      card.classList.remove('opacity-0');

      // If this is #1 (last to reveal), add extra flair
      if (i === cardsArray.length - 1) {
        setTimeout(() => card.classList.add('winner-glow'), 300);
      }
    }, i * 2000 + 500);
  });

  // After all revealed, show scoreboard button
  const totalDelay = cardsArray.length * 2000 + 2000;
  setTimeout(() => {
    const btn = document.createElement('button');
    btn.className = 'mt-6 bg-primary hover:bg-primary/80 text-white font-bold text-lg py-3 px-10 rounded-xl transition-all transform hover:scale-105 animate-slide-in';
    btn.textContent = 'Show Scores';
    btn.onclick = showScoreboard;
    listEl.appendChild(btn);
  }, totalDelay);
}

let lastRevealData = null;

function showScoreboard() {
  if (!lastRevealData) return;
  const { scoreboard, roundScores, isLastRound } = lastRevealData;
  renderScoreboard(scoreboard, roundScores, isLastRound);
}

function renderScoreboard(scoreboard, roundScores, isLastRound) {
  if (isLastRound) {
    renderFinalScreen(scoreboard);
    return;
  }

  const listEl = document.getElementById('scoreboard-list');
  listEl.innerHTML = '';

  scoreboard.forEach((entry, i) => {
    const card = document.createElement('div');
    const roundPts = roundScores[entry.name] || 0;
    const medal = i === 0 ? 'border-gold' : i === 1 ? 'border-gray-300' : i === 2 ? 'border-amber-600' : 'border-transparent';

    card.className = `flex items-center justify-between p-4 bg-darker rounded-xl border-l-4 ${medal} animate-slide-in`;
    card.style.animationDelay = `${i * 100}ms`;

    card.innerHTML = `
      <div class="flex items-center gap-4">
        <span class="text-2xl font-black text-gray-500 w-8">${i + 1}</span>
        <span class="text-xl font-bold">${entry.name}</span>
      </div>
      <div class="text-right">
        <span class="text-2xl font-bold text-primary">${entry.score}</span>
        <span class="text-sm text-green-400 ml-2">+${roundPts}</span>
      </div>
    `;
    listEl.appendChild(card);
  });

  showScreen('screen-scoreboard');
}

function renderFinalScreen(scoreboard) {
  const listEl = document.getElementById('final-scoreboard');
  listEl.innerHTML = '';

  scoreboard.forEach((entry, i) => {
    const card = document.createElement('div');
    let extra = '';
    if (i === 0) extra = 'border-2 border-gold bg-gold/10 scale-105';
    else if (i === 1) extra = 'border border-gray-400 bg-gray-400/5';
    else if (i === 2) extra = 'border border-amber-600 bg-amber-600/5';

    card.className = `flex items-center justify-between p-5 rounded-xl ${extra} animate-slide-in`;
    card.style.animationDelay = `${i * 150}ms`;

    const trophies = ['&#x1F451;', '&#x1F948;', '&#x1F949;'];
    const trophy = i < 3 ? `<span class="text-3xl mr-2">${trophies[i]}</span>` : `<span class="text-xl font-black text-gray-600 w-8">${i + 1}</span>`;

    card.innerHTML = `
      <div class="flex items-center gap-3">
        ${trophy}
        <span class="text-2xl font-bold">${entry.name}</span>
      </div>
      <span class="text-3xl font-black text-gold">${entry.score}</span>
    `;
    listEl.appendChild(card);
  });

  showScreen('screen-final');
  spawnConfetti();
}

function spawnConfetti() {
  const container = document.getElementById('confetti-container');
  container.innerHTML = '';
  const colors = ['#ffd93d', '#6c63ff', '#ff6b9d', '#4ade80', '#f97316', '#06b6d4'];

  for (let i = 0; i < 80; i++) {
    const piece = document.createElement('div');
    piece.className = 'confetti-piece';
    piece.style.left = Math.random() * 100 + '%';
    piece.style.backgroundColor = colors[Math.floor(Math.random() * colors.length)];
    piece.style.animationDelay = Math.random() * 3 + 's';
    piece.style.animationDuration = (2 + Math.random() * 3) + 's';
    container.appendChild(piece);
  }
}

// ═══════════════════════════════════════════════
// SOCKET EVENTS
// ═══════════════════════════════════════════════

socket.emit('host:create-game');

socket.on('game:created', ({ roomCode }) => {
  initLobby(roomCode);
});

socket.on('game:player-joined', ({ name, players, playerCount }) => {
  const listEl = document.getElementById('player-list');
  listEl.innerHTML = '';

  players.forEach((p, i) => {
    const div = document.createElement('div');
    div.className = 'player-item flex items-center gap-3 p-3 bg-dark rounded-xl animate-slide-in';
    div.style.animationDelay = `${i * 50}ms`;
    div.innerHTML = `
      <div class="w-8 h-8 rounded-full bg-primary/30 flex items-center justify-center text-primary font-bold">${p[0].toUpperCase()}</div>
      <span class="font-semibold">${p}</span>
    `;
    listEl.appendChild(div);
  });

  document.getElementById('player-count').textContent = `(${playerCount})`;
  document.getElementById('waiting-msg').classList.toggle('hidden', playerCount > 0);
  updateSelectedCount();
});

socket.on('game:player-left', ({ name, players, playerCount }) => {
  const listEl = document.getElementById('player-list');
  listEl.innerHTML = '';
  players.forEach((p, i) => {
    const div = document.createElement('div');
    div.className = 'player-item flex items-center gap-3 p-3 bg-dark rounded-xl';
    div.innerHTML = `
      <div class="w-8 h-8 rounded-full bg-primary/30 flex items-center justify-center text-primary font-bold">${p[0].toUpperCase()}</div>
      <span class="font-semibold">${p}</span>
    `;
    listEl.appendChild(div);
  });
  document.getElementById('player-count').textContent = `(${playerCount})`;
  updateSelectedCount();
});

socket.on('game:error', ({ message }) => {
  alert(message);
});

socket.on('game:show-question', ({ statement, roundNum, totalRounds }) => {
  document.getElementById('round-indicator').textContent = `Round ${roundNum} of ${totalRounds}`;
  document.getElementById('question-text').textContent = statement;
  document.getElementById('submission-progress').textContent = 'Waiting for rankings...';

  const forceBtn = document.getElementById('force-reveal-btn');
  forceBtn.classList.add('opacity-0', 'pointer-events-none');

  showScreen('screen-question');

  // Show force reveal button after a delay
  setTimeout(() => {
    forceBtn.classList.remove('opacity-0', 'pointer-events-none');
  }, 5000);
});

socket.on('game:ranking-received', ({ count, total }) => {
  document.getElementById('submission-progress').textContent = `${count} of ${total} players ranked`;
});

socket.on('game:reveal-ranking', (data) => {
  lastRevealData = data;
  animateReveal(data.consensus, data.statement);
});

socket.on('game:final-scores', ({ scoreboard }) => {
  renderFinalScreen(scoreboard);
});

socket.on('game:host-disconnected', () => {
  showScreen('screen-error');
});

socket.on('disconnect', () => {
  showScreen('screen-error');
});
