// Shared game constants, progress storage, and level scaling
const TOTAL_CHAPTERS = 3;
const CHAPTER_NAMES = {
  1: 'Dasar',
  2: 'Campuran',
  3: 'Distributif'
};
const TOTAL_LEVELS = 20;
const MAX_LIVES = 3;
const OVERHEAT_DURATION = 2.0; // seconds
const COUNTDOWN_SECONDS = 5;
const TYPE_CHAR_MS = 220; // delay per character in question
const OPTIONS_DELAY_MS = 1200; // delay after question finishes before showing options
const STORAGE_KEY = 'turret_aljabar_progress_v1';

function loadProgress() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        1: parsed[1] || { unlocked: 1, done: [] },
        2: parsed[2] || { unlocked: 1, done: [] },
        3: parsed[3] || { unlocked: 1, done: [] }
      };
    }
  } catch (_) {}
  return {
    1: { unlocked: 1, done: [] },
    2: { unlocked: 1, done: [] },
    3: { unlocked: 1, done: [] }
  };
}

function saveProgress(progress) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch (_) {}
}

function getLevelConfig(chapter, level) {
  // Gradually scale enemies (6 -> 15) and speed (24s -> 12.5s) across levels 1..20
  const totalEnemies = Math.min(15, 6 + Math.floor((level - 1) * 0.45));
  const baseTravel = chapter === 1 ? 24 : chapter === 2 ? 22 : 20.5;
  const travelSeconds = Math.max(12.5, baseTravel - (level - 1) * 0.45);
  return { totalEnemies, travelSeconds };
}

function parseChapterParam() {
  const params = new URLSearchParams(window.location.search);
  const bab = Number(params.get('bab'));
  if (!Number.isInteger(bab) || bab < 1 || bab > TOTAL_CHAPTERS) return null;
  return bab;
}

function parseLevelParam() {
  const params = new URLSearchParams(window.location.search);
  const level = Number(params.get('level'));
  if (!Number.isInteger(level) || level < 1 || level > TOTAL_LEVELS) return null;
  return level;
}
