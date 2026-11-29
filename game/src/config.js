// config.js — every tunable number for Ember Clash lives here.
// One place to balance the game: field size, speeds, damage, timings.
export const CANVAS_WIDTH = 1280;
export const CANVAS_HEIGHT = 720;
export const GROUND_Y = 600;
export const ARENA_LEFT = 60;
export const ARENA_RIGHT = 1220;

export const ROUND_TIME_SECONDS = 60;
export const ROUNDS_TO_WIN = 2;
export const MAX_HP = 100;

export const WALK_SPEED = 3.4;
export const JUMP_VELOCITY = 13.5;
export const GRAVITY = 0.7;
export const PUSHBACK = 2.2;

// Frames at 60fps. Startup = wind-up before the hit lands,
// active = frames the hitbox is live, recovery = frames you cannot act.
export const MOVE_TIMING = {
  jab: { startup: 4, active: 3, recovery: 9 },
  heavy: { startup: 11, active: 4, recovery: 19 },
  special: { startup: 14, active: 6, recovery: 24 },
};

export const HITSTOP_FRAMES = { jab: 4, heavy: 7, special: 9, block: 2 };
export const BLOCK_CHIP_DAMAGE = 1;

export const INTRO_FRAMES = 70;
export const ROUND_END_FRAMES = 150;

export const COLORS = {
  skyTop: '#2b1e4d',
  skyMid: '#7a3b5e',
  skyLow: '#e2703a',
  sun: '#ffd9a0',
  roof: '#3a2b3f',
  roofEdge: '#241a2e',
  lanternGlow: '#ffb347',
  bara: '#ff6b35',
  baraDark: '#c22e12',
  baraSkin: '#e8a06a',
  sora: '#2ec4b6',
  soraDark: '#0f766e',
  soraSkin: '#f2c9a0',
  spark: '#ffe066',
  hudBg: '#1a1025',
};
