const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
require('dotenv').config();

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: "*" },
  transports: ['websocket', 'polling']
});

// ==================== MIDDLEWARE ====================
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: 'Too many requests, please try again later.'
});
app.use('/api/', limiter);

// ==================== IN-MEMORY STORES ====================
const rooms = new Map();        // roomId -> room data
const players = new Map();      // socketId -> player data
const sessions = new Map();     // sessionId -> { roomId, playerId }

// ==================== QUESTION BANK ====================
const questionBank = {
  sweet: [
    { id: 's1', text: "What's your partner's favorite color?", category: 'sweet' },
    { id: 's2', text: "What's the first thing your partner does in the morning?", category: 'sweet' },
    { id: 's3', text: "What's your partner's comfort food?", category: 'sweet' },
    { id: 's4', text: "What song reminds you of your partner?", category: 'sweet' },
    { id: 's5', text: "What's your partner's dream vacation spot?", category: 'sweet' },
    { id: 's6', text: "What's your partner's favorite movie genre?", category: 'sweet' },
    { id: 's7', text: "What does your partner do to relax after a hard day?", category: 'sweet' },
    { id: 's8', text: "What's your partner's favorite season?", category: 'sweet' },
    { id: 's9', text: "What's the most thoughtful gift your partner has given you?", category: 'sweet' },
    { id: 's10', text: "What's your partner's favorite way to spend a Sunday?", category: 'sweet' }
  ],
  deep: [
    { id: 'd1', text: "What's something your partner does that secretly annoys you?", category: 'deep', multiplier: 2 },
    { id: 'd2', text: "What's your partner's biggest fear?", category: 'deep', multiplier: 2 },
    { id: 'd3', text: "What's a dream your partner has never told anyone?", category: 'deep', multiplier: 2 },
    { id: 'd4', text: "What does your partner need most right now?", category: 'deep', multiplier: 2 },
    { id: 'd5', text: "What's your partner's love language?", category: 'deep', multiplier: 2 },
    { id: 'd6', text: "What's a memory your partner cherishes most?", category: 'deep', multiplier: 2 },
    { id: 'd7', text: "What's your partner's biggest insecurity?", category: 'deep', multiplier: 2 },
    { id: 'd8', text: "What would break your partner's heart?", category: 'deep', multiplier: 2 },
    { id: 'd9', text: "What's something your partner wants to change about themselves?", category: 'deep', multiplier: 2 },
    { id: 'd10', text: "What does 'home' mean to your partner?", category: 'deep', multiplier: 2 }
  ],
  funny: [
    { id: 'f1', text: "If your partner were an animal, what would they be?", category: 'funny' },
    { id: 'f2', text: "What's the weirdest thing your partner has Googled?", category: 'funny' },
    { id: 'f3', text: "What would your partner do with a million dollars?", category: 'funny' },
    { id: 'f4', text: "What's your partner's guilty pleasure show?", category: 'funny' },
    { id: 'f5', text: "If your partner could have any superpower?", category: 'funny' },
    { id: 'f6', text: "What's your partner's most embarrassing moment?", category: 'funny' },
    { id: 'f7', text: "What celebrity does your partner secretly crush on?", category: 'funny' },
    { id: 'f8', text: "What's your partner's worst habit?", category: 'funny' },
    { id: 'f9', text: "If your partner were a food, what would they be?", category: 'funny' },
    { id: 'f10', text: "What's your partner's most ridiculous fear?", category: 'funny' }
  ],
  spicy: [
    { id: 'sp1', text: "Where's the weirdest place your partner has thought about you?", category: 'spicy' },
    { id: 'sp2', text: "What's your partner's biggest turn-on?", category: 'spicy' },
    { id: 'sp3', text: "What does your partner want to try but is too shy to ask?", category: 'spicy' },
    { id: 'sp4', text: "What's your partner's favorite physical feature of yours?", category: 'spicy' },
    { id: 'sp5', text: "What would your partner wear if they wanted to impress you?", category: 'spicy' },
    { id: 'sp6', text: "What's your partner's love language in the bedroom?", category: 'spicy' },
    { id: 'sp7', text: "What's the most attractive thing your partner does without realizing?", category: 'spicy' },
    { id: 'sp8', text: "What does your partner fantasize about?", category: 'spicy' },
    { id: 'sp9', text: "What's your partner's idea of a perfect date night?", category: 'spicy' },
    { id: 'sp10', text: "What would your partner do if you weren't watching?", category: 'spicy' }
  ]
};

// ==================== HELPER FUNCTIONS ====================
function generateRoomCode() {
  return Math.random().toString(36).substring(2, 8).toUpperCase();
}

function getRandomQuestions(category, count = 5) {
  const pool = questionBank[category] || questionBank.sweet;
  const shuffled = [...pool].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, count);
}

function calculateScore(p1Answers, p2Answers, question) {
  const multiplier = question.multiplier || 1;

  // p1Answers: { self: "Blue", partner: "Red" }
  // p2Answers: { self: "Green", partner: "Blue" }

  const p1GuessedP2 = p1Answers.partner.toLowerCase().trim();
  const p2Actual = p2Answers.self.toLowerCase().trim();
  const p2GuessedP1 = p2Answers.partner.toLowerCase().trim();
  const p1Actual = p1Answers.self.toLowerCase().trim();

  const p1Correct = p1GuessedP2 === p2Actual;
  const p2Correct = p2GuessedP1 === p1Actual;

  let p1Score = 0, p2Score = 0;
  let result = '';

  if (p1Correct && p2Correct) {
    p1Score = 20 * multiplier;
    p2Score = 20 * multiplier;
    result = 'perfect';
  } else if (p1Correct && !p2Correct) {
    p1Score = 5 * multiplier;
    p2Score = -5 * multiplier;
    result = 'partial';
  } else if (!p1Correct && p2Correct) {
    p1Score = -5 * multiplier;
    p2Score = 5 * multiplier;
    result = 'partial';
  } else {
    p1Score = -10 * multiplier;
    p2Score = -10 * multiplier;
    result = 'miss';
  }

  return { p1Score, p2Score, result, p1Correct, p2Correct };
}

// ==================== SOCKET.IO EVENTS ====================
io.on('connection', (socket) => {
  console.log('Player connected:', socket.id);

  // Create Room
  socket.on('create-room', ({ playerName, category }) => {
    const roomCode = generateRoomCode();
    const questions = getRandomQuestions(category, 5);

    const room = {
      code: roomCode,
      category: category,
      questions: questions,
      currentRound: 0,
      players: {},
      scores: {},
      answers: {},
      status: 'waiting',
      createdAt: Date.now()
    };

    room.players[socket.id] = {
      id: socket.id,
      name: playerName,
      isHost: true,
      ready: false
    };
    room.scores[socket.id] = 0;

    rooms.set(roomCode, room);
    players.set(socket.id, { roomCode, socket });
    socket.join(roomCode);

    socket.emit('room-created', { roomCode, playerId: socket.id });
    console.log(`Room ${roomCode} created by ${playerName}`);
  });

  // Join Room
  socket.on('join-room', ({ roomCode, playerName }) => {
    const room = rooms.get(roomCode);

    if (!room) {
      socket.emit('error', { message: 'Room not found' });
      return;
    }

    if (Object.keys(room.players).length >= 2) {
      socket.emit('error', { message: 'Room is full' });
      return;
    }

    room.players[socket.id] = {
      id: socket.id,
      name: playerName,
      isHost: false,
      ready: false
    };
    room.scores[socket.id] = 0;

    players.set(socket.id, { roomCode, socket });
    socket.join(roomCode);

    socket.emit('room-joined', { roomCode, playerId: socket.id });

    // Notify host that partner joined
    const hostId = Object.keys(room.players).find(id => room.players[id].isHost);
    if (hostId) {
      io.to(hostId).emit('partner-joined', { 
        partnerName: playerName,
        partnerId: socket.id 
      });
    }

    // If 2 players, start countdown
    if (Object.keys(room.players).length === 2) {
      room.status = 'starting';
      let countdown = 3;
      const interval = setInterval(() => {
        io.to(roomCode).emit('countdown', { count: countdown });
        countdown--;
        if (countdown < 0) {
          clearInterval(interval);
          startRound(roomCode);
        }
      }, 1000);
    }

    console.log(`${playerName} joined room ${roomCode}`);
  });

  // Submit Answers
  socket.on('submit-answers', ({ roomCode, answers }) => {
    const room = rooms.get(roomCode);
    if (!room) return;

    room.answers[socket.id] = answers;
    room.players[socket.id].ready = true;

    // Notify other player
    const otherPlayerId = Object.keys(room.players).find(id => id !== socket.id);
    if (otherPlayerId) {
      io.to(otherPlayerId).emit('partner-ready');
    }

    // Check if both ready
    const allReady = Object.values(room.players).every(p => p.ready);
    if (allReady) {
      revealAnswers(roomCode);
    }
  });

  // Next Round
  socket.on('next-round', ({ roomCode }) => {
    const room = rooms.get(roomCode);
    if (!room) return;

    // Reset ready states
    Object.values(room.players).forEach(p => p.ready = false);
    room.answers = {};

    startRound(roomCode);
  });

  // Send Reaction
  socket.on('send-reaction', ({ roomCode, emoji }) => {
    const room = rooms.get(roomCode);
    if (!room) return;

    // Broadcast to other player in room
    socket.to(roomCode).emit('partner-reaction', { emoji });
  });

  // Play Again
  socket.on('play-again', ({ roomCode }) => {
    const room = rooms.get(roomCode);
    if (!room) return;

    // Reset everything
    room.currentRound = 0;
    room.scores = {};
    Object.keys(room.players).forEach(id => {
      room.scores[id] = 0;
      room.players[id].ready = false;
    });
    room.answers = {};
    room.status = 'playing';

    // Get new questions
    room.questions = getRandomQuestions(room.category, 5);

    startRound(roomCode);
  });

  // Disconnect
  socket.on('disconnect', () => {
    const player = players.get(socket.id);
    if (player) {
      const room = rooms.get(player.roomCode);
      if (room) {
        io.to(player.roomCode).emit('partner-disconnected');
        rooms.delete(player.roomCode);
      }
      players.delete(socket.id);
    }
    console.log('Player disconnected:', socket.id);
  });
});

// ==================== GAME LOGIC ====================
function startRound(roomCode) {
  const room = rooms.get(roomCode);
  if (!room) return;

  room.currentRound++;

  if (room.currentRound > room.questions.length) {
    // Game over
    const playerIds = Object.keys(room.players);
    const results = playerIds.map(id => ({
      id,
      name: room.players[id].name,
      score: room.scores[id]
    }));

    const totalPossible = room.questions.reduce((sum, q) => sum + (20 * (q.multiplier || 1)), 0);
    const maxScore = Math.max(...results.map(r => r.score));
    const winner = results.find(r => r.score === maxScore);

    io.to(roomCode).emit('game-over', {
      results,
      totalRounds: room.questions.length,
      totalPossible,
      winner: winner ? winner.name : 'Tie!',
      syncPercentage: Math.round((maxScore / totalPossible) * 100)
    });

    room.status = 'finished';
    return;
  }

  const question = room.questions[room.currentRound - 1];

  io.to(roomCode).emit('round-start', {
    round: room.currentRound,
    totalRounds: room.questions.length,
    question: question,
    scores: room.scores
  });

  room.status = 'playing';
}

function revealAnswers(roomCode) {
  const room = rooms.get(roomCode);
  if (!room) return;

  const playerIds = Object.keys(room.players);
  const p1 = playerIds[0];
  const p2 = playerIds[1];

  const question = room.questions[room.currentRound - 1];
  const result = calculateScore(room.answers[p1], room.answers[p2], question);

  room.scores[p1] += result.p1Score;
  room.scores[p2] += result.p2Score;

  // Prepare reveal data
  const revealData = {
    round: room.currentRound,
    question: question,
    players: {},
    scores: room.scores,
    result: result.result,
    pointsEarned: {
      [p1]: result.p1Score,
      [p2]: result.p2Score
    }
  };

  playerIds.forEach(id => {
    revealData.players[id] = {
      name: room.players[id].name,
      answers: room.answers[id],
      score: room.scores[id],
      guessedCorrectly: id === p1 ? result.p1Correct : result.p2Correct
    };
  });

  // Emit to both players simultaneously
  io.to(roomCode).emit('reveal-answers', revealData);

  room.status = 'revealing';
}

// ==================== API ROUTES ====================

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', rooms: rooms.size, players: players.size });
});

// Get room info
app.get('/api/room/:code', (req, res) => {
  const room = rooms.get(req.params.code.toUpperCase());
  if (!room) return res.status(404).json({ error: 'Room not found' });

  res.json({
    code: room.code,
    status: room.status,
    playerCount: Object.keys(room.players).length,
    category: room.category
  });
});

// Stripe - Create checkout session
app.post('/api/create-checkout-session', async (req, res) => {
  // This requires Stripe setup - see README
  res.json({ 
    message: 'Stripe integration ready. Add your STRIPE_SECRET_KEY to .env',
    setupUrl: 'https://dashboard.stripe.com'
  });
});

// ==================== START SERVER ====================
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`\n🎮 SYNC OR SINK server running on http://localhost:${PORT}`);
  console.log(`📁 Open http://localhost:${PORT} in your browser\n`);
});

module.exports = { app, server, io };
