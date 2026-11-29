// render.js — everything the player sees, drawn in code on one canvas.
// The stage is a lantern-lit rooftop at dusk; the fighters are drawn shapes,
// so the art can never fight the sprites and needs no image files.
import { CANVAS_WIDTH, CANVAS_HEIGHT, GROUND_Y, COLORS } from './config.js';
import { MOVE_TIMING } from './config.js';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function limb(ctx, x1, y1, x2, y2, w, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

// --- The stage: dusk sky, low sun, distant roofs, paper lanterns. ---
export function drawStage(ctx, t) {
  const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
  sky.addColorStop(0, COLORS.skyTop);
  sky.addColorStop(0.55, COLORS.skyMid);
  sky.addColorStop(1, COLORS.skyLow);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, CANVAS_WIDTH, GROUND_Y + 4);

  // Low sun with a soft halo.
  const halo = ctx.createRadialGradient(960, 210, 10, 960, 210, 190);
  halo.addColorStop(0, 'rgba(255,217,160,0.95)');
  halo.addColorStop(0.35, 'rgba(255,180,110,0.45)');
  halo.addColorStop(1, 'rgba(255,180,110,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(740, 0, 440, 420);
  ctx.fillStyle = COLORS.sun;
  ctx.beginPath();
  ctx.arc(960, 210, 52, 0, Math.PI * 2);
  ctx.fill();

  // Drifting clouds.
  ctx.fillStyle = 'rgba(255,190,160,0.16)';
  for (let i = 0; i < 4; i++) {
    const cx = ((t * 0.12 + i * 330) % 1500) - 120;
    const cy = 90 + i * 42;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 90, 18, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 60, cy + 8, 60, 14, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Distant rooftops, dark against the sky.
  ctx.fillStyle = '#241a33';
  const roofs = [[0, 430, 260, 170], [220, 470, 300, 130], [500, 440, 280, 160], [760, 470, 320, 130], [1060, 430, 240, 170]];
  for (const [x, y, w, h] of roofs) {
    ctx.fillRect(x, y, w, GROUND_Y - y);
    ctx.beginPath();
    ctx.moveTo(x - 12, y);
    ctx.lineTo(x + w / 2, y - 34);
    ctx.lineTo(x + w + 12, y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,190,110,0.5)';
    for (let wx = x + 24; wx < x + w - 20; wx += 44) ctx.fillRect(wx, y + 26, 14, 18);
    ctx.fillStyle = '#241a33';
  }

  // Paper lanterns strung across the roof.
  ctx.strokeStyle = 'rgba(40,20,30,0.9)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 96);
  ctx.quadraticCurveTo(640, 170, 1280, 96);
  ctx.stroke();
  for (let i = 0; i < 7; i++) {
    const lx = 90 + i * 183;
    const ly = 96 + Math.sin((lx / 1280) * Math.PI) * 62;
    const sway = Math.sin(t * 0.02 + i * 1.7) * 3;
    const glow = ctx.createRadialGradient(lx + sway, ly + 16, 4, lx + sway, ly + 16, 60);
    glow.addColorStop(0, 'rgba(255,179,71,0.5)');
    glow.addColorStop(1, 'rgba(255,179,71,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(lx + sway - 60, ly - 44, 120, 120);
    ctx.fillStyle = '#ff9d45';
    ctx.beginPath();
    ctx.ellipse(lx + sway, ly + 16, 17, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.ellipse(lx + sway, ly + 16, 10, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7a2d12';
    ctx.fillRect(lx + sway - 8, ly - 8, 16, 4);
    ctx.fillRect(lx + sway - 8, ly + 34, 16, 4);
  }

  // The roof itself: dark tiles with a warm edge.
  ctx.fillStyle = COLORS.roof;
  ctx.fillRect(0, GROUND_Y, CANVAS_WIDTH, CANVAS_HEIGHT - GROUND_Y);
  ctx.fillStyle = COLORS.roofEdge;
  ctx.fillRect(0, GROUND_Y, CANVAS_WIDTH, 10);
  ctx.fillStyle = 'rgba(255,150,80,0.25)';
  ctx.fillRect(0, GROUND_Y + 10, CANVAS_WIDTH, 3);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  for (let x = 20; x < CANVAS_WIDTH; x += 64) ctx.fillRect(x, GROUND_Y + 22, 2, CANVAS_HEIGHT - GROUND_Y - 22);
  // Roof ridge lines.
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  for (let x = 0; x < CANVAS_WIDTH; x += 128) {
    ctx.beginPath();
    ctx.moveTo(x, GROUND_Y + 120);
    ctx.lineTo(x + 64, GROUND_Y);
    ctx.stroke();
  }
}

// --- One fighter, posed by its state. ---
export function drawFighter(ctx, f, t) {
  const def = f.def;
  const feetX = f.x;
  const feetY = GROUND_Y - f.y;
  const lean = f.state === 'hit' ? -0.28 * f.facing : f.state === 'attack' && f.attackKind === 'heavy' ? 0.12 * f.facing : 0;
  const crouchDrop = (f.state === 'crouch' || (f.state === 'block' && f.crouching)) ? def.height * 0.32 : 0;
  const h = def.height - crouchDrop;

  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(feetX, GROUND_Y + 8, def.width * 0.55, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(feetX, feetY);
  ctx.rotate(lean);

  if (f.state === 'ko') {
    // Lying flat on the roof, hammer / scarf beside them.
    ctx.rotate(-Math.PI / 2 * f.facing * 0.9);
    ctx.translate(0, -def.width * 0.3);
  }

  const hipY = -h * 0.48;
  const shoulderY = -h * 0.86;
  const headY = -h * 0.94;
  const legSwing = f.state === 'walk' ? Math.sin(f.walkPhase) * 14 : 0;
  const bob = f.state === 'idle' ? Math.sin(t * 0.06 + f.x) * 2 : 0;

  // Legs.
  const legColor = def.dark;
  if (f.state !== 'ko') {
    limb(ctx, -6, hipY, -10 + legSwing, 0, 11, legColor);
    limb(ctx, 6, hipY, 10 - legSwing, 0, 11, legColor);
  }

  // Torso.
  ctx.fillStyle = def.color;
  const torsoW = def.width * 0.62;
  rr(ctx, -torsoW / 2, shoulderY + bob, torsoW, hipY - shoulderY + 6, 12);
  ctx.fill();
  // Belt / sash.
  ctx.fillStyle = def.accent;
  ctx.fillRect(-torsoW / 2, hipY - 8, torsoW, 7);
  // Chest mark: Bara's ember, Sora's swirl.
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  if (def.id === 'bara') {
    ctx.beginPath();
    ctx.moveTo(0, shoulderY + 16);
    ctx.quadraticCurveTo(10, shoulderY + 30, 0, shoulderY + 40);
    ctx.quadraticCurveTo(-10, shoulderY + 30, 0, shoulderY + 16);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.arc(0, shoulderY + 28, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, shoulderY + 28, 12, 0.5, 4.2);
    ctx.stroke();
  }

  // Head.
  const headR = def.id === 'bara' ? 17 : 15;
  ctx.fillStyle = def.skin;
  ctx.beginPath();
  ctx.arc(0, headY + bob, headR, 0, Math.PI * 2);
  ctx.fill();
  if (def.id === 'bara') {
    // Horned smith's helmet + beard.
    ctx.fillStyle = '#5b3a29';
    ctx.beginPath();
    ctx.arc(0, headY + bob - 4, headR, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#e8e0c8';
    ctx.beginPath();
    ctx.moveTo(-headR + 2, headY + bob - 8);
    ctx.quadraticCurveTo(-headR - 12, headY + bob - 22, -headR - 4, headY + bob - 26);
    ctx.quadraticCurveTo(-headR - 2, headY + bob - 14, -headR + 4, headY + bob - 10);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(headR - 2, headY + bob - 8);
    ctx.quadraticCurveTo(headR + 12, headY + bob - 22, headR + 4, headY + bob - 26);
    ctx.quadraticCurveTo(headR + 2, headY + bob - 14, headR - 4, headY + bob - 10);
    ctx.fill();
    ctx.fillStyle = '#3a2418';
    rr(ctx, -8, headY + bob + 8, 16, 12, 4);
    ctx.fill();
  } else {
    // Headband + flowing scarf.
    ctx.fillStyle = def.dark;
    ctx.fillRect(-headR, headY + bob - 8, headR * 2, 6);
    const flutter = Math.sin(t * 0.12) * 6;
    ctx.fillStyle = def.color;
    ctx.beginPath();
    ctx.moveTo(-f.facing * headR, headY + bob - 4);
    ctx.lineTo(-f.facing * (headR + 34), headY + bob + 2 + flutter);
    ctx.lineTo(-f.facing * (headR + 30), headY + bob + 12 + flutter);
    ctx.lineTo(-f.facing * headR, headY + bob + 6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#20242e';
    ctx.beginPath();
    ctx.arc(f.facing * 5, headY + bob - 6, 9, 0, Math.PI * 2);
    ctx.fill();
  }

  // Eyes (both look toward the foe).
  ctx.fillStyle = '#1a1025';
  ctx.beginPath();
  ctx.arc(f.facing * 6, headY + bob - 1, 2.2, 0, Math.PI * 2);
  ctx.fill();

  // Arms, posed by state.
  const armY = shoulderY + 8 + bob;
  const reach = armReach(f);
  if (def.id === 'bara') {
    // Back arm holds the hammer; front arm punches / guards.
    const hammerUp = f.attackKind === 'heavy' || f.attackKind === 'special';
    const hx = -f.facing * 16;
    const hy = armY - (hammerUp ? 26 : 6);
    limb(ctx, -f.facing * 8, armY, hx, hy, 10, def.dark);
    // Hammer: handle + head.
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(f.facing * (hammerUp ? -0.9 : 0.5));
    ctx.fillStyle = '#6b4226';
    ctx.fillRect(-3, -26, 6, 34);
    ctx.fillStyle = '#8a8f98';
    rr(ctx, -16, -38, 32, 16, 4);
    ctx.fill();
    ctx.fillStyle = '#ff8c42';
    ctx.fillRect(-16, -38, 32, 5);
    ctx.restore();
    // Front arm.
    const fx = f.facing * (10 + reach);
    const fy = armY + (f.state === 'attack' ? -4 : 8);
    limb(ctx, f.facing * 8, armY, fx, fy, 10, def.skin);
    ctx.fillStyle = def.skin;
    ctx.beginPath();
    ctx.arc(fx, fy, 7, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Sora: slim arms, open palms; special casts the gust.
    const casting = f.attackKind === 'special';
    const fx = f.facing * (12 + reach);
    const fy = armY + (casting ? -10 : 6);
    limb(ctx, f.facing * 6, armY, fx, fy, 8, def.skin);
    limb(ctx, -f.facing * 6, armY, -f.facing * 14, armY + 12, 8, def.skin);
    ctx.fillStyle = def.skin;
    ctx.beginPath();
    ctx.arc(fx, fy, 6, 0, Math.PI * 2);
    ctx.fill();
    if (casting) {
      const g = ctx.createRadialGradient(fx + f.facing * 12, fy, 2, fx + f.facing * 12, fy, 26);
      g.addColorStop(0, 'rgba(125,249,232,0.9)');
      g.addColorStop(1, 'rgba(125,249,232,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(fx + f.facing * 12, fy, 26, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Block shield: a readable arc in front of the guard.
  if (f.state === 'block') {
    ctx.strokeStyle = 'rgba(155,231,255,0.85)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(f.facing * (def.width / 2 + 4), armY - 6, 34, -Math.PI / 2.4, Math.PI / 2.4);
    ctx.stroke();
    ctx.fillStyle = 'rgba(155,231,255,0.18)';
    ctx.beginPath();
    ctx.arc(f.facing * (def.width / 2 + 4), armY - 6, 34, -Math.PI / 2.4, Math.PI / 2.4);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

// How far the front arm reaches right now (0 = guard, 1 = full extension).
function armReach(f) {
  if (f.state !== 'attack' || !f.attack) return 0;
  const timing = MOVE_TIMING[f.attack.kind];
  if (f.attack.phase === 'startup') return (f.stateT / timing.startup) * 0.35;
  if (f.attack.phase === 'active') return 1;
  return 1 - (f.stateT - timing.startup - timing.active) / timing.recovery * 0.7;
}

function drawProjectiles(ctx, match) {
  for (const p of match.projectiles) {
    const x = p.x;
    const y = GROUND_Y + p.y;
    const g = ctx.createRadialGradient(x, y, 2, x, y, p.size * 2.2);
    g.addColorStop(0, 'rgba(255,255,255,0.95)');
    g.addColorStop(0.4, p.color);
    g.addColorStop(1, 'rgba(46,196,182,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, p.size * 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#eafffb';
    ctx.beginPath();
    ctx.arc(x, y, p.size * 0.55, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawParticles(ctx, match) {
  for (const p of match.particles) {
    const x = p.x;
    const y = GROUND_Y + p.y;
    const a = Math.max(0, p.life / p.maxLife);
    if (p.kind === 'spark') {
      ctx.fillStyle = p.color;
      ctx.globalAlpha = a;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(p.life * 0.4);
      ctx.fillRect(-p.size / 2, -1.5, p.size, 3);
      ctx.fillRect(-1.5, -p.size / 2, 3, p.size);
      ctx.restore();
    } else if (p.kind === 'shield') {
      ctx.globalAlpha = a * 0.9;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(x, y, p.size * (1.6 - a * 0.6), 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.globalAlpha = a * 0.5;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(x, y, p.size * a, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

// --- HUD: health bars, names, round pips, timer, banners. ---
function drawHealthBar(ctx, x, y, w, hp, ghost, color, flip) {
  ctx.fillStyle = 'rgba(10,6,18,0.85)';
  rr(ctx, x, y, w, 22, 6);
  ctx.fill();
  const frac = Math.max(0, hp / 100);
  const gfrac = Math.max(0, ghost / 100);
  const gx = flip ? x + w * (1 - gfrac) : x;
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  rr(ctx, gx, y + 3, w * gfrac, 16, 4);
  ctx.fill();
  const hx = flip ? x + w * (1 - frac) : x;
  const grad = ctx.createLinearGradient(x, y, x + w, y);
  grad.addColorStop(0, color);
  grad.addColorStop(1, '#ffe066');
  ctx.fillStyle = grad;
  if (frac > 0) { rr(ctx, hx, y + 3, Math.max(6, w * frac), 16, 4); ctx.fill(); }
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = 2;
  rr(ctx, x, y, w, 22, 6);
  ctx.stroke();
}

export function drawHUD(ctx, match) {
  const [a, b] = match.fighters;
  const barW = 480;
  ctx.textBaseline = 'alphabetic';

  // Fighter names.
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillStyle = '#ff8c42';
  ctx.textAlign = 'left';
  ctx.fillText('BARA', 60, 52);
  ctx.fillStyle = '#2ec4b6';
  ctx.textAlign = 'right';
  ctx.fillText('SORA', 1220, 52);

  // Health bars.
  drawHealthBar(ctx, 60, 62, barW, a.hp, a.hpGhost, '#ff6b35', false);
  drawHealthBar(ctx, 740, 62, barW, b.hp, b.hpGhost, '#2ec4b6', true);

  // Round-win pips.
  for (let i = 0; i < 2; i++) {
    ctx.fillStyle = i < a.wins ? '#ffd166' : 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(76 + i * 26, 104, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = i < b.wins ? '#ffd166' : 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(1204 - i * 26, 104, 8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.font = '13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(a.def.moves.special.cooldown ? (a.specialCd <= 0 ? 'EMBER SLAM READY  [H]' : `EMBER SLAM ${Math.ceil(a.specialCd / 60)}s  [H]`) : '', 60, 130);
  ctx.textAlign = 'right';
  ctx.fillText(b.specialCd <= 0 ? 'STORM GUST READY  [/]' : `STORM GUST ${Math.ceil(b.specialCd / 60)}s  [/]`, 1220, 130);

  // Timer.
  const secs = Math.max(0, Math.ceil(match.timerFrames / 60));
  ctx.fillStyle = 'rgba(10,6,18,0.85)';
  ctx.beginPath();
  ctx.arc(640, 74, 42, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = secs <= 10 ? '#ff4757' : 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = secs <= 10 ? '#ff6b81' : '#ffffff';
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(secs), 640, 88);
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText(`ROUND ${match.round} · FIRST TO 2`, 640, 132);
}

function drawBanner(ctx, big, small, color = '#ffffff') {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(0,0,0,0.7)';
  ctx.shadowBlur = 18;
  ctx.fillStyle = color;
  ctx.font = 'bold 96px system-ui, sans-serif';
  ctx.fillText(big, 640, 330);
  ctx.shadowBlur = 0;
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.fillText(small, 640, 380);
  ctx.restore();
}

// --- Title screen: the game, its fighters and its controls at a glance. ---
export function drawTitle(ctx, match, t) {
  drawStage(ctx, t);
  // Idle fighters posed on the roof.
  const [a, b] = match.fighters;
  a.x = 290; a.y = 0; a.facing = 1; a.state = 'idle';
  b.x = 990; b.y = 0; b.facing = -1; b.state = 'idle';
  drawFighter(ctx, a, t);
  drawFighter(ctx, b, t);

  ctx.fillStyle = 'rgba(16,8,28,0.55)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText('T W O - P L A Y E R   F I G H T I N G', 640, 92);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 92px system-ui, sans-serif';
  ctx.shadowColor = 'rgba(255,107,53,0.8)';
  ctx.shadowBlur = 30;
  ctx.fillText('EMBER CLASH', 640, 190);
  ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('BARA, the Ember Smith  vs  SORA, the Storm Dancer', 640, 232);
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillText('Best of 3 · 60-second rounds · hold away from your foe to block', 640, 262);

  // Controls, two columns.
  ctx.textAlign = 'left';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillStyle = '#ff8c42';
  ctx.fillText('PLAYER 1 — BARA', 330, 330);
  ctx.fillStyle = '#2ec4b6';
  ctx.fillText('PLAYER 2 — SORA', 700, 330);
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  const p1 = ['A / D — move', 'W — jump', 'S — crouch', 'Hold A — block', 'F — jab', 'G — heavy hammer', 'H — Ember Slam'];
  const p2 = ['← / → — move', '↑ — jump', '↓ — crouch', 'Hold → — block', ', — jab', '. — heavy strike', '/ — Storm Gust'];
  p1.forEach((line, i) => ctx.fillText(line, 330, 360 + i * 26));
  p2.forEach((line, i) => ctx.fillText(line, 700, 360 + i * 26));

  const pulse = 0.65 + Math.sin(t * 0.08) * 0.35;
  ctx.globalAlpha = pulse;
  ctx.textAlign = 'center';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('CLICK OR PRESS ENTER TO START', 640, 590);
  ctx.globalAlpha = 1;
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.fillText('P pause · R rematch · M mute', 640, 622);
}

export function drawScene(ctx, match, screen, t) {
  ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  if (screen === 'title') {
    drawTitle(ctx, match, t);
    return;
  }
  drawStage(ctx, t);
  drawProjectiles(ctx, match);
  // Far fighter first so the near one overlaps correctly.
  const [a, b] = match.fighters;
  drawFighter(ctx, a, t);
  drawFighter(ctx, b, t);
  drawParticles(ctx, match);
  drawHUD(ctx, match);

  if (match.phase === 'intro') {
    drawBanner(ctx, match.banner, match.subBanner, '#ffe066');
  } else if (match.phase === 'fight' && match.phaseT < 40 && match.banner === 'FIGHT!') {
    drawBanner(ctx, 'FIGHT!', '', '#ffffff');
  } else if (match.phase === 'roundEnd') {
    drawBanner(ctx, match.banner, match.subBanner, match.banner === 'K.O.' ? '#ff4757' : '#ffe066');
  } else if (match.phase === 'matchEnd') {
    drawBanner(ctx, match.banner, match.subBanner, '#ffd166');
  }

  if (screen === 'paused') {
    ctx.fillStyle = 'rgba(10,6,18,0.65)';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.fillText('PAUSED', 640, 340);
    ctx.font = '22px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillText('P or Esc to resume · R to rematch', 640, 390);
    return;
  }

  // Bottom control reminder during a fight.
  if (match.phase === 'fight') {
    ctx.textAlign = 'center';
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fillText('P1: A/D move · W jump · F jab · G heavy · H special      P2: ←/→ move · ↑ jump · , jab · . heavy · / special', 640, 700);
  }
}
