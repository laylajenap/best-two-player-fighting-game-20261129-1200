// main.js — the game loop and the screens: title, fight, pause, rematch.
// Wires input, world, renderer and sound together; owns no rules itself.
import { CANVAS_WIDTH, CANVAS_HEIGHT } from './config.js';
import { createMatch, stepMatch, rematch } from './world.js';
import { Keyboard } from './input.js';
import { SoundFX } from './audio.js';
import { drawScene } from './render.js';
import { runShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = CANVAS_WIDTH;
canvas.height = CANVAS_HEIGHT;

const keyboard = new Keyboard();
keyboard.attach();
const sfx = new SoundFX();

let screen = 'title'; // title | game | paused
let match = createMatch(Date.now() % 100000);
let frame = 0;
let muted = false;

// Screenshot mode: ?shot=title|fight|special|ko renders one deterministic
// scene from the game's own code and reports readiness for capture.
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
if (shotName) {
  try {
    const scene = runShot(shotName);
    match = scene.match;
    screen = scene.screen;
    const hint = document.getElementById('hint');
    if (hint) hint.style.display = 'none';
    drawScene(ctx, match, screen, 120);
    document.title = `Ember Clash — ${shotName}`;
    window.__shotReady = true;
  } catch (err) {
    console.error('shot failed', err);
    document.title = `Ember Clash — shot error: ${err.message}`;
    window.__shotReady = false;
    window.__shotError = String(err);
  }
} else {
  // Live game loop, fixed 60fps steps.
  let last = performance.now();
  let acc = 0;
  function loop(now) {
    requestAnimationFrame(loop);
    acc += Math.min(100, now - last);
    last = now;
    while (acc >= 1000 / 60) {
      acc -= 1000 / 60;
      tick();
    }
    drawScene(ctx, match, screen, frame);
  }

  function tick() {
    frame++;
    if (keyboard.tapped('KeyM')) {
      muted = !muted;
      sfx.enabled = !muted;
    }
    if (screen === 'title') {
      if (keyboard.anyConfirm()) {
        sfx.ensure();
        screen = 'game';
        match = createMatch(Date.now() % 100000);
      }
      keyboard.endFrame();
      return;
    }
    if (keyboard.tapped('KeyP') || keyboard.tapped('Escape')) {
      screen = screen === 'paused' ? 'game' : 'paused';
    }
    if (screen === 'paused') {
      if (keyboard.tapped('KeyR')) {
        rematch(match);
        screen = 'game';
      }
      keyboard.endFrame();
      return;
    }
    // screen === 'game'
    if (match.phase === 'matchEnd' && keyboard.tapped('KeyR')) {
      rematch(match);
    }
    stepMatch(match, keyboard.playerInput('p1'), keyboard.playerInput('p2'));
    for (const ev of match.events) sfx.playEvent(ev);
    keyboard.endFrame();
  }

  canvas.addEventListener('click', () => {
    sfx.ensure();
    if (screen === 'title') {
      screen = 'game';
      match = createMatch(Date.now() % 100000);
    }
  });
  requestAnimationFrame(loop);
}
