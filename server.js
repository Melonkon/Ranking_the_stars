const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static(path.join(__dirname, 'public')));

// In-memory game storage
const games = new Map();

function generateRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // no I or O to avoid confusion
  let code;
  do {
    code = '';
    for (let i = 0; i < 4; i++) {
      code += chars[Math.floor(Math.random() * chars.length)];
    }
  } while (games.has(code));
  return code;
}

function computeConsensus(rankings, playerNames) {
  const rankSums = {};
  playerNames.forEach(name => rankSums[name] = 0);

  let count = 0;
  rankings.forEach((ranking) => {
    ranking.forEach((name, index) => {
      rankSums[name] += index;
    });
    count++;
  });

  return playerNames
    .map(name => ({ name, avgRank: rankSums[name] / count }))
    .sort((a, b) => a.avgRank - b.avgRank);
}

function scorePlayer(playerRanking, consensusOrder) {
  const n = consensusOrder.length;
  if (n < 2) return 1000;

  const maxPairs = n * (n - 1) / 2;

  const playerPos = {};
  playerRanking.forEach((name, i) => playerPos[name] = i);
  const consensusPos = {};
  consensusOrder.forEach((item, i) => consensusPos[item.name] = i);

  let concordant = 0;
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const nameA = consensusOrder[i].name;
      const nameB = consensusOrder[j].name;
      if (playerPos[nameA] < playerPos[nameB]) concordant++;
    }
  }

  return Math.round((concordant / maxPairs) * 1000);
}

function getPlayerNames(game) {
  return Array.from(game.players.values()).map(p => p.name);
}

function getScoreboard(game) {
  return Array.from(game.players.values())
    .map(p => ({ name: p.name, score: p.score }))
    .sort((a, b) => b.score - a.score);
}

io.on('connection', (socket) => {

  // ── Host creates a game ──
  socket.on('host:create-game', () => {
    const roomCode = generateRoomCode();
    const game = {
      roomCode,
      hostSocketId: socket.id,
      state: 'lobby',
      players: new Map(),
      statements: [],
      currentRound: -1,
      rankings: new Map(),
      consensus: null,
    };
    games.set(roomCode, game);
    socket.join(roomCode);
    socket.roomCode = roomCode;
    socket.isHost = true;
    socket.emit('game:created', { roomCode });
  });

  // ── Player joins a game ──
  socket.on('player:join', ({ roomCode, name }) => {
    const code = (roomCode || '').toUpperCase().trim();
    const game = games.get(code);

    if (!game) {
      return socket.emit('game:join-error', { message: 'Game not found. Check your code!' });
    }
    if (game.state !== 'lobby') {
      return socket.emit('game:join-error', { message: 'Game already in progress!' });
    }

    const trimmedName = (name || '').trim();
    if (!trimmedName) {
      return socket.emit('game:join-error', { message: 'Please enter a name!' });
    }

    // Check for duplicate names
    const existingNames = getPlayerNames(game);
    if (existingNames.some(n => n.toLowerCase() === trimmedName.toLowerCase())) {
      return socket.emit('game:join-error', { message: 'That name is already taken!' });
    }

    game.players.set(socket.id, { name: trimmedName, score: 0 });
    socket.join(code);
    socket.roomCode = code;
    socket.isHost = false;

    socket.emit('game:joined', { name: trimmedName, roomCode: code });
    io.to(code).emit('game:player-joined', {
      name: trimmedName,
      players: getPlayerNames(game),
      playerCount: game.players.size,
    });
  });

  // ── Host starts the game ──
  socket.on('host:start-game', ({ statements }) => {
    const game = games.get(socket.roomCode);
    if (!game || socket.id !== game.hostSocketId) return;
    if (game.players.size < 2) {
      return socket.emit('game:error', { message: 'Need at least 2 players to start!' });
    }
    if (!statements || statements.length === 0) {
      return socket.emit('game:error', { message: 'Add at least one statement!' });
    }

    game.statements = statements;
    game.state = 'playing';
    game.currentRound = -1;

    io.to(socket.roomCode).emit('game:started', {
      totalRounds: statements.length,
      players: getPlayerNames(game),
    });

    // Auto-advance to first round
    advanceRound(game, socket.roomCode);
  });

  // ── Host advances to next round ──
  socket.on('host:next-round', () => {
    const game = games.get(socket.roomCode);
    if (!game || socket.id !== game.hostSocketId) return;
    advanceRound(game, socket.roomCode);
  });

  // ── Player submits ranking ──
  socket.on('player:submit-ranking', ({ ranking }) => {
    const game = games.get(socket.roomCode);
    if (!game || socket.isHost) return;
    if (game.state !== 'question') return;

    game.rankings.set(socket.id, ranking);

    const total = game.players.size;
    const count = game.rankings.size;

    io.to(socket.roomCode).emit('game:ranking-received', { count, total });

    // If all players submitted, auto-reveal
    if (count >= total) {
      doReveal(game, socket.roomCode);
    }
  });

  // ── Host forces reveal ──
  socket.on('host:force-reveal', () => {
    const game = games.get(socket.roomCode);
    if (!game || socket.id !== game.hostSocketId) return;
    if (game.state !== 'question') return;
    if (game.rankings.size === 0) return; // need at least one ranking

    doReveal(game, socket.roomCode);
  });

  // ── Disconnect handling ──
  socket.on('disconnect', () => {
    const game = games.get(socket.roomCode);
    if (!game) return;

    if (socket.isHost) {
      io.to(socket.roomCode).emit('game:host-disconnected');
      games.delete(socket.roomCode);
    } else {
      const player = game.players.get(socket.id);
      game.players.delete(socket.id);
      game.rankings.delete(socket.id);

      if (player) {
        io.to(socket.roomCode).emit('game:player-left', {
          name: player.name,
          players: getPlayerNames(game),
          playerCount: game.players.size,
        });
      }

      // If everyone remaining has submitted during a question, auto-reveal
      if (game.state === 'question' && game.rankings.size >= game.players.size && game.players.size > 0) {
        doReveal(game, socket.roomCode);
      }
    }
  });
});

function advanceRound(game, roomCode) {
  game.currentRound++;

  if (game.currentRound >= game.statements.length) {
    // Game over
    game.state = 'final';
    io.to(roomCode).emit('game:final-scores', {
      scoreboard: getScoreboard(game),
    });
    return;
  }

  game.state = 'question';
  game.rankings = new Map();
  game.consensus = null;

  io.to(roomCode).emit('game:show-question', {
    statement: game.statements[game.currentRound],
    roundNum: game.currentRound + 1,
    totalRounds: game.statements.length,
    players: getPlayerNames(game),
  });
}

function doReveal(game, roomCode) {
  game.state = 'reveal';
  const playerNames = getPlayerNames(game);
  const consensus = computeConsensus(game.rankings, playerNames);
  game.consensus = consensus;

  // Score each player
  const roundScores = {};
  game.rankings.forEach((ranking, socketId) => {
    const player = game.players.get(socketId);
    if (player) {
      const points = scorePlayer(ranking, consensus);
      player.score += points;
      roundScores[player.name] = points;
    }
  });

  // Players who didn't submit get 0
  game.players.forEach((player, socketId) => {
    if (!game.rankings.has(socketId)) {
      roundScores[player.name] = 0;
    }
  });

  const isLastRound = game.currentRound >= game.statements.length - 1;

  io.to(roomCode).emit('game:reveal-ranking', {
    consensus: consensus.map(c => c.name),
    roundScores,
    scoreboard: getScoreboard(game),
    isLastRound,
    statement: game.statements[game.currentRound],
  });
}

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Ranking the Stars running on http://localhost:${PORT}`);
});
