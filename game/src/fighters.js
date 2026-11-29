// fighters.js — the two fighters of Ember Clash.
// BARA: a stout ember blacksmith. Slow, heavy, short-range hammer swings.
// SORA: a lean storm dancer. Fast jabs, a lunging strike, a gust projectile.
// All numbers are data: the world reads them, the renderer draws them.

export const FIGHTER_DEFS = {
  bara: {
    id: 'bara',
    name: 'BARA',
    title: 'the Ember Smith',
    width: 82,
    height: 132,
    walkSpeed: 2.9,
    jumpVelocity: 12.5,
    color: '#ff6b35',
    dark: '#c22e12',
    skin: '#e8a06a',
    accent: '#ffd166',
    moves: {
      jab: { damage: 5, range: 78, knockback: 3, hitstop: 4, launch: 0 },
      heavy: { damage: 13, range: 108, knockback: 8, hitstop: 7, launch: 0 },
      special: { damage: 18, range: 132, knockback: 12, hitstop: 9, launch: 6, cooldown: 260 },
    },
    specialName: 'EMBER SLAM',
    specialBlurb: 'Overhead hammer slam — huge damage, slow, armoured start-up.',
  },
  sora: {
    id: 'sora',
    name: 'SORA',
    title: 'the Storm Dancer',
    width: 58,
    height: 168,
    walkSpeed: 4.1,
    jumpVelocity: 14.5,
    color: '#2ec4b6',
    dark: '#0f766e',
    skin: '#f2c9a0',
    accent: '#a7f3d0',
    moves: {
      jab: { damage: 4, range: 72, knockback: 2, hitstop: 4, launch: 0 },
      heavy: { damage: 10, range: 118, knockback: 7, hitstop: 7, launch: 3 },
      special: { damage: 9, range: 0, knockback: 5, hitstop: 6, launch: 0, cooldown: 210 },
    },
    specialName: 'STORM GUST',
    specialBlurb: 'A racing gust of wind — a projectile that crosses the whole roof.',
  },
};

// Build a live fighter from a definition and a starting spot.
export function createFighter(def, x, facing) {
  return {
    def,
    x,
    y: 0, // feet offset above the ground (0 = standing on it)
    vx: 0,
    vy: 0,
    facing, // 1 = faces right, -1 = faces left
    hp: 100,
    hpGhost: 100, // delayed white bar in the HUD
    state: 'idle', // idle | walk | jump | crouch | block | attack | hit | ko
    stateT: 0, // frames spent in this state
    attack: null, // { kind, phase, hitDone, move }
    attackKind: null,
    specialCd: 0,
    wins: 0,
    blocking: false,
    crouching: false,
    onGround: true,
    walkPhase: 0,
  };
}

// The hitbox of a fighter's body, in world coordinates.
export function bodyBox(f) {
  const crouch = f.state === 'crouch' || f.state === 'block' && f.crouching;
  const h = crouch ? f.def.height * 0.68 : f.def.height;
  return { x: f.x - f.def.width / 2, y: -f.y - h, w: f.def.width, h };
}

// The hitbox of an attack while it is in its active frames, or null.
export function attackBox(f) {
  if (!f.attack || f.attack.phase !== 'active') return null;
  const move = f.def.moves[f.attack.kind];
  const reach = move.range;
  const yTop = -f.y - f.def.height * 0.82;
  const yBot = -f.y - f.def.height * 0.25;
  if (f.facing === 1) {
    return { x: f.x - 6, y: yTop, w: reach + 6, h: yBot - yTop };
  }
  return { x: f.x - reach, y: yTop, w: reach + 6, h: yBot - yTop };
}

export function boxesOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}
