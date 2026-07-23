// ==================== GAME STATE ====================
const GameState = {
  socket: null,
  roomCode: null,
  playerId: null,
  playerName: '',
  partnerName: '',
  category: 'sweet',
  currentRound: 0,
  totalRounds: 5,
  score: 0,
  partnerScore: 0,
  isHost: false,
  freeRoundsLeft: 3,
  isPremium: false,
  questions: [],
  partnerReady: false,
  selfReady: false
};

// ==================== SOCKET CONNECTION ====================
function initSocket() {
  GameState.socket = io({
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionAttempts: 5
  });

  GameState.socket.on('connect', () => {
    console.log('Connected to server');
    showToast('Connected!', 'success');
  });

  GameState.socket.on('disconnect', () => {
    showToast('Disconnected. Reconnecting...', 'warning');
  });

  GameState.socket.on('room-created', ({ roomCode, playerId }) => {
    GameState.roomCode = roomCode;
    GameState.playerId = playerId;
    GameState.isHost = true;
    document.getElementById('room-code').textContent = roomCode;
    showScreen('screen-waiting');
    showToast('Room created! Share the code.', 'success');
  });

  GameState.socket.on('room-joined', ({ roomCode, playerId }) => {
    GameState.roomCode = roomCode;
    GameState.playerId = playerId;
    GameState.isHost = false;
    showToast('Joined room!', 'success');
  });

  GameState.socket.on('partner-joined', ({ partnerName, partnerId }) => {
    GameState.partnerName = partnerName;
    showToast(`${partnerName} joined!`, 'success');
  });

  GameState.socket.on('countdown', ({ count }) => {
    showToast(`Starting in ${count}...`, 'info');
  });

  GameState.socket.on('round-start', ({ round, totalRounds, question, scores }) => {
    GameState.currentRound = round;
    GameState.totalRounds = totalRounds;
    GameState.questions[round - 1] = question;
    GameState.partnerReady = false;
    GameState.selfReady = false;

    if (scores) {
      Object.entries(scores).forEach(([id, score]) => {
        if (id === GameState.playerId) GameState.score = score;
        else GameState.partnerScore = score;
      });
    }

    renderGameScreen(question);
  });

  GameState.socket.on('partner-ready', () => {
    GameState.partnerReady = true;
    document.getElementById('partner-status').innerHTML = `
      <div class="w-2 h-2 bg-green-400 rounded-full animate-pulse"></div>
      <span class="text-green-600 font-medium">Partner is ready!</span>
    `;

    if (GameState.selfReady) {
      document.getElementById('ready-btn').textContent = 'Revealing...';
    }
  });

  GameState.socket.on('reveal-answers', (data) => {
    renderRevealScreen(data);
  });

  GameState.socket.on('game-over', (data) => {
    renderFinalScreen(data);
  });

  GameState.socket.on('partner-disconnected', () => {
    showToast('Partner disconnected!', 'error');
    setTimeout(() => showScreen('screen-landing'), 2000);
  });

  GameState.socket.on('error', ({ message }) => {
    showToast(message, 'error');
  });

  // Listen for partner reactions
  GameState.socket.on('partner-reaction', ({ emoji }) => {
    showFloatingReaction(emoji);
  });
}

// ==================== SCREEN NAVIGATION ====================
function showScreen(screenId) {
  const screens = ['screen-landing', 'screen-vibe', 'screen-name', 'screen-waiting', 
                   'screen-join', 'screen-game', 'screen-reveal', 'screen-final'];

  screens.forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      if (id === screenId) {
        el.classList.remove('hidden');
        el.classList.add('animate-scale-in');
      } else {
        el.classList.add('hidden');
        el.classList.remove('animate-scale-in');
      }
    }
  });
}

function goToVibe() {
  showScreen('screen-vibe');
}

function showJoinScreen() {
  showScreen('screen-join');
}

// ==================== ROOM MANAGEMENT ====================
function createRoom(category) {
  if (!GameState.socket) initSocket();

  GameState.category = category;

  // Check if premium required
  if (category === 'spicy' && !GameState.isPremium) {
    showPremiumModal();
    return;
  }

  // Check free rounds
  if (GameState.freeRoundsLeft <= 0 && !GameState.isPremium) {
    showPremiumModal();
    return;
  }

  showScreen('screen-name');
}

function confirmName() {
  const nameInput = document.getElementById('player-name');
  const name = nameInput.value.trim();

  if (!name) {
    showToast('Please enter your name', 'error');
    return;
  }

  GameState.playerName = name;
  GameState.freeRoundsLeft--;
  updateFreeRoundsDisplay();

  GameState.socket.emit('create-room', {
    playerName: name,
    category: GameState.category
  });
}

function joinRoom() {
  const nameInput = document.getElementById('join-name');
  const codeInput = document.getElementById('join-code');
  const name = nameInput.value.trim();
  const code = codeInput.value.trim().toUpperCase();

  if (!name || !code) {
    showToast('Please fill in all fields', 'error');
    return;
  }

  if (!GameState.socket) initSocket();

  GameState.playerName = name;
  GameState.socket.emit('join-room', {
    roomCode: code,
    playerName: name
  });
}

function copyRoomCode() {
  const code = document.getElementById('room-code').textContent;
  navigator.clipboard.writeText(code).then(() => {
    showToast('Code copied!', 'success');
  });
}

function shareRoom() {
  const code = document.getElementById('room-code').textContent;
  const shareData = {
    title: 'Join my Sync or Sink game!',
    text: `Let's play Sync or Sink! Join with code: ${code}`,
    url: window.location.href
  };

  if (navigator.share) {
    navigator.share(shareData);
  } else {
    copyRoomCode();
  }
}

// ==================== GAMEPLAY ====================
function renderGameScreen(question) {
  showScreen('screen-game');

  // Update UI
  document.getElementById('current-round').textContent = GameState.currentRound;
  document.getElementById('total-rounds').textContent = GameState.totalRounds;
  document.getElementById('score-display').textContent = GameState.score;
  document.getElementById('progress-bar').style.width = `${(GameState.currentRound / GameState.totalRounds) * 100}%`;

  // Update question
  document.getElementById('question-text').textContent = `"${question.text}"`;

  // Update vibe badge
  const vibeConfig = {
    sweet: { emoji: '🌹', label: 'Sweet & Romantic', color: 'rose' },
    deep: { emoji: '🧠', label: 'Deep & Real', color: 'purple' },
    funny: { emoji: '😂', label: 'Funny & Silly', color: 'yellow' },
    spicy: { emoji: '🔥', label: 'Spicy & Flirty', color: 'orange' }
  };

  const vibe = vibeConfig[question.category] || vibeConfig.sweet;
  const badge = document.getElementById('vibe-badge');
  badge.textContent = `${vibe.emoji} ${vibe.label}`;
  badge.className = `px-3 py-1 rounded-full text-xs font-bold bg-${vibe.color}-100 text-${vibe.color}-600`;

  // Show multiplier badge for deep questions
  const multiplierBadge = document.getElementById('multiplier-badge');
  if (question.multiplier && question.multiplier > 1) {
    multiplierBadge.textContent = `${question.multiplier}x`;
    multiplierBadge.classList.remove('hidden');
  } else {
    multiplierBadge.classList.add('hidden');
  }

  // Reset inputs
  document.getElementById('answer-self').value = '';
  document.getElementById('answer-partner').value = '';
  document.getElementById('answer-self').focus();

  // Reset ready state
  GameState.selfReady = false;
  GameState.partnerReady = false;

  const btn = document.getElementById('ready-btn');
  btn.disabled = true;
  btn.textContent = 'Ready 💕';
  btn.className = 'w-full py-4 rounded-2xl font-display font-bold text-lg transition-all duration-300 bg-gray-300 text-gray-500 cursor-not-allowed';

  document.getElementById('partner-status').innerHTML = `
    <div class="w-2 h-2 bg-yellow-400 rounded-full animate-pulse"></div>
    <span id="partner-status-text">Partner is answering...</span>
  `;
}

function checkReady() {
  const self = document.getElementById('answer-self').value.trim();
  const partner = document.getElementById('answer-partner').value.trim();
  const btn = document.getElementById('ready-btn');

  if (self && partner) {
    btn.disabled = false;
    btn.className = 'w-full py-4 rounded-2xl font-display font-bold text-lg transition-all duration-300 btn-primary text-white shadow-lg';
  } else {
    btn.disabled = true;
    btn.className = 'w-full py-4 rounded-2xl font-display font-bold text-lg transition-all duration-300 bg-gray-300 text-gray-500 cursor-not-allowed';
  }
}

function submitAnswers() {
  const self = document.getElementById('answer-self').value.trim();
  const partner = document.getElementById('answer-partner').value.trim();

  if (!self || !partner) return;

  GameState.selfReady = true;

  GameState.socket.emit('submit-answers', {
    roomCode: GameState.roomCode,
    answers: { self, partner }
  });

  const btn = document.getElementById('ready-btn');
  btn.textContent = 'Waiting for partner...';
  btn.disabled = true;
  btn.className = 'w-full py-4 rounded-2xl font-display font-bold text-lg bg-yellow-100 text-yellow-700';

  document.getElementById('partner-status').innerHTML = `
    <div class="w-2 h-2 bg-blue-400 rounded-full animate-pulse"></div>
    <span class="text-blue-600 font-medium">You are ready! Waiting...</span>
  `;
}

// ==================== REVEAL SCREEN ====================
function renderRevealScreen(data) {
  showScreen('screen-reveal');

  const playerIds = Object.keys(data.players);
  const p1 = data.players[playerIds[0]];
  const p2 = data.players[playerIds[1]];

  // Determine which player is "us" vs "partner"
  const isP1 = playerIds[0] === GameState.playerId;
  const me = isP1 ? p1 : p2;
  const partner = isP1 ? p2 : p1;

  // Update P1 card (always show "me" first)
  document.getElementById('p1-name').textContent = me.name;
  document.getElementById('p1-avatar').textContent = me.name.charAt(0).toUpperCase();
  document.getElementById('p1-self').textContent = me.answers.self;
  document.getElementById('p1-partner').textContent = me.answers.partner;
  document.getElementById('p1-result').textContent = me.guessedCorrectly ? 'Guessed correctly!' : 'Missed it!';
  document.getElementById('p1-result').className = me.guessedCorrectly ? 'text-xs text-green-600 font-medium' : 'text-xs text-red-500 font-medium';
  document.getElementById('p1-check').textContent = me.guessedCorrectly ? '✅' : '❌';

  // Update P2 card
  document.getElementById('p2-name').textContent = partner.name;
  document.getElementById('p2-avatar').textContent = partner.name.charAt(0).toUpperCase();
  document.getElementById('p2-self').textContent = partner.answers.self;
  document.getElementById('p2-partner').textContent = partner.answers.partner;
  document.getElementById('p2-result').textContent = partner.guessedCorrectly ? 'Guessed correctly!' : 'Missed it!';
  document.getElementById('p2-result').className = partner.guessedCorrectly ? 'text-xs text-green-600 font-medium' : 'text-xs text-red-500 font-medium';
  document.getElementById('p2-check').textContent = partner.guessedCorrectly ? '✅' : '❌';

  // Result card
  const myPoints = data.pointsEarned[GameState.playerId];
  const resultCard = document.getElementById('result-card');
  const pointsEl = document.getElementById('points-earned');
  const resultText = document.getElementById('result-text');
  const resultDetail = document.getElementById('result-detail');

  pointsEl.textContent = (myPoints >= 0 ? '+' : '') + myPoints;

  if (data.result === 'perfect') {
    resultCard.className = 'rounded-2xl p-5 card-shadow mb-6 text-white animate-pop match-glow';
    resultCard.style.background = 'linear-gradient(135deg, #22c55e, #16a34a)';
    resultText.textContent = 'Perfect Sync! 💕';
    resultDetail.textContent = 'You both guessed each other right!';
    document.getElementById('reveal-emoji').textContent = '🎉';
    createConfetti();
  } else if (data.result === 'partial') {
    resultCard.className = 'rounded-2xl p-5 card-shadow mb-6 text-white animate-pop';
    resultCard.style.background = 'linear-gradient(135deg, #f59e0b, #d97706)';
    resultText.textContent = 'Partial Sync ⚡';
    resultDetail.textContent = 'One of you got it right!';
    document.getElementById('reveal-emoji').textContent = '⚡';
  } else {
    resultCard.className = 'rounded-2xl p-5 card-shadow mb-6 text-white animate-pop miss-glow';
    resultCard.style.background = 'linear-gradient(135deg, #ef4444, #dc2626)';
    resultText.textContent = 'Sunk! 💔';
    resultDetail.textContent = 'Neither of you guessed right. Oops!';
    document.getElementById('reveal-emoji').textContent = '💔';
  }

  // Update scores
  GameState.score = data.scores[GameState.playerId];
  if (playerIds[0] === GameState.playerId) {
    GameState.partnerScore = data.scores[playerIds[1]];
  } else {
    GameState.partnerScore = data.scores[playerIds[0]];
  }
}

function nextRound() {
  GameState.socket.emit('next-round', { roomCode: GameState.roomCode });
}

function sendReaction(emoji) {
  showFloatingReaction(emoji);
  // Send to partner via socket
  if (GameState.socket && GameState.roomCode) {
    GameState.socket.emit('send-reaction', {
      roomCode: GameState.roomCode,
      emoji: emoji
    });
  }
}

// ==================== FINAL SCREEN ====================
function renderFinalScreen(data) {
  showScreen('screen-final');

  // Animate sync percentage
  const syncPercentage = data.syncPercentage || 0;
  const circle = document.getElementById('sync-circle');
  const percentageEl = document.getElementById('sync-percentage');

  // Calculate stroke offset (283 is circumference)
  const offset = 283 - (283 * syncPercentage / 100);

  setTimeout(() => {
    circle.style.strokeDashoffset = offset;
  }, 300);

  // Animate number
  let current = 0;
  const interval = setInterval(() => {
    current += 2;
    if (current >= syncPercentage) {
      current = syncPercentage;
      clearInterval(interval);
    }
    percentageEl.textContent = current + '%';
  }, 30);

  // Render scores
  const scoresContainer = document.getElementById('final-scores');
  scoresContainer.innerHTML = '';

  data.results.forEach((player, index) => {
    const isMe = player.id === GameState.playerId;
    const div = document.createElement('div');
    div.className = 'flex items-center justify-between';
    div.innerHTML = `
      <div class="flex items-center gap-2">
        <span class="text-lg">${index === 0 ? '👤' : '💕'}</span>
        <span class="font-medium text-gray-700">${player.name} ${isMe ? '(You)' : ''}</span>
      </div>
      <span class="font-bold text-purple-600">${player.score} pts</span>
    `;
    scoresContainer.appendChild(div);
  });

  // Trigger confetti for good scores
  if (syncPercentage >= 70) {
    createConfetti();
  }
}

function playAgain() {
  GameState.socket.emit('play-again', { roomCode: GameState.roomCode });
}

function shareResult() {
  const text = `We scored ${document.getElementById('sync-percentage').textContent} in Sync or Sink! Can you beat us?`;

  if (navigator.share) {
    navigator.share({
      title: 'Sync or Sink Result',
      text: text,
      url: window.location.href
    });
  } else {
    navigator.clipboard.writeText(text);
    showToast('Result copied to clipboard!', 'success');
  }
}

// ==================== PREMIUM & MONETIZATION ====================
function showPremiumModal() {
  document.getElementById('premium-modal').classList.remove('hidden');
}

function hidePremiumModal() {
  document.getElementById('premium-modal').classList.add('hidden');
}

function subscribe(plan) {
  // In production, this would create a Stripe checkout session
  const prices = {
    weekly: '$4.99',
    monthly: '$9.99',
    lifetime: '$49.99'
  };

  showToast(`Redirecting to payment for ${plan} plan...`, 'info');

  // Demo: simulate success
  setTimeout(() => {
    GameState.isPremium = true;
    hidePremiumModal();
    showToast('Premium activated! Enjoy unlimited access.', 'success');
    updateFreeRoundsDisplay();
  }, 1500);
}

function showRewardedAd() {
  document.getElementById('rewarded-ad-modal').classList.remove('hidden');

  // Simulate ad progress
  let progress = 0;
  const bar = document.getElementById('ad-progress');
  const interval = setInterval(() => {
    progress += 10;
    bar.style.width = progress + '%';
    if (progress >= 100) {
      clearInterval(interval);
    }
  }, 500);
}

function completeRewardedAd() {
  document.getElementById('rewarded-ad-modal').classList.add('hidden');
  GameState.freeRoundsLeft++;
  updateFreeRoundsDisplay();
  showToast('+1 bonus round unlocked!', 'success');
}

function updateFreeRoundsDisplay() {
  const el = document.getElementById('free-rounds');
  const bar = document.getElementById('free-bar');

  if (GameState.isPremium) {
    el.textContent = '∞';
    el.className = 'text-3xl font-bold text-amber-500';
    bar.style.width = '100%';
    bar.className = 'bg-gradient-to-r from-amber-400 to-orange-500 h-2 rounded-full transition-all';
  } else {
    el.textContent = Math.max(0, GameState.freeRoundsLeft);
    const pct = (GameState.freeRoundsLeft / 3) * 100;
    bar.style.width = pct + '%';
  }
}

// ==================== UI HELPERS ====================
function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  const toast = document.createElement('div');

  const colors = {
    success: 'bg-green-500',
    error: 'bg-red-500',
    warning: 'bg-yellow-500',
    info: 'bg-purple-500'
  };

  toast.className = `${colors[type]} text-white px-4 py-2 rounded-xl shadow-lg text-sm font-medium animate-slide-up pointer-events-auto`;
  toast.textContent = message;

  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(-10px)';
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}

function showFloatingReaction(emoji) {
  const overlay = document.getElementById('reaction-overlay');
  const el = document.createElement('div');
  el.textContent = emoji;
  el.className = 'text-6xl animate-pop absolute';
  el.style.left = Math.random() * 80 + 10 + '%';
  el.style.top = Math.random() * 60 + 20 + '%';

  overlay.appendChild(el);

  setTimeout(() => {
    el.style.transition = 'all 1s ease-out';
    el.style.opacity = '0';
    el.style.transform = 'translateY(-100px) scale(1.5)';
    setTimeout(() => el.remove(), 1000);
  }, 500);
}

function createConfetti() {
  const colors = ['#f43f5e', '#a855f7', '#22c55e', '#f59e0b', '#3b82f6'];

  for (let i = 0; i < 50; i++) {
    const confetti = document.createElement('div');
    confetti.className = 'confetti';
    confetti.style.left = Math.random() * 100 + 'vw';
    confetti.style.top = '-10px';
    confetti.style.backgroundColor = colors[Math.floor(Math.random() * colors.length)];
    confetti.style.borderRadius = Math.random() > 0.5 ? '50%' : '0';
    confetti.style.width = Math.random() * 10 + 5 + 'px';
    confetti.style.height = Math.random() * 10 + 5 + 'px';
    confetti.style.animation = `particle-float ${Math.random() * 2 + 2}s ease-out forwards`;
    confetti.style.animationDelay = Math.random() * 0.5 + 's';

    document.body.appendChild(confetti);
    setTimeout(() => confetti.remove(), 4000);
  }
}

function confirmLeave() {
  if (confirm('Are you sure you want to leave? Your progress will be lost.')) {
    if (GameState.socket) {
      GameState.socket.disconnect();
    }
    location.reload();
  }
}

// ==================== INPUT LISTENERS ====================
document.addEventListener('DOMContentLoaded', () => {
  // Name input
  const nameInput = document.getElementById('player-name');
  const nameBtn = document.getElementById('name-btn');

  if (nameInput) {
    nameInput.addEventListener('input', (e) => {
      if (e.target.value.trim()) {
        nameBtn.disabled = false;
        nameBtn.className = 'w-full py-4 btn-primary text-white rounded-2xl font-display font-bold text-lg shadow-lg';
      } else {
        nameBtn.disabled = true;
        nameBtn.className = 'w-full py-4 bg-gray-300 text-gray-500 rounded-2xl font-display font-bold text-lg transition-all';
      }
    });
  }

  // Join inputs
  const joinName = document.getElementById('join-name');
  const joinCode = document.getElementById('join-code');
  const joinBtn = document.getElementById('join-btn');

  function checkJoinReady() {
    if (joinName.value.trim() && joinCode.value.trim()) {
      joinBtn.disabled = false;
      joinBtn.className = 'w-full py-4 btn-primary text-white rounded-2xl font-display font-bold text-lg shadow-lg';
    } else {
      joinBtn.disabled = true;
      joinBtn.className = 'w-full py-4 bg-gray-300 text-gray-500 rounded-2xl font-display font-bold text-lg transition-all';
    }
  }

  if (joinName) joinName.addEventListener('input', checkJoinReady);
  if (joinCode) joinCode.addEventListener('input', checkJoinReady);

  // Answer inputs - Enter key
  const answerSelf = document.getElementById('answer-self');
  const answerPartner = document.getElementById('answer-partner');

  if (answerSelf) {
    answerSelf.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') answerPartner.focus();
    });
  }

  if (answerPartner) {
    answerPartner.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') submitAnswers();
    });
  }

  // Initialize socket on page load
  initSocket();

  // Load saved state
  const saved = localStorage.getItem('sync-or-sink');
  if (saved) {
    const state = JSON.parse(saved);
    GameState.freeRoundsLeft = state.freeRoundsLeft || 3;
    GameState.isPremium = state.isPremium || false;
  }

  updateFreeRoundsDisplay();
});

// Save state before unload
window.addEventListener('beforeunload', () => {
  localStorage.setItem('sync-or-sink', JSON.stringify({
    freeRoundsLeft: GameState.freeRoundsLeft,
    isPremium: GameState.isPremium
  }));
});

// Handle visibility change (pause/resume)
document.addEventListener('visibilitychange', () => {
  if (document.hidden && GameState.socket) {
    // Optional: pause game logic
  }
});
