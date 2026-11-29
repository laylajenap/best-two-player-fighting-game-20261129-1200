// world.js — physics, hitboxes, rounds, timer and KO logic.
// DOM-free and deterministic: the same seed plus the same inputs always
// produce the same match, so the screenshot scenes and the play-test run
// the real rules forward instead of faking a frame.

import {
  ARENA_LEFT, ARENA_RIGHT, GRAVITY, GROUND_Y, HITSTOP_FRAMES,
  INTRO_FRAMES, MAX_HP, ROUND_END_FRAMES, ROUND_TIME_SECONDS,
  ROUNDS_TO_WIN, MOVE_TIMING, BLOCK_CHIP_DAMAGE,
} from './config.js';
import { FIGHTER_DEFS, createFighter, bodyBox, attackBox, boxesOverlap } from './fighters.js';

// No keys held, nothing tapped — used when a round has ended and the
// fighters just settle (land, stop sliding) without player input.
const EMPTY_INPUT = { left: false, right: false, up: false, down: false, jab: false, heavy: false, special: false };

// Seeded RNG (mulberry32) so every scripted scene replays exactly.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createMatch(seed = 12345) {
  const match = {
    seed,
    rng: mulberry32(seed),
    phase: 'intro', // intro | fight | roundEnd | matchEnd
    phaseT: 0,
    round: 1,
    timerFrames: ROUND_TIME_SECONDS * 60,
    hitStop: 0,
    slowMo: 0,
    fighters: [
      createFighter(FIGHTER_DEFS.bara, 430, 1),
      createFighter(FIGHTER_DEFS.sora, 850, -1),
    ],
    projectiles: [],
    particles: [],
    events: [], // sound cues drained by main.js each frame
    banner: 'ROUND 1',
    subBanner: 'BARA vs SORA — first to 2 rounds',
    roundWinner: null,
    matchWinner: null,
    koFrame: -1,
  };
  return match;
}

function resetRound(match) {
  const [a, b] = match.fighters;
  for (const [f, x, facing] of [[a, 430, 1], [b, 850, -1]]) {
    f.x = x; f.y = 0; f.vx = 0; f.vy = 0; f.facing = facing;
    f.hp = MAX_HP; f.hpGhost = MAX_HP;
    f.state = 'idle'; f.stateT = 0; f.attack = null; f.attackKind = null;
    f.specialCd = 0; f.blocking = false; f.crouching = false; f.onGround = true;
  }
  match.projectiles = [];
  match.particles = [];
  match.timerFrames = ROUND_TIME_SECONDS * 60;
  match.hitStop = 0;
  match.slowMo = 0;
  match.roundWinner = null;
  match.banner = `ROUND ${match.round}`;
  match.subBanner = match.round === 1 ? 'BARA vs SORA — first to 2 rounds' : 'FIGHT!';
  match.phase = 'intro';
  match.phaseT = 0;
}

export function spawnSparks(match, x, y, color, count, speed = 6) {
  for (let i = 0; i < count; i++) {
    const ang = match.rng() * Math.PI * 2;
    const v = (0.4 + match.rng() * 0.6) * speed;
    match.particles.push({
      kind: 'spark', x, y, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v - 1.5,
      life: 14 + Math.floor(match.rng() * 10), maxLife: 24, color, size: 3 + match.rng() * 4,
    });
  }
}

export function spawnDust(match, x, y, count = 6) {
  for (let i = 0; i < count; i++) {
    match.particles.push({
      kind: 'dust', x: x + (match.rng() - 0.5) * 30, y: y - match.rng() * 4,
      vx: (match.rng() - 0.5) * 2, vy: -0.5 - match.rng(), life: 18, maxLife: 18,
      color: '#b8a88f', size: 4 + match.rng() * 5,
    });
  }
}

export function spawnShieldFlash(match, x, y, color) {
  match.particles.push({
    kind: 'shield', x, y, vx: 0, vy: 0, life: 12, maxLife: 12, color, size: 46,
  });
}

function updateParticles(match) {
  for (const p of match.particles) {
    p.x += p.vx; p.y += p.vy; p.life--;
    if (p.kind === 'spark') p.vy += 0.25;
    if (p.kind === 'dust') { p.vx *= 0.95; p.vy *= 0.95; }
  }
  match.particles = match.particles.filter((p) => p.life > 0);
}

function startAttack(f, kind) {
  const timing = MOVE_TIMING[kind];
  f.attack = { kind, phase: 'startup', hitDone: false, move: f.def.moves[kind] };
  f.attackKind = kind;
  f.state = 'attack';
  f.stateT = 0;
  return timing;
}

function applyHit(match, attacker, defender, move, kind) {
  const blocked = defender.state === 'block' || (defender.state === 'crouch' && defender.blocking);
  const dbox = bodyBox(defender);
  const hitX = attacker.facing === 1 ? dbox.x : dbox.x + dbox.w;
  const hitY = dbox.y + dbox.h * 0.45;
  if (blocked) {
    defender.hp = Math.max(0, defender.hp - BLOCK_CHIP_DAMAGE);
    defender.vx = attacker.facing * 2;
    defender.state = 'hit';
    defender.stateT = 0;
    defender.hitstun = 6;
    spawnShieldFlash(match, hitX, hitY, '#9be7ff');
    match.events.push('block');
    match.hitStop = HITSTOP_FRAMES.block;
    return;
  }
  defender.hp = Math.max(0, defender.hp - move.damage);
  defender.vx = attacker.facing * move.knockback;
  defender.vy = move.launch || 0;
  if (move.launch) defender.onGround = false;
  defender.state = defender.hp <= 0 ? 'ko' : 'hit';
  defender.stateT = 0;
  defender.hitstun = kind === 'jab' ? 10 : kind === 'heavy' ? 16 : 22;
  defender.attack = null;
  spawnSparks(match, hitX, hitY, '#ffe066', kind === 'jab' ? 8 : 16, kind === 'jab' ? 5 : 8);
  match.events.push('hit');
  match.hitStop = HITSTOP_FRAMES[kind] ?? 5;
  if (defender.hp <= 0) {
    match.events.push('ko');
    match.slowMo = 40;
    match.koFrame = match.phaseT;
  }
}

function updateFighter(match, f, foe, input) {
  const toward = foe.x > f.x ? 1 : -1;
  f.stateT++;
  if (f.specialCd > 0) f.specialCd--;

  // Face the opponent whenever free on the ground.
  if (f.onGround && (f.state === 'idle' || f.state === 'walk' || f.state === 'crouch' || f.state === 'block')) {
    f.facing = toward;
  }

  if (f.state === 'ko') { f.vx *= 0.8; f.x += f.vx; return; }

  if (f.state === 'hit') {
    f.x += f.vx;
    f.vx *= 0.82;
    if (f.y > 0 || f.vy !== 0) {
      f.vy -= GRAVITY; f.y += f.vy;
      if (f.y <= 0) { f.y = 0; f.vy = 0; f.onGround = true; spawnDust(match, f.x, 0, 4); }
    }
    if (f.stateT >= (f.hitstun || 10) && f.onGround) { f.state = 'idle'; f.stateT = 0; }
    return;
  }

  if (f.state === 'attack') {
    const atk = f.attack;
    const timing = MOVE_TIMING[atk.kind];
    const total = timing.startup + timing.active + timing.recovery;
    if (f.stateT < timing.startup) atk.phase = 'startup';
    else if (f.stateT < timing.startup + timing.active) atk.phase = 'active';
    else atk.phase = 'recovery';
    // Lunge a little on heavy and special.
    if (atk.kind !== 'jab' && atk.phase === 'startup') f.x += f.facing * 0.8;
    if (atk.phase === 'active' && !atk.hitDone) {
      const box = attackBox(f);
      if (box && foe.state !== 'ko' && boxesOverlap(box, bodyBox(foe))) {
        atk.hitDone = true;
        applyHit(match, f, foe, atk.move, atk.kind);
      }
    }
    if (f.stateT >= total) { f.state = 'idle'; f.stateT = 0; f.attack = null; f.attackKind = null; }
    return;
  }

  // Free to act.
  const away = toward === 1 ? input.left : input.right;
  const forward = toward === 1 ? input.right : input.left;
  f.crouching = !!input.down;
  f.blocking = !!away && f.onGround && !input.down;

  if (input.special && f.specialCd <= 0) {
    f.specialCd = f.def.moves.special.cooldown;
    if (f.def.id === 'sora') {
      startAttack(f, 'special');
      match.projectiles.push({
        x: f.x + f.facing * 50, y: -f.def.height * 0.62,
        vx: f.facing * 9.5, owner: f, damage: f.def.moves.special.damage,
        life: 90, color: '#7df9e8', size: 16,
      });
      match.events.push('gust');
    } else {
      startAttack(f, 'special');
      match.events.push('slam');
    }
    return;
  }
  if (input.jab) { startAttack(f, 'jab'); return; }
  if (input.heavy) { startAttack(f, 'heavy'); return; }
  if (input.up && f.onGround) {
    f.vy = f.def.jumpVelocity; f.onGround = false; f.state = 'jump'; f.stateT = 0;
    match.events.push('jump');
    spawnDust(match, f.x, 0, 5);
  }

  // Horizontal movement.
  let targetVx = 0;
  if (f.onGround) {
    if (f.blocking) { f.state = 'block'; targetVx = 0; }
    else if (f.crouching) { f.state = 'crouch'; targetVx = 0; }
    else if (forward) { targetVx = f.def.walkSpeed; f.state = 'walk'; f.walkPhase += 0.22; }
    else if (away) { targetVx = -f.def.walkSpeed * 0.85; f.state = 'walk'; f.walkPhase += 0.22; }
    else f.state = 'idle';
  } else {
    f.state = 'jump';
    if (forward) targetVx = f.def.walkSpeed * 0.9;
    else if (away) targetVx = -f.def.walkSpeed * 0.8;
  }
  f.vx = targetVx;

  // Gravity and landing.
  if (!f.onGround) {
    f.vy -= GRAVITY; f.y += f.vy;
    if (f.y <= 0) { f.y = 0; f.vy = 0; f.onGround = true; f.state = 'idle'; f.stateT = 0; spawnDust(match, f.x, 0, 6); }
  }
  f.x += f.vx;

  // Keep the fighters inside the arena and apart.
  f.x = Math.max(ARENA_LEFT + f.def.width / 2, Math.min(ARENA_RIGHT - f.def.width / 2, f.x));
}

function separateFighters(a, b) {
  const minGap = (a.def.width + b.def.width) / 2 - 6;
  const overlap = minGap - Math.abs(a.x - b.x);
  if (overlap > 0 && a.onGround && b.onGround) {
    const push = overlap / 2;
    if (a.x < b.x) { a.x -= push; b.x += push; } else { a.x += push; b.x -= push; }
  }
}

function updateProjectiles(match) {
  const [a, b] = match.fighters;
  for (const p of match.projectiles) {
    p.x += p.vx;
    p.life--;
    const target = p.owner === a ? b : a;
    const box = { x: p.x - p.size, y: p.y - p.size, w: p.size * 2, h: p.size * 2 };
    if (target.state !== 'ko' && boxesOverlap(box, bodyBox(target))) {
      applyHit(match, p.owner, target, { damage: p.damage, knockback: 5, launch: 0 }, 'special');
      p.life = 0;
    }
    if (match.rng() < 0.6) {
      match.particles.push({
        kind: 'dust', x: p.x - p.vx * 2, y: p.y + (match.rng() - 0.5) * 20,
        vx: -p.vx * 0.1, vy: 0, life: 10, maxLife: 10, color: p.color, size: 5,
      });
    }
  }
  match.projectiles = match.projectiles.filter((p) => p.life > 0 && p.x > 0 && p.x < 1280);
}

function endRound(match, winner, reason = 'ko') {
  match.roundWinner = winner;
  match.projectiles = [];
  if (winner) {
    winner.wins++;
    match.banner = reason === 'timeout' ? 'TIME UP' : 'K.O.';
    match.subBanner = reason === 'timeout'
      ? `${winner.def.name} leads on health when the bell rings`
      : winner.def.id === 'bara'
        ? 'BARA takes the round — the hammer speaks last'
        : 'SORA takes the round — the storm cannot be caught';
  } else {
    match.banner = 'DRAW';
    match.subBanner = 'Even on the roof — the round is replayed';
  }
  match.phase = 'roundEnd';
  match.phaseT = 0;
  match.events.push('roundEnd');
}

// One 60fps step of the whole match.
export function stepMatch(match, in1, in2) {
  match.events.length = 0;
  updateParticles(match);
  for (const f of match.fighters) {
    f.hpGhost += (f.hp - f.hpGhost) * 0.06;
    if (Math.abs(f.hp - f.hpGhost) < 0.4) f.hpGhost = f.hp;
  }

  if (match.phase === 'intro') {
    match.phaseT++;
    if (match.phaseT >= INTRO_FRAMES) {
      match.phase = 'fight'; match.phaseT = 0;
      match.banner = 'FIGHT!'; match.subBanner = '';
      match.events.push('fight');
    }
    return;
  }

  if (match.phase === 'roundEnd') {
    match.phaseT++;
    // The fighters settle: the winner lands, the loser stays down.
    const [ra, rb] = match.fighters;
    updateFighter(match, ra, rb, EMPTY_INPUT);
    updateFighter(match, rb, ra, EMPTY_INPUT);
    if (match.phaseT >= ROUND_END_FRAMES) {
      if (match.roundWinner && match.roundWinner.wins >= ROUNDS_TO_WIN) {
        match.matchWinner = match.roundWinner;
        match.banner = `${match.matchWinner.def.name} WINS!`;
        match.subBanner = 'Press R to rematch — the roof is yours';
        match.phase = 'matchEnd';
        match.phaseT = 0;
        match.events.push('matchEnd');
      } else {
        if (match.roundWinner) match.round++;
        resetRound(match);
      }
    }
    return;
  }

  if (match.phase === 'matchEnd') { match.phaseT++; return; }

  // Fight phase.
  if (match.hitStop > 0) { match.hitStop--; return; }
  if (match.slowMo > 0) {
    match.slowMo--;
    if (match.slowMo % 2 === 0) return; // half speed while the KO lands
  }

  match.phaseT++;
  if (match.timerFrames > 0) match.timerFrames--;
  const [a, b] = match.fighters;
  updateFighter(match, a, b, in1);
  updateFighter(match, b, a, in2);
  separateFighters(a, b);
  updateProjectiles(match);

  const aKo = a.state === 'ko';
  const bKo = b.state === 'ko';
  if (aKo || bKo) {
    if (aKo && bKo) endRound(match, null);
    else endRound(match, aKo ? b : a);
    return;
  }
  if (match.timerFrames <= 0) {
    if (a.hp === b.hp) endRound(match, null);
    else endRound(match, a.hp > b.hp ? a : b, 'timeout');
  }
}

export function rematch(match) {
  match.round = 1;
  match.fighters[0].wins = 0;
  match.fighters[1].wins = 0;
  match.matchWinner = null;
  match.koFrame = -1;
  resetRound(match);
}

// --- Scripted autopilot: plays both fighters with the real inputs,
// so screenshot scenes and the play-test are genuine games, not poses.
// Deterministic: driven only by match.rng and the live state.
export function autopilotInput(match, idx, aggression = 0.75) {
  const me = match.fighters[idx];
  const foe = match.fighters[1 - idx];
  const rng = match.rng;
  const input = { left: false, right: false, up: false, down: false, jab: false, heavy: false, special: false };
  if (me.state === 'ko' || me.state === 'hit' || me.state === 'attack') return input;

  const dist = Math.abs(foe.x - me.x);
  const toward = foe.x > me.x ? 'right' : 'left';
  const away = toward === 'right' ? 'left' : 'right';

  // Sometimes hold a block when the foe is winding up close.
  if (foe.state === 'attack' && dist < 170 && rng() < 0.35) {
    input[away] = true;
    return input;
  }
  // Crouch-bait now and then.
  if (dist > 300 && rng() < 0.04) { input.down = true; return input; }
  // Hop in when far away.
  if (dist > 420 && rng() < 0.06) input.up = true;

  if (dist > 130) {
    input[toward] = true;
    if (dist > 320 && me.specialCd <= 0 && me.def.id === 'sora' && rng() < 0.10) input.special = true;
    if (dist > 200 && me.specialCd <= 0 && me.def.id === 'bara' && rng() < 0.05) input.special = true;
    return input;
  }
  // In range: strike.
  const roll = rng();
  if (roll < aggression * 0.55) input.jab = true;
  else if (roll < aggression * 0.85) input.heavy = true;
  else if (me.specialCd <= 0) input.special = true;
  else input.jab = true;
  return input;
}
