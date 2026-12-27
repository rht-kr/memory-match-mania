(() => {
  const DIFFICULTIES = {
    easy: { label: "Easy", pairs: 6, next: "medium", nextLabel: "Try Medium Mode", hints: 1 },
    medium: { label: "Medium", pairs: 8, next: "hard", nextLabel: "Try Hard Mode", hints: 2 },
    hard: { label: "Hard", pairs: 12, next: "easy", nextLabel: "Play Easy Mode", hints: 3 },
  };

  const THEMES = {
    space: ["🚀", "⚡", "🛰️", "🪐", "🤖", "💻", "🔮", "🎧", "🧩", "🕹️", "🌌", "🛸"],
    arcade: ["💎", "🔥", "👑", "🎯", "🎲", "🌟", "🦄", "🍀", "🎵", "🏆", "🎨", "⚔️"],
    nature: ["🌙", "🌸", "🌊", "🦋", "🍁", "🌈", "🐬", "🌵", "🍓", "🦉", "☀️", "🍄"],
  };

  const STORAGE_KEY = "memory_match_mania_best_v1";

  const boardEl = document.getElementById("board");
  const movesEl = document.getElementById("moves-value");
  const timerEl = document.getElementById("timer-value");
  const matchesEl = document.getElementById("matches-value");
  const comboEl = document.getElementById("combo-value");
  const bestEl = document.getElementById("best-value");
  const comboToastEl = document.getElementById("combo-toast");
  const hintBtn = document.getElementById("hint-btn");
  const hintCountEl = document.getElementById("hint-count");
  const soundBtn = document.getElementById("sound-btn");
  const soundIconEl = document.getElementById("sound-icon");
  const installBtn = document.getElementById("install-btn");
  const installLabelEl = document.getElementById("install-label");
  const installModal = document.getElementById("install-modal");
  const installCloseBtn = document.getElementById("install-close-btn");
  const restartBtn = document.getElementById("restart-btn");
  const difficultyControls = document.getElementById("difficulty-controls");
  const themeControls = document.getElementById("theme-controls");
  const winModal = document.getElementById("win-modal");
  const winStarsEl = document.getElementById("win-stars");
  const winTitleEl = document.getElementById("win-title");
  const winSubtitleEl = document.getElementById("win-subtitle");
  const winMovesEl = document.getElementById("win-moves");
  const winTimeEl = document.getElementById("win-time");
  const winAccuracyEl = document.getElementById("win-accuracy");
  const winComboEl = document.getElementById("win-combo");
  const winRecordEl = document.getElementById("win-record");
  const playAgainBtn = document.getElementById("play-again-btn");
  const nextLevelBtn = document.getElementById("next-level-btn");
  const confettiCanvas = document.getElementById("confetti-canvas");

  let difficulty = "medium";
  let theme = "space";
  let soundEnabled = true;
  let audioCtx = null;

  let firstCard = null;
  let secondCard = null;
  let lockBoard = false;
  let isPeeking = false;
  let moves = 0;
  let matches = 0;
  let combo = 0;
  let maxCombo = 0;
  let hintsLeft = DIFFICULTIES.medium.hints;
  let seconds = 0;
  let timerId = null;
  let started = false;
  let toastTimer = null;
  let confettiFrame = null;
  let deferredInstallPrompt = null;

  function loadBestScores() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  }

  function saveBestScores(scores) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(scores));
    } catch {
      // Ignore storage errors (private mode / quota)
    }
  }

  function ensureAudio() {
    if (!soundEnabled) return null;
    if (!audioCtx) {
      const AudioContextCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextCtor) return null;
      audioCtx = new AudioContextCtor();
    }
    if (audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playTone(freq, duration, type = "sine", volume = 0.08, delay = 0) {
    const ctx = ensureAudio();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  const sfx = {
    flip: () => playTone(440, 0.08, "triangle", 0.06),
    match: (streak) => {
      const boost = Math.min(streak, 5) * 45;
      playTone(523 + boost, 0.14, "sine", 0.08, 0);
      playTone(659 + boost, 0.18, "sine", 0.08, 0.07);
    },
    mismatch: () => {
      playTone(230, 0.14, "sawtooth", 0.035, 0);
      playTone(190, 0.18, "sawtooth", 0.03, 0.08);
    },
    peek: () => {
      playTone(620, 0.12, "triangle", 0.055, 0);
      playTone(780, 0.16, "triangle", 0.055, 0.08);
    },
    win: () => {
      [523, 659, 784, 1046].forEach((note, i) => {
        playTone(note, 0.24, "triangle", 0.09, i * 0.09);
      });
    },
  };

  function formatTime(totalSeconds) {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }

  function shuffle(list) {
    const arr = [...list];
    for (let i = arr.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  function startTimer() {
    if (started) return;
    started = true;
    timerId = window.setInterval(() => {
      seconds += 1;
      timerEl.textContent = formatTime(seconds);
    }, 1000);
  }

  function stopTimer() {
    if (timerId !== null) {
      window.clearInterval(timerId);
      timerId = null;
    }
  }

  function showToast(message) {
    window.clearTimeout(toastTimer);
    comboToastEl.textContent = message;
    comboToastEl.classList.add("is-visible");
    toastTimer = window.setTimeout(() => {
      comboToastEl.classList.remove("is-visible");
    }, 1150);
  }

  function updateHud() {
    const totalPairs = DIFFICULTIES[difficulty].pairs;
    movesEl.textContent = String(moves);
    timerEl.textContent = formatTime(seconds);
    matchesEl.textContent = `${matches} / ${totalPairs}`;
    comboEl.textContent = `×${combo}`;
    hintCountEl.textContent = String(hintsLeft);
    hintBtn.disabled = hintsLeft <= 0 || isPeeking || matches === totalPairs;

    const best = loadBestScores()[difficulty];
    bestEl.textContent = best ? `${best.moves}m · ${formatTime(best.seconds)}` : "—";
  }

  function getCardEmblemMarkup() {
    if (theme === "arcade") {
      return `
        <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <rect x="14" y="14" width="36" height="36" rx="6" transform="rotate(45 32 32)" stroke="currentColor" stroke-opacity="0.7" stroke-width="1.8" />
          <rect x="20" y="20" width="24" height="24" rx="4" transform="rotate(45 32 32)" stroke="var(--card-accent-1)" stroke-opacity="0.85" stroke-width="1.4" />
          <path d="M32 10 L35 29 L54 32 L35 35 L32 54 L29 35 L10 32 L29 29 Z" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-opacity="0.45" stroke-width="1" />
          <circle cx="32" cy="32" r="4.5" fill="var(--card-accent-2)" />
        </svg>
      `;
    }
    if (theme === "nature") {
      return `
        <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <circle cx="32" cy="32" r="22" stroke="currentColor" stroke-opacity="0.45" stroke-width="1.5" stroke-dasharray="4 4" />
          <path d="M32 12 C40 20 40 28 32 32 C24 28 24 20 32 12 Z" fill="var(--card-accent-1)" fill-opacity="0.28" stroke="var(--card-accent-1)" stroke-width="1.4" />
          <path d="M32 52 C24 44 24 36 32 32 C40 36 40 44 32 52 Z" fill="var(--card-accent-1)" fill-opacity="0.28" stroke="var(--card-accent-1)" stroke-width="1.4" />
          <path d="M12 32 C20 24 28 24 32 32 C28 40 20 40 12 32 Z" fill="var(--card-accent-2)" fill-opacity="0.22" stroke="var(--card-accent-2)" stroke-width="1.4" />
          <path d="M52 32 C44 40 36 40 32 32 C36 24 44 24 52 32 Z" fill="var(--card-accent-2)" fill-opacity="0.22" stroke="var(--card-accent-2)" stroke-width="1.4" />
          <circle cx="32" cy="32" r="3.5" fill="#ffffff" />
        </svg>
      `;
    }
    return `
      <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <circle cx="32" cy="32" r="23" stroke="currentColor" stroke-opacity="0.42" stroke-width="1.4" stroke-dasharray="5 5" />
        <ellipse cx="32" cy="32" rx="22" ry="9" transform="rotate(-24 32 32)" stroke="var(--card-accent-1)" stroke-opacity="0.72" stroke-width="1.4" />
        <ellipse cx="32" cy="32" rx="22" ry="9" transform="rotate(24 32 32)" stroke="currentColor" stroke-opacity="0.58" stroke-width="1.4" />
        <path d="M32 16 L35.2 28.8 L48 32 L35.2 35.2 L32 48 L28.8 35.2 L16 32 L28.8 28.8 Z" fill="var(--card-accent-2)" fill-opacity="0.25" stroke="currentColor" stroke-width="1.4" />
        <circle cx="32" cy="32" r="3.2" fill="#ffffff" />
      </svg>
    `;
  }

  function createCard(symbol, index) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "card";
    btn.dataset.symbol = symbol;
    btn.dataset.index = String(index + 1);
    btn.style.setProperty("--i", String(index));
    btn.setAttribute("role", "gridcell");
    btn.setAttribute("aria-label", `Hidden card ${index + 1}`);
    const cardNumber = String(index + 1).padStart(2, "0");
    btn.innerHTML = `
      <span class="card__inner">
        <span class="card__face card__front" aria-hidden="true">
          <span class="card__corner card__corner--tl"></span>
          <span class="card__corner card__corner--tr"></span>
          <span class="card__corner card__corner--bl"></span>
          <span class="card__corner card__corner--br"></span>
          <span class="card__emblem">${getCardEmblemMarkup()}</span>
          <span class="card__num">${cardNumber}</span>
        </span>
        <span class="card__face card__back" aria-hidden="true">
          <span class="card__emoji">${symbol}</span>
        </span>
      </span>
    `;
    btn.addEventListener("click", () => handleFlip(btn));
    return btn;
  }

  function buildBoard() {
    stopTimer();
    stopConfetti();
    winModal.hidden = true;

    const config = DIFFICULTIES[difficulty];
    const symbols = THEMES[theme].slice(0, config.pairs);
    const deck = shuffle([...symbols, ...symbols]);

    firstCard = null;
    secondCard = null;
    lockBoard = false;
    isPeeking = false;
    moves = 0;
    matches = 0;
    combo = 0;
    maxCombo = 0;
    hintsLeft = config.hints;
    seconds = 0;
    started = false;

    boardEl.className = `board board--${difficulty} board--theme-${theme}`;
    boardEl.innerHTML = "";
    deck.forEach((symbol, index) => {
      boardEl.appendChild(createCard(symbol, index));
    });

    updateHud();
  }

  function resetSelection() {
    firstCard = null;
    secondCard = null;
    lockBoard = false;
  }

  function handleFlip(card) {
    if (lockBoard || isPeeking) return;
    if (card === firstCard || card.classList.contains("is-matched")) return;

    startTimer();
    sfx.flip();
    card.classList.add("is-flipped");
    card.setAttribute("aria-label", `Card ${card.dataset.symbol}`);

    if (!firstCard) {
      firstCard = card;
      return;
    }

    secondCard = card;
    lockBoard = true;
    moves += 1;

    if (firstCard.dataset.symbol === secondCard.dataset.symbol) {
      handleMatch();
    } else {
      handleMismatch();
    }
    updateHud();
  }

  function handleMatch() {
    matches += 1;
    combo += 1;
    maxCombo = Math.max(maxCombo, combo);
    sfx.match(combo);

    const a = firstCard;
    const b = secondCard;
    a.classList.add("is-matched");
    b.classList.add("is-matched");
    a.disabled = true;
    b.disabled = true;
    a.setAttribute("aria-label", `Matched ${a.dataset.symbol}`);
    b.setAttribute("aria-label", `Matched ${b.dataset.symbol}`);

    if (combo >= 2) {
      showToast(`🔥 ${combo}× Combo!`);
    }

    resetSelection();

    if (matches === DIFFICULTIES[difficulty].pairs) {
      window.setTimeout(handleWin, 360);
    }
  }

  function handleMismatch() {
    combo = 0;
    sfx.mismatch();

    const a = firstCard;
    const b = secondCard;
    a.classList.add("is-mismatch");
    b.classList.add("is-mismatch");

    window.setTimeout(() => {
      a.classList.remove("is-flipped", "is-mismatch");
      b.classList.remove("is-flipped", "is-mismatch");
      a.setAttribute("aria-label", `Hidden card ${a.dataset.index}`);
      b.setAttribute("aria-label", `Hidden card ${b.dataset.index}`);
      resetSelection();
    }, 760);
  }

  function computeStars(totalMoves, pairs) {
    if (totalMoves <= Math.ceil(pairs * 1.45)) return 3;
    if (totalMoves <= Math.ceil(pairs * 2.1)) return 2;
    return 1;
  }

  function handleWin() {
    stopTimer();
    sfx.win();
    launchConfetti();

    const config = DIFFICULTIES[difficulty];
    const stars = computeStars(moves, config.pairs);
    const accuracy = Math.min(100, Math.round((config.pairs / Math.max(moves, 1)) * 100));

    const allBest = loadBestScores();
    const prev = allBest[difficulty];
    const isRecord = !prev || moves < prev.moves || (moves === prev.moves && seconds < prev.seconds);
    if (isRecord) {
      allBest[difficulty] = { moves, seconds };
      saveBestScores(allBest);
    }
    updateHud();

    winStarsEl.textContent = "★".repeat(stars) + "☆".repeat(3 - stars);
    winTitleEl.textContent = stars === 3 ? "Memory Master!" : stars === 2 ? "Sharp Memory!" : "Round Cleared!";
    winSubtitleEl.textContent =
      stars === 3
        ? "Incredible recall — nearly flawless matching!"
        : `You cleared ${config.label} mode with ${accuracy}% accuracy.`;
    winMovesEl.textContent = String(moves);
    winTimeEl.textContent = formatTime(seconds);
    winAccuracyEl.textContent = `${accuracy}%`;
    winComboEl.textContent = `×${maxCombo}`;
    winRecordEl.hidden = !isRecord;
    nextLevelBtn.textContent = config.nextLabel;
    winModal.hidden = false;
    playAgainBtn.focus();
  }

  function triggerPeek() {
    const totalPairs = DIFFICULTIES[difficulty].pairs;
    if (hintsLeft <= 0 || isPeeking || lockBoard || matches === totalPairs) return;

    hintsLeft -= 1;
    isPeeking = true;
    sfx.peek();

    const hiddenCards = Array.from(boardEl.querySelectorAll(".card:not(.is-matched):not(.is-flipped)"));
    hiddenCards.forEach((card) => card.classList.add("is-peeking"));
    showToast("👀 Quick Peek!");
    updateHud();

    window.setTimeout(() => {
      hiddenCards.forEach((card) => card.classList.remove("is-peeking"));
      isPeeking = false;
      updateHud();
    }, 1050);
  }

  function setDifficulty(nextDiff) {
    if (!DIFFICULTIES[nextDiff] || nextDiff === difficulty) return;
    difficulty = nextDiff;
    difficultyControls.querySelectorAll(".seg-btn").forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.difficulty === nextDiff);
    });
    buildBoard();
  }

  function setTheme(nextTheme) {
    if (!THEMES[nextTheme] || nextTheme === theme) return;
    theme = nextTheme;
    themeControls.querySelectorAll(".seg-btn").forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.theme === nextTheme);
    });
    buildBoard();
  }

  function toggleSound() {
    soundEnabled = !soundEnabled;
    soundBtn.setAttribute("aria-pressed", String(soundEnabled));
    soundIconEl.textContent = soundEnabled ? "🔊" : "🔇";
    if (soundEnabled) sfx.flip();
  }

  // Lightweight confetti celebration
  function stopConfetti() {
    if (confettiFrame !== null) {
      window.cancelAnimationFrame(confettiFrame);
      confettiFrame = null;
    }
    const ctx = confettiCanvas.getContext("2d");
    if (ctx) ctx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
  }

  function launchConfetti() {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = confettiCanvas.getContext("2d");
    if (!ctx) return;

    const width = (confettiCanvas.width = window.innerWidth);
    const height = (confettiCanvas.height = window.innerHeight);
    const palette = ["#8b5cf6", "#67e8f9", "#f472b6", "#34d399", "#fbbf24", "#f3f5ff"];

    const pieces = Array.from({ length: 90 }, () => ({
      x: width / 2 + (Math.random() - 0.5) * 180,
      y: height * 0.38,
      vx: (Math.random() - 0.5) * 11,
      vy: -6 - Math.random() * 8,
      size: 6 + Math.random() * 6,
      rotation: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 0.2,
      color: palette[Math.floor(Math.random() * palette.length)],
      life: 1,
    }));

    function tick() {
      ctx.clearRect(0, 0, width, height);
      let alive = false;
      pieces.forEach((p) => {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.26;
        p.rotation += p.spin;
        p.life -= 0.01;
        if (p.life > 0 && p.y < height + 30) {
          alive = true;
          ctx.save();
          ctx.globalAlpha = Math.max(0, p.life);
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rotation);
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
          ctx.restore();
        }
      });
      if (alive) {
        confettiFrame = window.requestAnimationFrame(tick);
      } else {
        stopConfetti();
      }
    }

    stopConfetti();
    confettiFrame = window.requestAnimationFrame(tick);
  }

  // Event listeners
  difficultyControls.addEventListener("click", (event) => {
    const btn = event.target.closest("[data-difficulty]");
    if (btn) setDifficulty(btn.dataset.difficulty);
  });

  themeControls.addEventListener("click", (event) => {
    const btn = event.target.closest("[data-theme]");
    if (btn) setTheme(btn.dataset.theme);
  });

  hintBtn.addEventListener("click", triggerPeek);
  soundBtn.addEventListener("click", toggleSound);
  restartBtn.addEventListener("click", buildBoard);
  playAgainBtn.addEventListener("click", buildBoard);
  nextLevelBtn.addEventListener("click", () => {
    setDifficulty(DIFFICULTIES[difficulty].next);
  });

  document.addEventListener("keydown", (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const key = event.key.toLowerCase();
    if (key === "r") buildBoard();
    if (key === "h") triggerPeek();
    if (key === "m") toggleSound();
    if (key === "escape" && !winModal.hidden) buildBoard();
    if (key === "escape" && !installModal.hidden) installModal.hidden = true;
  });

  // PWA install & offline service worker
  function isStandaloneMode() {
    return window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
  }

  function markInstalled() {
    if (!installBtn) return;
    installBtn.classList.add("is-installed");
    installBtn.disabled = true;
    if (installLabelEl) installLabelEl.textContent = "Installed";
  }

  if (isStandaloneMode()) {
    markInstalled();
  }

  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredInstallPrompt = event;
  });

  window.addEventListener("appinstalled", () => {
    deferredInstallPrompt = null;
    markInstalled();
    showToast("✅ App Installed!");
  });

  if (installBtn) {
    installBtn.addEventListener("click", async () => {
      if (deferredInstallPrompt) {
        deferredInstallPrompt.prompt();
        const choice = await deferredInstallPrompt.userChoice;
        if (choice.outcome === "accepted") {
          markInstalled();
        }
        deferredInstallPrompt = null;
        return;
      }
      installModal.hidden = false;
      installCloseBtn?.focus();
    });
  }

  if (installCloseBtn) {
    installCloseBtn.addEventListener("click", () => {
      installModal.hidden = true;
    });
  }

  if (installModal) {
    installModal.addEventListener("click", (event) => {
      if (event.target === installModal) installModal.hidden = true;
    });
  }

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js").catch(() => {
        // Ignore registration errors in unsupported/local file contexts
      });
    });
  }

  buildBoard();
})();
