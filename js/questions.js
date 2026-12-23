// Algebra Question Generator (Grade 7 SMP)
const VARS = ['x', 'y', 'a', 'b', 'm', 'p'];
const VAR_PAIRS = [
  ['x', 'y'],
  ['a', 'b'],
  ['m', 'n'],
  ['p', 'q']
];

function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function shuffle(arr) {
  const copy = arr.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// Clean coefficient formatting: 1x -> x, -1x -> -x
function term(coeff, v) {
  if (coeff === 1) return v;
  if (coeff === -1) return '-' + v;
  return `${coeff}${v}`;
}

function buildChoiceSet(qText, correct, candidates) {
  const uniqueWrong = [];
  for (const c of shuffle(candidates)) {
    if (c !== correct && !uniqueWrong.includes(c)) {
      uniqueWrong.push(c);
    }
    if (uniqueWrong.length === 3) break;
  }
  const options = shuffle([correct, ...uniqueWrong]);
  return {
    text: `${qText} = ?`,
    correct,
    options
  };
}

// Bab 1: Penjumlahan suku sejenis
function genChapter1() {
  const v = pick(VARS);
  const a = randInt(1, 9);
  const b = randInt(1, 9);
  const sum = a + b;

  const qText = `${term(a, v)} + ${term(b, v)}`;
  const correct = term(sum, v);

  const candidates = [
    term(sum + 1, v),
    term(Math.max(1, sum - 1), v),
    `${sum}${v}²`,
    term(a * b, v)
  ];

  return buildChoiceSet(qText, correct, candidates);
}

// Bab 2: Pengurangan & beda variabel
function genChapter2() {
  const type = Math.random() < 0.45 ? 'sub' : 'twoVar';

  if (type === 'sub') {
    const v = pick(VARS);
    const b = randInt(1, 6);
    const diff = randInt(1, 7);
    const a = b + diff;

    const qText = `${term(a, v)} - ${term(b, v)}`;
    const correct = term(diff, v);

    const candidates = [
      term(diff + 1, v),
      term(a + b, v),
      term(Math.max(1, diff - 1), v),
      `${diff}`
    ];
    return buildChoiceSet(qText, correct, candidates);
  } else {
    const [v1, v2] = pick(VAR_PAIRS);
    const isAdd = Math.random() < 0.55;
    const b = randInt(1, 6);
    let a, c, res1;

    if (isAdd) {
      a = randInt(1, 6);
      c = randInt(1, 5);
      res1 = a + c;
      const qText = `${term(a, v1)} + ${term(b, v2)} + ${term(c, v1)}`;
      const correct = `${term(res1, v1)} + ${term(b, v2)}`;

      const candidates = [
        `${term(res1 + b, v1 + v2)}`,
        `${term(a, v1)} + ${term(b + c, v2)}`,
        `${term(res1 + 1, v1)} + ${term(b, v2)}`,
        `${term(Math.max(1, res1 - 1), v1)} + ${term(b, v2)}`
      ];
      return buildChoiceSet(qText, correct, candidates);
    } else {
      c = randInt(1, 4);
      res1 = randInt(1, 5);
      a = c + res1;
      const qText = `${term(a, v1)} + ${term(b, v2)} - ${term(c, v1)}`;
      const correct = `${term(res1, v1)} + ${term(b, v2)}`;

      const candidates = [
        `${term(a + c, v1)} + ${term(b, v2)}`,
        `${term(res1, v1)} - ${term(b, v2)}`,
        `${term(res1 + 1, v1)} + ${term(b, v2)}`,
        `${term(res1 + b, v1 + v2)}`
      ];
      return buildChoiceSet(qText, correct, candidates);
    }
  }
}

// Bab 3: Distributif (perkalian kurung)
function genChapter3() {
  const v = pick(VARS);
  const k = randInt(2, 5);
  const a = randInt(1, 4);
  const b = randInt(1, 5);
  const isPlus = Math.random() < 0.55;
  const sign = isPlus ? '+' : '-';
  const oppSign = isPlus ? '-' : '+';

  const qText = `${k}(${term(a, v)} ${sign} ${b})`;
  const ka = k * a;
  const kb = k * b;
  const correct = `${term(ka, v)} ${sign} ${kb}`;

  const candidates = [
    `${term(ka, v)} ${sign} ${b}`,
    `${term(k + a, v)} ${sign} ${k + b}`,
    `${term(ka, v)} ${oppSign} ${kb}`,
    `${term(ka, v)} ${sign} ${kb + k}`
  ];

  return buildChoiceSet(qText, correct, candidates);
}

function generateQuestion(chapter) {
  if (chapter === 1) return genChapter1();
  if (chapter === 2) return genChapter2();
  return genChapter3();
}
