(() => {
  const chapter = parseChapterParam();
  if (!chapter) {
    window.location.replace('index.html');
    return;
  }

  const progress = loadProgress();
  const chProg = progress[chapter] || { unlocked: 1, done: [] };

  const titleEl = document.getElementById('levelChapterTitle');
  const gridEl = document.getElementById('levelGrid');

  const chapterLabel = `Bab ${chapter}: ${CHAPTER_NAMES[chapter] || ''}`;
  titleEl.textContent = chapterLabel;
  document.title = `${chapterLabel} - Turret Aljabar`;

  for (let lv = 1; lv <= TOTAL_LEVELS; lv++) {
    const isUnlocked = lv <= chProg.unlocked;
    const isDone = chProg.done.includes(lv);

    const btn = document.createElement('button');
    btn.className = 'level-btn' + (isDone ? ' done' : '');
    btn.disabled = !isUnlocked;

    if (isUnlocked) {
      btn.textContent = `${lv}`;
      btn.addEventListener('click', () => {
        window.location.href = `game.html?bab=${chapter}&level=${lv}`;
      });
    } else {
      btn.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>`;
    }

    gridEl.appendChild(btn);
  }
})();
