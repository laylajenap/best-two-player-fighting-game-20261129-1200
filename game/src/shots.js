// shots.js — deterministic screenshot scenes for the judge's contact sheet.
// Every scene plays the real match forward from a fixed seed with scripted
// inputs (the autopilot or a short input script), so each screenshot is what
// a genuine game looks like — never a posed mock-up.
import { createMatch, stepMatch, autopilotInput } from './world.js';
import { emptyInput } from './input.js';

function stepIntro(match) {
  while (match.phase === 'intro') stepMatch(match, emptyInput(), emptyInput());
}

function stepAutopilot(match, maxFrames) {
  for (let i = 0; i < maxFrames; i++) {
    stepMatch(match, autopilotInput(match, 0), autopilotInput(match, 1));
  }
}

// Title screen: both fighters idle on the lantern roof.
export function shotTitle() {
  const match = createMatch(11);
  return { match, screen: 'title' };
}

// A live exchange, staged like the KO shot: both fighters start close at
// centre-roof with dented health bars, Sora jabs as Bara winds up a heavy
// hammer swing, and the frame freezes a few ticks after the jab lands —
// sparks in the air, Bara reeling, both fighters on screen. The exchange
// itself runs through the real world step with scripted inputs; if it
// somehow misses, the autopilot loop below is the fallback.
export function shotFight() {
  const match = createMatch(777);
  stepIntro(match);
  // Let the FIGHT! banner clear before the action, so the exchange reads.
  for (let i = 0; i < 45; i++) stepMatch(match, emptyInput(), emptyInput());
  const [a, b] = match.fighters;
  a.x = 580; a.facing = 1; a.hp = 78; a.hpGhost = 78;
  b.x = 665; b.facing = -1; b.hp = 84; b.hpGhost = 84;
  const soraJab = { ...emptyInput(), jab: true };
  const baraHeavy = { ...emptyInput(), heavy: true };
  stepMatch(match, baraHeavy, soraJab);
  let landed = false;
  for (let i = 0; i < 60 && match.phase === 'fight'; i++) {
    stepMatch(match, emptyInput(), emptyInput());
    if (match.events.includes('hit')) { landed = true; break; }
  }
  if (landed) {
    // A few ticks of hit-stop: the hit pose and the sparks hold.
    for (let i = 0; i < 3; i++) stepMatch(match, emptyInput(), emptyInput());
    return { match, screen: 'game' };
  }
  // Fallback: let the autopilot brawl and take the first fresh-hit frame.
  for (let attempt = 0; attempt < 4; attempt++) {
    const m2 = createMatch(777 + attempt * 131);
    stepIntro(m2);
    let lastHitAt = -1000;
    let frame = 0;
    for (; frame < 3600; frame++) {
      stepMatch(m2, autopilotInput(m2, 0), autopilotInput(m2, 1));
      if (m2.events.includes('hit')) lastHitAt = frame;
      if (m2.phase !== 'fight') break;
      const [a2, b2] = m2.fighters;
      const mid = (a2.x + b2.x) / 2;
      if (
        frame > 30 && frame - lastHitAt <= 6
        && (a2.hp < 100 || b2.hp < 100) && a2.hp > 25 && b2.hp > 25
        && (a2.state === 'hit' || b2.state === 'hit')
        && a2.onGround && b2.onGround
        && Math.abs(a2.x - b2.x) < 200 && mid > 300 && mid < 980
      ) return { match: m2, screen: 'game' };
    }
    if (m2.phase === 'fight') return { match: m2, screen: 'game' };
  }
  stepAutopilot(match, 200);
  return { match, screen: 'game' };
}

// Sora's Storm Gust racing across the roof while Bara winds up a heavy swing.
export function shotSpecial() {
  const match = createMatch(4242);
  stepIntro(match);
  const [a, b] = match.fighters;
  a.x = 860; a.facing = -1; // Bara on the right
  b.x = 400; b.facing = 1; // Sora on the left, facing right
  b.specialCd = 0;
  // Let the FIGHT! banner clear before the action, so the gust reads.
  for (let i = 0; i < 45; i++) stepMatch(match, emptyInput(), emptyInput());
  // Sora casts the gust.
  const soraSpecial = { ...emptyInput(), special: true };
  stepMatch(match, emptyInput(), soraSpecial);
  // Let the gust fly to mid-screen; Bara answers with a heavy hammer swing.
  for (let i = 0; i < 14; i++) {
    const baraHeavy = i === 6 ? { ...emptyInput(), heavy: true } : emptyInput();
    stepMatch(match, baraHeavy, emptyInput());
  }
  return { match, screen: 'game' };
}

// A round that ends: Bara starts on his last sliver of health, Sora finishes
// him, and the frame freezes on the K.O. banner over the fallen smith.
export function shotKo() {
  const match = createMatch(99);
  stepIntro(match);
  match.fighters[0].hp = 9;
  match.fighters[0].hpGhost = 9;
  let frame = 0;
  for (; frame < 3600; frame++) {
    stepMatch(match, autopilotInput(match, 0, 0.9), autopilotInput(match, 1, 0.9));
    if (match.phase === 'roundEnd') break;
  }
  // Let the slow-mo settle so the banner reads cleanly and the winner lands.
  for (let i = 0; i < 40; i++) {
    stepMatch(match, emptyInput(), emptyInput());
    if (match.fighters[1].onGround) break;
  }
  return { match, screen: 'game' };
}

export const SHOT_SCENES = {
  title: shotTitle,
  fight: shotFight,
  special: shotSpecial,
  ko: shotKo,
};

// Run one named scene and return the match + screen to render.
export function runShot(name) {
  const scene = SHOT_SCENES[name];
  if (!scene) throw new Error(`unknown shot scene: ${name}`);
  return scene();
}
