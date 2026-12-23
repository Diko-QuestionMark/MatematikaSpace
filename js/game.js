(() => {
  const chapter = parseChapterParam();
  const level = parseLevelParam();

  if (!chapter || !level) {
    window.location.replace('index.html');
    return;
  }

  const progress = loadProgress();
  const cfg = getLevelConfig(chapter, level);

  document.title = `Bab ${chapter} • ${level} - Turret Aljabar`;

  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');
  const arenaWrap = document.getElementById('arenaWrap');

  const heartsContainer = document.getElementById('heartsContainer');
  const stagePill = document.getElementById('stagePill');
  const progressText = document.getElementById('progressText');
  const muteBtn = document.getElementById('muteBtn');
  const pauseBtn = document.getElementById('pauseBtn');
  const pauseOverlay = document.getElementById('pauseOverlay');
  const resumeBtn = document.getElementById('resumeBtn');
  const pauseLevelsLink = document.getElementById('pauseLevelsLink');
  const soundOnIcon = document.getElementById('soundOnIcon');
  const soundOffIcon = document.getElementById('soundOffIcon');

  pauseLevelsLink.href = `levels.html?bab=${chapter}`;

  const overheatWrap = document.getElementById('overheatWrap');
  const overheatFill = document.getElementById('overheatFill');
  const questionBox = document.getElementById('questionBox');
  const answersGrid = document.getElementById('answersGrid');
  const ansButtons = Array.from(document.querySelectorAll('.ans-btn'));

  const countdownOverlay = document.getElementById('countdownOverlay');
  const countdownNumber = document.getElementById('countdownNumber');
  const countdownLabel = document.getElementById('countdownLabel');
  const endOverlay = document.getElementById('endOverlay');
  const endTitle = document.getElementById('endTitle');
  const endSub = document.getElementById('endSub');
  const endActions = document.getElementById('endActions');

  let countdownTimer = null;
  let typeTimer = null;
  let optionsRevealTimer = null;

  function clearSequenceTimers() {
    if (countdownTimer) {
      clearInterval(countdownTimer);
      countdownTimer = null;
    }
    if (typeTimer) {
      clearTimeout(typeTimer);
      typeTimer = null;
    }
    if (optionsRevealTimer) {
      clearTimeout(optionsRevealTimer);
      optionsRevealTimer = null;
    }
  }

  const state = {
    mode: 'countdown', // 'countdown' | 'playing' | 'spawning' | 'ended'
    paused: false,
    chapter,
    level,
    totalEnemies: cfg.totalEnemies,
    travelSeconds: cfg.travelSeconds,
    lives: MAX_LIVES,
    defeated: 0,
    question: null,
    optionsVisible: false,
    overheatTimer: 0,
    spawnDelay: 0,

    // Arena geometry (updated on resize)
    w: 800,
    h: 320,
    groundY: 250,
    turretX: 84,

    // Entities & FX
    enemy: null,
    turretRecoil: 0,
    turretFlash: 0,
    turretDamageFlash: 0,
    laser: null,
    particles: [],
    shake: 0,
    time: 0,
    smokeAccum: 0
  };

  function renderHearts() {
    heartsContainer.innerHTML = '';
    for (let i = 0; i < MAX_LIVES; i++) {
      const lost = i >= state.lives;
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('viewBox', '0 0 24 24');
      svg.setAttribute('class', 'heart-icon' + (lost ? ' lost' : ''));
      svg.innerHTML = `<path fill="#fb7185" d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/>`;
      heartsContainer.appendChild(svg);
    }
  }

  function updateHUD() {
    renderHearts();
    stagePill.textContent = `Bab ${state.chapter} • ${state.level}`;
    progressText.textContent = `${state.defeated} / ${state.totalEnemies}`;
  }

  function setButtonsLocked(locked) {
    ansButtons.forEach(btn => {
      btn.disabled = locked;
    });
  }

  function renderQuestion() {
    if (!state.question) return;
    if (typeTimer) {
      clearTimeout(typeTimer);
      typeTimer = null;
    }
    if (optionsRevealTimer) {
      clearTimeout(optionsRevealTimer);
      optionsRevealTimer = null;
    }

    state.optionsVisible = false;
    answersGrid.classList.add('options-hidden');
    setButtonsLocked(true);

    ansButtons.forEach((btn, i) => {
      btn.querySelector('.ans-text').textContent = state.question.options[i];
      btn.classList.remove('correct', 'wrong');
    });

    const fullText = state.question.text;
    questionBox.innerHTML = '';

    // Pre-render all characters invisibly so centered text never shifts
    const spans = [];
    for (let i = 0; i < fullText.length; i++) {
      const ch = fullText[i];
      const span = document.createElement('span');
      if (ch === ' ') {
        span.className = 'q-char space';
        span.innerHTML = '&nbsp;';
      } else {
        span.className = 'q-char';
        span.textContent = ch;
      }
      questionBox.appendChild(span);
      spans.push({ span, ch });
    }

    let idx = 0;
    function revealNext() {
      if (state.mode !== 'playing') return;
      if (state.paused) {
        typeTimer = setTimeout(revealNext, 120);
        return;
      }
      if (idx < spans.length) {
        const { span, ch } = spans[idx];
        span.classList.add('visible');
        idx++;
        const delay = ch === ' ' ? 80 : TYPE_CHAR_MS;
        typeTimer = setTimeout(revealNext, delay);
      } else {
        const waitOptions = () => {
          if (state.mode !== 'playing') return;
          if (state.paused) {
            optionsRevealTimer = setTimeout(waitOptions, 120);
            return;
          }
          state.optionsVisible = true;
          answersGrid.classList.remove('options-hidden');
          setButtonsLocked(state.overheatTimer > 0);
        };
        optionsRevealTimer = setTimeout(waitOptions, OPTIONS_DELAY_MS);
      }
    }

    // Wait one frame so initial opacity:0 state commits before transitioning
    typeTimer = setTimeout(revealNext, 20);
  }

  function startCountdown() {
    clearSequenceTimers();
    state.mode = 'countdown';
    let remaining = COUNTDOWN_SECONDS;
    countdownOverlay.classList.remove('hidden');

    const showCount = (val, label, isGo = false) => {
      countdownNumber.textContent = val;
      countdownLabel.textContent = label;
      countdownNumber.style.animation = 'none';
      void countdownNumber.offsetWidth;
      countdownNumber.style.animation = '';
      SoundFX.playTick(isGo);
    };

    showCount(remaining, 'Bersiap...', false);

    countdownTimer = setInterval(() => {
      if (state.paused) return;
      remaining -= 1;
      if (remaining > 0) {
        showCount(remaining, 'Bersiap...', false);
      } else {
        clearInterval(countdownTimer);
        countdownTimer = null;
        countdownOverlay.classList.add('hidden');
        SoundFX.playTick(true);
        spawnNextEnemy();
      }
    }, 1000);
  }

  function spawnNextEnemy() {
    state.mode = 'playing';
    state.question = generateQuestion(state.chapter);
    renderQuestion();

    const startX = state.w + 36;
    const targetX = state.turretX + 54;
    const speed = (startX - targetX) / state.travelSeconds;

    state.enemy = {
      x: startX,
      y: state.groundY - 46,
      radius: 24,
      speed,
      bobOffset: Math.random() * Math.PI * 2
    };
  }

  function handleAnswer(index) {
    if (state.mode !== 'playing' || !state.optionsVisible || state.overheatTimer > 0 || !state.enemy) return;

    const chosen = state.question.options[index];
    const btn = ansButtons[index];

    if (chosen === state.question.correct) {
      btn.classList.add('correct');
      setButtonsLocked(true);

      const muzzleX = state.turretX + 46;
      const muzzleY = state.groundY - 46;
      const targetX = state.enemy.x;
      const targetY = state.enemy.y;

      state.laser = {
        x1: muzzleX,
        y1: muzzleY,
        x2: targetX,
        y2: targetY,
        life: 0.24,
        maxLife: 0.24
      };

      state.turretRecoil = 14;
      state.turretFlash = 0.14;
      state.shake = 7;

      spawnExplosion(targetX, targetY, '#fb7185', '#f97316', 26);
      SoundFX.playLaser();
      SoundFX.playExplosion();

      state.enemy = null;
      state.defeated += 1;
      updateHUD();

      if (state.defeated >= state.totalEnemies) {
        state.mode = 'ended';
        const chProg = progress[state.chapter];
        if (!chProg.done.includes(state.level)) {
          chProg.done.push(state.level);
        }
        if (state.level < TOTAL_LEVELS && chProg.unlocked <= state.level) {
          chProg.unlocked = state.level + 1;
        }
        saveProgress(progress);
        setTimeout(() => showEndModal(true), 520);
      } else {
        state.mode = 'spawning';
        state.spawnDelay = 0.5;
      }
    } else {
      btn.classList.remove('wrong');
      void btn.offsetWidth;
      btn.classList.add('wrong');

      state.overheatTimer = OVERHEAT_DURATION;
      setButtonsLocked(true);
      overheatWrap.classList.add('active');
      questionBox.classList.add('overheated');
      SoundFX.playOverheat();

      // Load a new question right after showing wrong feedback
      setTimeout(() => {
        if (state.mode !== 'playing' || !state.enemy) return;
        state.question = generateQuestion(state.chapter);
        renderQuestion();
      }, 450);
    }
  }

  function handleEnemyCollision() {
    if (!state.enemy) return;
    const ex = state.enemy.x;
    const ey = state.enemy.y;

    spawnExplosion(ex, ey, '#ef4444', '#fb923c', 24);
    SoundFX.playDamage();

    state.enemy = null;
    state.lives -= 1;
    state.turretDamageFlash = 0.35;
    state.shake = 12;
    updateHUD();

    state.overheatTimer = 0;
    overheatWrap.classList.remove('active');
    questionBox.classList.remove('overheated');

    if (state.lives <= 0) {
      state.mode = 'ended';
      setButtonsLocked(true);
      setTimeout(() => showEndModal(false), 450);
    } else {
      state.mode = 'spawning';
      state.spawnDelay = 0.55;
    }
  }

  function showEndModal(won) {
    endActions.innerHTML = '';

    if (won) {
      SoundFX.playWin();
      endTitle.textContent = 'Selesai!';
      endTitle.className = 'end-title win';
      endSub.textContent = `Bab ${state.chapter} • Level ${state.level}`;

      if (state.level < TOTAL_LEVELS) {
        const nextBtn = document.createElement('a');
        nextBtn.className = 'action-btn primary';
        nextBtn.textContent = 'Lanjut';
        nextBtn.href = `game.html?bab=${state.chapter}&level=${state.level + 1}`;
        endActions.appendChild(nextBtn);
      } else {
        const replayBtn = document.createElement('a');
        replayBtn.className = 'action-btn primary';
        replayBtn.textContent = 'Ulang';
        replayBtn.href = `game.html?bab=${state.chapter}&level=${state.level}`;
        endActions.appendChild(replayBtn);
      }
    } else {
      endTitle.textContent = 'Kalah';
      endTitle.className = 'end-title lose';
      endSub.textContent = `Bab ${state.chapter} • Level ${state.level}`;

      const retryBtn = document.createElement('a');
      retryBtn.className = 'action-btn primary';
      retryBtn.textContent = 'Ulang';
      retryBtn.href = `game.html?bab=${state.chapter}&level=${state.level}`;
      endActions.appendChild(retryBtn);
    }

    const levelsBtn = document.createElement('a');
    levelsBtn.className = 'action-btn secondary';
    levelsBtn.textContent = 'Level';
    levelsBtn.href = `levels.html?bab=${state.chapter}`;
    endActions.appendChild(levelsBtn);

    endOverlay.classList.remove('hidden');
  }

  function spawnExplosion(x, y, colorA, colorB, count) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 60 + Math.random() * 220;
      state.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 2.5 + Math.random() * 4.5,
        color: Math.random() < 0.5 ? colorA : colorB,
        life: 0.35 + Math.random() * 0.35,
        maxLife: 0.7,
        type: 'spark'
      });
    }
  }

  function spawnOverheatSmoke() {
    const x = state.turretX + 18 + (Math.random() - 0.5) * 26;
    const y = state.groundY - 56;
    state.particles.push({
      x,
      y,
      vx: (Math.random() - 0.5) * 25,
      vy: -35 - Math.random() * 45,
      size: 4 + Math.random() * 5,
      color: Math.random() < 0.35 ? '#fb7185' : '#94a3b8',
      life: 0.55 + Math.random() * 0.3,
      maxLife: 0.85,
      type: 'smoke'
    });
  }

  function resizeCanvas() {
    const rect = arenaWrap.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(rect.width * dpr);
    canvas.height = Math.floor(rect.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const prevW = state.w;
    state.w = rect.width;
    state.h = rect.height;
    state.groundY = Math.round(state.h * 0.78);
    state.turretX = Math.max(58, Math.min(96, state.w * 0.13));

    if (state.enemy && prevW > 0) {
      state.enemy.x = (state.enemy.x / prevW) * state.w;
      state.enemy.y = state.groundY - 46;
    }
  }

  function togglePause() {
    if (state.mode === 'ended') return;
    state.paused = !state.paused;
    pauseOverlay.classList.toggle('hidden', !state.paused);
  }

  function update(dt) {
    if (state.paused) return;
    state.time += dt;

    if (state.overheatTimer > 0) {
      state.overheatTimer = Math.max(0, state.overheatTimer - dt);
      const pct = (state.overheatTimer / OVERHEAT_DURATION) * 100;
      overheatFill.style.transform = `scaleX(${pct / 100})`;

      state.smokeAccum += dt;
      if (state.smokeAccum >= 0.09) {
        state.smokeAccum = 0;
        spawnOverheatSmoke();
      }

      if (state.overheatTimer === 0) {
        overheatWrap.classList.remove('active');
        questionBox.classList.remove('overheated');
        ansButtons.forEach(b => b.classList.remove('wrong'));
        if (state.mode === 'playing') {
          setButtonsLocked(false);
        }
      }
    }

    if (state.mode === 'spawning') {
      state.spawnDelay -= dt;
      if (state.spawnDelay <= 0) {
        spawnNextEnemy();
      }
    }

    if (state.enemy && state.mode === 'playing' && state.optionsVisible) {
      state.enemy.x -= state.enemy.speed * dt;
      if (state.enemy.x <= state.turretX + 52) {
        handleEnemyCollision();
      }
    }

    if (state.turretRecoil > 0) state.turretRecoil = Math.max(0, state.turretRecoil - dt * 60);
    if (state.turretFlash > 0) state.turretFlash = Math.max(0, state.turretFlash - dt);
    if (state.turretDamageFlash > 0) state.turretDamageFlash = Math.max(0, state.turretDamageFlash - dt);
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 32);
    if (state.laser) {
      state.laser.life -= dt;
      if (state.laser.life <= 0) state.laser = null;
    }

    for (let i = state.particles.length - 1; i >= 0; i--) {
      const p = state.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        state.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.type === 'spark') {
        p.vx *= 0.94;
        p.vy *= 0.94;
      } else {
        p.size += dt * 7;
      }
    }
  }

  function drawTurret(x, gy) {
    const isOverheated = state.overheatTimer > 0;
    const isDamaged = state.turretDamageFlash > 0;
    const recoil = state.turretRecoil;

    const accent = isDamaged || isOverheated ? '#ef4444' : '#22d3ee';
    const glow = isDamaged || isOverheated ? 'rgba(239, 68, 68, 0.55)' : 'rgba(34, 211, 238, 0.55)';

    ctx.save();

    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x - 32, gy);
    ctx.lineTo(x - 22, gy - 26);
    ctx.lineTo(x + 22, gy - 26);
    ctx.lineTo(x + 32, gy);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    const bx = x + 6 - recoil;
    const by = gy - 54;
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(bx, by, 40, 16, 4);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = accent;
    ctx.shadowColor = glow;
    ctx.shadowBlur = 10;
    ctx.fillRect(bx + 8, by + 6, 24, 4);
    ctx.shadowBlur = 0;

    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x - recoil * 0.3, gy - 44, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    const pulse = 0.75 + Math.sin(state.time * 5) * 0.25;
    ctx.fillStyle = accent;
    ctx.shadowColor = glow;
    ctx.shadowBlur = 14 * pulse;
    ctx.beginPath();
    ctx.arc(x + 4 - recoil * 0.3, gy - 44, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    if (state.turretFlash > 0) {
      const r = 18 * (state.turretFlash / 0.14);
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = '#22d3ee';
      ctx.shadowBlur = 20;
      ctx.beginPath();
      ctx.arc(x + 48 - recoil, gy - 46, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    }

    ctx.restore();
  }

  function drawEnemy(e) {
    const hoverY = e.y + Math.sin(state.time * 5.5 + e.bobOffset) * 5;
    ctx.save();

    ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
    ctx.beginPath();
    ctx.ellipse(e.x, state.groundY + 2, 20, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(249, 115, 22, 0.75)';
    ctx.shadowColor = '#f97316';
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.ellipse(e.x + 24, hoverY, 8 + Math.sin(state.time * 28) * 3, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.fillStyle = '#1e1b2e';
    ctx.strokeStyle = '#fb7185';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(e.x - 24, hoverY);
    ctx.lineTo(e.x - 12, hoverY - 18);
    ctx.lineTo(e.x + 14, hoverY - 18);
    ctx.lineTo(e.x + 22, hoverY);
    ctx.lineTo(e.x + 14, hoverY + 18);
    ctx.lineTo(e.x - 12, hoverY + 18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fb7185';
    ctx.shadowColor = 'rgba(251, 113, 133, 0.85)';
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.roundRect(e.x - 16, hoverY - 5, 14, 10, 4);
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.restore();
  }

  function draw() {
    const w = state.w;
    const h = state.h;
    const gy = state.groundY;

    ctx.clearRect(0, 0, w, h);
    ctx.save();

    if (state.shake > 0.2) {
      const sx = (Math.random() - 0.5) * state.shake;
      const sy = (Math.random() - 0.5) * state.shake;
      ctx.translate(sx, sy);
    }

    const floorGrad = ctx.createLinearGradient(0, gy, 0, h);
    floorGrad.addColorStop(0, 'rgba(34, 211, 238, 0.09)');
    floorGrad.addColorStop(1, 'rgba(7, 11, 20, 0.95)');
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, gy, w, h - gy);

    ctx.strokeStyle = 'rgba(34, 211, 238, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(w, gy);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(34, 211, 238, 0.08)';
    ctx.lineWidth = 1;
    const spacing = 48;
    const offset = (state.time * 18) % spacing;
    for (let x = -offset; x < w + spacing; x += spacing) {
      ctx.beginPath();
      ctx.moveTo(x, gy);
      ctx.lineTo(x - (w * 0.5 - x) * 0.35, h);
      ctx.stroke();
    }

    if (state.laser) {
      const alpha = Math.max(0, state.laser.life / state.laser.maxLife);
      ctx.save();
      ctx.lineCap = 'round';

      ctx.strokeStyle = `rgba(34, 211, 238, ${alpha * 0.45})`;
      ctx.lineWidth = 18 * alpha;
      ctx.beginPath();
      ctx.moveTo(state.laser.x1, state.laser.y1);
      ctx.lineTo(state.laser.x2, state.laser.y2);
      ctx.stroke();

      ctx.strokeStyle = `rgba(255, 255, 255, ${alpha})`;
      ctx.lineWidth = 5 * alpha;
      ctx.beginPath();
      ctx.moveTo(state.laser.x1, state.laser.y1);
      ctx.lineTo(state.laser.x2, state.laser.y2);
      ctx.stroke();
      ctx.restore();
    }

    drawTurret(state.turretX, gy);

    if (state.enemy) {
      drawEnemy(state.enemy);
    }

    for (const p of state.particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = p.type === 'smoke' ? alpha * 0.45 : alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }

  let lastTime = 0;
  function loop(timestamp) {
    if (!lastTime) lastTime = timestamp;
    const dt = Math.min((timestamp - lastTime) / 1000, 0.05);
    lastTime = timestamp;

    update(dt);
    draw();
    requestAnimationFrame(loop);
  }

  ansButtons.forEach((btn, idx) => {
    btn.addEventListener('click', () => handleAnswer(idx));
  });

  pauseBtn.addEventListener('click', togglePause);
  resumeBtn.addEventListener('click', togglePause);

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
      togglePause();
      return;
    }
    if (state.paused || state.mode !== 'playing' || !state.optionsVisible) return;
    if (e.key === '1') handleAnswer(0);
    else if (e.key === '2') handleAnswer(1);
    else if (e.key === '3') handleAnswer(2);
    else if (e.key === '4') handleAnswer(3);
  });

  muteBtn.addEventListener('click', () => {
    const nextMuted = !SoundFX.isMuted();
    SoundFX.setMuted(nextMuted);
    muteBtn.classList.toggle('muted', nextMuted);
    soundOnIcon.style.display = nextMuted ? 'none' : 'block';
    soundOffIcon.style.display = nextMuted ? 'block' : 'none';
  });

  window.addEventListener('resize', resizeCanvas);
  window.onload = () => {
    updateHUD();
    questionBox.textContent = '';
    answersGrid.classList.add('options-hidden');
    setButtonsLocked(true);
    resizeCanvas();
    startCountdown();
    requestAnimationFrame(loop);
  };
})();
