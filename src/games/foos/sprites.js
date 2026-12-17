/* Foos — original 8-bit sprites. Each grid is 16 x 16 pixels. */

export const CREATURE_SPRITES = {
  cindkit: {
    palette: { k: '#241126', o: '#e8622a', y: '#ffd166', r: '#b33726', w: '#fff1cf', e: '#241126' },
    rows: [
      '...y........y...',
      '..yoy......yoy..',
      '..oyok....koyo..',
      '..ookkkkkkkkoo..',
      '.oooooooooooooo.',
      '.oooyyyyyyyyooo.',
      '.oooyeyyyyeyooo.',
      '.oooyykyykyyooo.',
      '..ooykwwwwkyoo..',
      '...okwwwwwwko...',
      '...okwwkkwwko...',
      '..ooookkkkoooo..',
      '...oorrrrrroo...',
      '..oooroyyorooo..',
      '..ooorrrrrrooo..',
      '..kkkk....kkkk..',
    ],
  },
  pyrelope: {
    palette: { k: '#241126', o: '#e8622a', y: '#ffd166', r: '#b33726', w: '#fff1cf', e: '#241126' },
    rows: [
      '..y..........y..',
      '.yyy........yyy.',
      '.yoy........yoy.',
      '..oyy......yyo..',
      '...oyyooooyyo...',
      '...oooooooooo...',
      '..oyooooooooyo..',
      '..oyeyooooyeyo..',
      '..ooywwwwwwyoo..',
      '..oykwwwwwwkyo..',
      '.ookkwwwwwwkkoo.',
      '..ooorwwwwrooo..',
      '..oorrrrrrrroo..',
      '.oorrrryyrrrroo.',
      '..oo.oo..oo.oo..',
      '..kk.kk..kk.kk..',
    ],
  },
  dewfin: {
    palette: { k: '#101b33', b: '#2a5fa8', c: '#5cc8e8', l: '#c3f6ff', w: '#f4fdff', e: '#101b33' },
    rows: [
      '.......l........',
      '......lcl.......',
      '.......l........',
      '....kkkkkkkk....',
      '...kcccccccck...',
      '..kccbbbbbbcck..',
      '.kccbbbbbbbbcck.',
      '.kccbwwwwwwbcck.',
      '.kccbwkbbkwbcck.',
      '..kcbbwkkwbbck..',
      '..kccbbbbbbcck..',
      '...kcccbbccck...',
      '....kcccccck....',
      '...k.kcccck.k...',
      '..kbk.kcck.kbk..',
      '...kk..kk..kk...',
    ],
  },
  tidelisk: {
    palette: { k: '#101b33', b: '#2a5fa8', c: '#43b6d6', l: '#bff5ff', w: '#f4fdff', e: '#101b33', y: '#ffd166' },
    rows: [
      '...kkkkk........',
      '..kyylyyk.......',
      '..kcllylyk......',
      '.kccbwwwwck.....',
      '.kcbwwkwwkwck...',
      '.kcbwwwwwwwck...',
      '..kcbwwwwwwk....',
      '...kccbbbck.....',
      '....kccbck..kk..',
      '.....kccck..kcck',
      '......kcck..kcck',
      '.kk...kcck..kcck',
      'kcck..kcccccclk.',
      'kccck..kccccck..',
      '.kccckkkkccck...',
      '..kkcccccckk....',
    ],
  },
  mossprig: {
    palette: { k: '#142019', g: '#4d9a4a', l: '#a6e36b', d: '#2e6b3c', b: '#d9b47a', w: '#fff1cf', e: '#142019', r: '#e88a9b' },
    rows: [
      '.......ll.......',
      '......lgll......',
      '.......gd.......',
      '.....kkggkk.....',
      '...kkggggggkk...',
      '..kggglgglgggk..',
      '..kggggggggggk..',
      '.kggkggggggkggk.',
      '.kggwkggggkwggk.',
      '.kggggggggggggk.',
      '..kgggkkkkgggk..',
      '..kkggbbbbggkk..',
      '.kgggbbbbbbgggk.',
      '.kggbbrbbrbbggk.',
      '..kkggggggggkk..',
      '...kdk...kdk....',
    ],
  },
  bramblehorn: {
    palette: { k: '#142019', g: '#4d9a4a', l: '#a6e36b', d: '#2e6b3c', b: '#b98a55', w: '#fff1cf', e: '#142019', y: '#ffd166' },
    rows: [
      '.k..kk....kk..k.',
      '.kdkdb....bdbdk.',
      '..kbdbkkkkbdbk..',
      '...kbbwwwwbbk...',
      '..kbbywwwwybbk..',
      '..kbbwbbbbwbbk..',
      '...kbbkkkkbbk...',
      '....kggggggk....',
      '...kgglgglggk...',
      '..kggggggggggk..',
      '.kggggddddggggk.',
      '.kgggddddddgggk.',
      '..kkbbbbbbbbkk..',
      '...kbb....bbk...',
      '...kdk....kdk...',
      '...kkk....kkk...',
    ],
  },
  glimworm: {
    palette: { k: '#1c1028', o: '#e8622a', y: '#ffd166', l: '#fff5b8', d: '#5a3a7a', m: '#8b5fb0', w: '#fff1cf', e: '#1c1028' },
    rows: [
      '......kkkk......',
      '.....kyyyyk.....',
      '....kyllyyyk....',
      '....kylyyyyk....',
      '....kyyyook.....',
      '.....kkyokk.....',
      '.......kdk......',
      '......kdddk.....',
      '.....kdwddk.....',
      '....kdddddk.....',
      '...kdddddk......',
      '..kdddddk..kkk..',
      '..kddddddk.kmmk.',
      '...kddddddkkmmk.',
      '....kkddddkkkk..',
      '......kkkk......',
    ],
  },
  lanternmoth: {
    palette: { k: '#1c1028', o: '#e8622a', y: '#ffd166', l: '#fff5b8', d: '#4a2d6e', m: '#7d4fa8', w: '#fff1cf', e: '#1c1028' },
    rows: [
      '....k......k....',
      '...kmk....kmk...',
      '..kmmmk..kmmmk..',
      '.kmmoomkkmoommk.',
      '.kmooyykkyyoomk.',
      '..kmooyyyoook...',
      '...kmmoyokmmk...',
      '....kkkyokk.....',
      '......kyk.......',
      '.....kkykk......',
      '....kylllyk.....',
      '....kyllyk......',
      '.....kylyk......',
      '......kyk.......',
      '.....k.k.k......',
      '....k.....k.....',
    ],
  },
  kelpup: {
    palette: { k: '#11222b', c: '#3ba6b8', t: '#63d3d9', g: '#4d9a4a', l: '#a6e36b', w: '#fff1cf', e: '#11222b' },
    rows: [
      '..kk........kk..',
      '.kglk......klgk.',
      '.kgllk....kllgk.',
      '..kggkkkkkkgk...',
      '..kcccccccccck..',
      '.kcccttccccccck.',
      '.kccwkccccwkcck.',
      '.kcckkcccckkcck.',
      '.kcccwwkkwwccck.',
      '..kccwwwwwwcck..',
      '...kcccwwccck...',
      '..kcccccccccck..',
      '..kcccttccccck..',
      '..kck..kk..kck..',
      '..kk........kk..',
      '................',
    ],
  },
  reedhound: {
    palette: { k: '#11222b', c: '#2b8fa8', t: '#63d3d9', g: '#4d9a4a', l: '#a6e36b', w: '#e8fff8', e: '#11222b' },
    rows: [
      '..k..........k..',
      '.kgk........kgk.',
      '.kggk......kggk.',
      '..kkgkkkkkkgk...',
      '..kccccccccck...',
      '.kcccttccccck...',
      '.kccwkkccwkkck..',
      '.kcckkcccckkcck.',
      '..kcwwkkkkwwcck.',
      '...kccwwwwccck..',
      '...kccccccctk...',
      '..kcckcctcccck..',
      '..kck.kcckkck...',
      '..kk...kcc.kck..',
      '.......kck.kck..',
      '.......kk..kk...',
    ],
  },
  mossback: {
    palette: { k: '#151720', g: '#4d9a4a', l: '#a6e36b', d: '#2e6b3c', s: '#7d869a', w: '#cbd3e0', e: '#151720', y: '#ffd166' },
    rows: [
      '.....kkkkkk.....',
      '...kkggllggkk...',
      '..kggglgllgggk..',
      '.kggggggggggggk.',
      '.kggldggggldggk.',
      '.kggggggggggggk.',
      '..kggggggggggk..',
      '...kkkggggkkk...',
      '..kssskkkkssssk.',
      '.ksswwsssswwssk.',
      '.ksseksssskeksk.',
      '.kssssssssssssk.',
      '..kssyyyyyyssk..',
      '..kssssssssssk..',
      '..kkkkkkkkkkkk..',
      '...kk......kk...',
    ],
  },
  shardbat: {
    palette: { k: '#1d1029', p: '#53306e', v: '#8c58b0', o: '#e8622a', y: '#ffd166', l: '#fff5b8', e: '#1d1029', w: '#ffd6a8' },
    rows: [
      '.kk..........kk.',
      'koyk..kkkk..kyok',
      'kooykkppppkkyook',
      '.koykpwppwpkyok.',
      '..koypppppppyok.',
      '...kppkppppkppk.',
      '...kpppwkkwppk..',
      '....kppwwppk....',
      '.....kpyypk.....',
      '......kppk......',
      '.....kppkkpk....',
      '....kppk.kpk....',
      '...kpk....kpk...',
      '..kk........kk..',
      '................',
      '................',
    ],
  },
  gloamhart: {
    palette: { k: '#0e0b1b', p: '#2a1f4d', v: '#6a49a8', m: '#a78be0', r: '#ff3b6b', t: '#2b8fa8', c: '#63d3d9', w: '#e8e4ff' },
    rows: [
      '.t..t......t..t.',
      '.tt.tk....kt.tt.',
      '..tttk....kttt..',
      '...kttkkkktk....',
      '..kpppwwwwpppk..',
      '.kpppprrrrpppk..',
      '.kppprkrrkrpppk.',
      '.kpppprrrrppppk.',
      '..kpppwwwwpppk..',
      '...kppkkkkppk...',
      '..kvvppppppvvk..',
      '.kvvppkkkkppvvk.',
      '.kvvpppppppvvk..',
      '..kkppppppppkk..',
      '...kkkkkkkkkk...',
      '..kk..kkkk..kk..',
    ],
  },
};

const PERSON_DOWN = [
  '.....kkkkkk.....',
  '....khhhhhhk....',
  '...khhhhhhhhk...',
  '...khsssssshk...',
  '...kssessessk...',
  '...kssssssssk...',
  '....kssssssk....',
  '.....kwwwwk.....',
  '...kkttttttkk...',
  '..kttttttttttk..',
  '..ksttttttttsk..',
  '..ksttbbbbttsk..',
  '..kooottttoook..',
  '..kooo.kk.oook..',
  '..kooo....oook..',
  '..kkkk....kkkk..',
];

const PERSON_UP = [
  '.....kkkkkk.....',
  '....khhhhhhk....',
  '...khhhhhhhhk...',
  '...khhhhhhhhk...',
  '...khhhhhhhhk...',
  '...khhhhhhhhk...',
  '....khhhhhhk....',
  '.....kwwwwk.....',
  '...kkttttttkk...',
  '..kttttttttttk..',
  '..ksttttttttsk..',
  '..ksttbbbbttsk..',
  '..kooottttoook..',
  '..kooo.kk.oook..',
  '..kooo....oook..',
  '..kkkk....kkkk..',
];

const PERSON_SIDE = [
  '.....kkkkkk.....',
  '....khhhhhhk....',
  '...khhhhhhhhk...',
  '...khhssssskk...',
  '...khsseessk....',
  '...khssssssk....',
  '....kssssssk....',
  '.....kwwwwk.....',
  '....kkttttkk....',
  '...kttttttttk...',
  '...kttttttsk....',
  '...kttbbbbtk....',
  '...kooototook...',
  '...kooo.koook...',
  '...kooo..koook..',
  '...kkkk..kkkk...',
];

const PERSON_PALETTES = {
  player: { k: '#180f24', h: '#7a3b2a', s: '#f2c79a', t: '#3f78c9', w: '#ffd76a', b: '#7a4a2a', o: '#3a2f4f', e: '#180f24' },
  elder: { k: '#180f24', h: '#d8d4e8', s: '#e6b98f', t: '#6f5aa8', w: '#ffd76a', b: '#4a3b70', o: '#3b3355', e: '#180f24' },
  merchant: { k: '#180f24', h: '#d98b3a', s: '#e8b88a', t: '#3d8a64', w: '#ffd76a', b: '#5a3a24', o: '#4b3424', e: '#180f24' },
  rowan: { k: '#101a14', h: '#4c7a3c', s: '#e8b88a', t: '#38764a', w: '#ffd76a', b: '#5a3a24', o: '#3a2a24', e: '#101a14' },
  luma: { k: '#0d1a24', h: '#2f7fa8', s: '#f0c9a4', t: '#2b6d9c', w: '#bdeaff', b: '#1d3f5e', o: '#17324a', e: '#0d1a24' },
  errol: { k: '#201018', h: '#c44a2a', s: '#f0c09a', t: '#7a3a3a', w: '#ffd76a', b: '#3a2530', o: '#2a1e2a', e: '#201018' },
};

export function personSprite(paletteName, facing = 'down') {
  const rows = facing === 'up' ? PERSON_UP : facing === 'left' || facing === 'right' ? PERSON_SIDE : PERSON_DOWN;
  return {
    palette: PERSON_PALETTES[paletteName] || PERSON_PALETTES.player,
    rows,
    flip: facing === 'left',
  };
}

export function allSpriteEntries() {
  return [
    ...Object.entries(CREATURE_SPRITES),
    ['person_down', { palette: PERSON_PALETTES.player, rows: PERSON_DOWN }],
    ['person_up', { palette: PERSON_PALETTES.player, rows: PERSON_UP }],
    ['person_side', { palette: PERSON_PALETTES.player, rows: PERSON_SIDE }],
  ];
}

const cache = new Map();

function keyFor(sprite) {
  return `${sprite.rows.join('|')}::${Object.entries(sprite.palette).map(([k, v]) => `${k}${v}`).join(',')}`;
}

function getCanvas(sprite) {
  const key = keyFor(sprite);
  if (cache.has(key)) return cache.get(key);
  const canvas = document.createElement('canvas');
  canvas.width = 16;
  canvas.height = 16;
  const ctx = canvas.getContext('2d');
  for (let y = 0; y < 16; y += 1) {
    const row = sprite.rows[y] || '';
    for (let x = 0; x < 16; x += 1) {
      const ch = row[x];
      if (!ch || ch === '.') continue;
      const color = sprite.palette[ch];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  cache.set(key, canvas);
  return canvas;
}

export function drawSprite(ctx, sprite, x, y, scale = 1, flip = false) {
  if (!sprite) return;
  const canvas = getCanvas(sprite);
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  const px = Math.round(x);
  const py = Math.round(y);
  if (flip || sprite.flip) {
    ctx.translate(px + 16 * scale, py);
    ctx.scale(-1, 1);
    ctx.drawImage(canvas, 0, 0, 16 * scale, 16 * scale);
  } else {
    ctx.drawImage(canvas, px, py, 16 * scale, 16 * scale);
  }
  ctx.restore();
}

export function creatureSprite(speciesId, flip = false) {
  const sprite = CREATURE_SPRITES[speciesId];
  if (!sprite) return null;
  return { ...sprite, flip };
}

export function spriteSVG(speciesId, extraClass = '') {
  const sprite = CREATURE_SPRITES[speciesId];
  if (!sprite) return '';
  const rects = [];
  for (let y = 0; y < 16; y += 1) {
    const row = sprite.rows[y] || '';
    for (let x = 0; x < 16; x += 1) {
      const ch = row[x];
      if (!ch || ch === '.') continue;
      const color = sprite.palette[ch];
      if (!color) continue;
      rects.push(`<rect x="${x}" y="${y}" width="1" height="1" fill="${color}"/>`);
    }
  }
  return `<svg class="fo-pixel ${extraClass}" viewBox="0 0 16 16" aria-hidden="true" focusable="false" shape-rendering="crispEdges">${rects.join('')}</svg>`;
}
