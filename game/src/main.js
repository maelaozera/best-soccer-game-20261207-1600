// Sunset Derby — the game loop and the screen state machine.
// Fixed-step simulation at 60 Hz, input wired to the controlled player,
// sounds on the big moments, and the ?shot= staging mode that paints the
// screenshots.

import {
  CANVAS_WIDTH,
  CANVAS_HEIGHT,
  PHYSICS,
  SHOOTING,
} from './config.js';
import { seedFromUrl } from './random.js';
import { createInput } from './input.js';
import { createSoundBoard } from './audio.js';
import { drawMatch } from './render.js';
import { stageShot } from './shots.js';
import { computeAiIntents } from './ai.js';
import {
  PHASE_TITLE,
  PHASE_PLAY,
  PHASE_GOAL,
  PHASE_FULLTIME,
  PHASE_PAUSED,
  createMatch,
  controlledPlayer,
  movePlayer,
  updateBall,
  checkTraps,
  checkTackles,
  tickMatch,
  kickBall,
  passBall,
  startMatch,
  restartMatch,
} from './world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const seed = seedFromUrl(window.location.search);
const shotName = params.get('shot');

const match = createMatch(seed);
const input = createInput(canvas);
const sounds = createSoundBoard();

// What the renderer needs beyond the match itself.
const view = {
  controlled: null,
  shotCharge: 0,
};

let phaseBeforePause = PHASE_PLAY;
let chargingShot = false;
let chargeSeconds = 0;
let spaceWasDown = false;
let seenEvents = 0;
let seenPhase = match.phase;

// Screenshot mode: stage the scene, paint it twice so every canvas state
// settles, then signal readiness. No loop runs in this mode.
if (shotName) {
  stageShot(match, shotName);
  view.controlled = controlledPlayer(match);
  drawMatch(ctx, match, view);
  drawMatch(ctx, match, view);
  window.__shotReady = true;
} else {
  requestAnimationFrame(frame);
}

let lastTime = performance.now();
let accumulator = 0;

function frame(now) {
  requestAnimationFrame(frame);
  const elapsed = Math.min(0.25, (now - lastTime) / 1000);
  lastTime = now;
  accumulator += elapsed;
  let steps = 0;
  while (accumulator >= PHYSICS.stepSeconds && steps < 5) {
    stepGame(PHYSICS.stepSeconds);
    accumulator -= PHYSICS.stepSeconds;
    steps += 1;
  }
  if (steps === 5) accumulator = 0;
  view.controlled = match.phase === PHASE_PLAY ? controlledPlayer(match) : null;
  view.shotCharge = chargingShot ? chargeSeconds / SHOOTING.chargeSeconds : 0;
  drawMatch(ctx, match, view);
}

function stepGame(dt) {
  handleGlobalKeys();
  if (match.phase === PHASE_TITLE) {
    if (input.consumePressed('Enter') || input.mouse.leftClicked) {
      sounds.ensure();
      sounds.click();
      sounds.whistle(1);
      startMatch(match);
    }
    input.mouse.leftClicked = false;
    input.mouse.rightClicked = false;
    return;
  }
  if (match.phase === PHASE_PAUSED) {
    if (input.consumePressed('KeyP') || input.consumePressed('Escape')) {
      match.phase = phaseBeforePause;
      sounds.click();
    }
    input.mouse.leftClicked = false;
    input.mouse.rightClicked = false;
    return;
  }
  if (match.phase === PHASE_FULLTIME) {
    if (input.consumePressed('KeyR') || input.consumePressed('Enter')) {
      sounds.click();
      sounds.whistle(1);
      restartMatch(match);
    }
    input.mouse.leftClicked = false;
    input.mouse.rightClicked = false;
    return;
  }

  // Goal celebration: players stand still while the crowd cheers.
  if (match.phase === PHASE_GOAL) {
    tickMatch(match, dt);
    playNewEventSounds();
    input.mouse.leftClicked = false;
    input.mouse.rightClicked = false;
    return;
  }

  // Live play.
  const controlled = controlledPlayer(match);
  const intents = computeAiIntents(match, controlled, false);
  for (const player of match.players) {
    if (player === controlled) {
      driveControlledPlayer(player, dt);
    } else {
      const intent = intents.get(player) || { x: 0, y: 0, sprint: false };
      movePlayer(match, player, intent.x, intent.y, intent.sprint, dt);
    }
  }
  updateBall(match, dt);
  checkTraps(match);
  checkTackles(match);
  tickMatch(match, dt);
  playNewEventSounds();
  if (match.phase === PHASE_FULLTIME) sounds.whistle(3);
  input.mouse.leftClicked = false;
  input.mouse.rightClicked = false;
}

// Keys that work on any screen: pause, mute.
function handleGlobalKeys() {
  if (match.phase === PHASE_PLAY) {
    if (input.consumePressed('KeyP') || input.consumePressed('Escape')) {
      phaseBeforePause = PHASE_PLAY;
      match.phase = PHASE_PAUSED;
      sounds.click();
    }
  }
  if (input.consumePressed('KeyM')) {
    sounds.setMuted(!sounds.muted);
  }
}

// Move the human's player from the keyboard, and fire pass/shoot actions.
function driveControlledPlayer(player, dt) {
  const move = input.moveDirection();
  movePlayer(match, player, move.x, move.y, input.isSprinting(), dt);

  const hasBall = match.ball.owner === player;
  if (!hasBall) {
    chargingShot = false;
    chargeSeconds = 0;
    spaceWasDown = input.isDown('Space');
    return;
  }

  // X or a left click passes toward the mouse, or the way the player faces.
  if (input.consumePressed('KeyX') || input.mouse.leftClicked) {
    const aim = aimDirection(player);
    if (passBall(match, player, aim.x, aim.y)) sounds.kick(0.4);
    chargingShot = false;
    chargeSeconds = 0;
  }

  // A right click shoots at the cursor with a firm medium power.
  if (input.mouse.rightClicked) {
    const aim = aimDirection(player);
    if (kickBall(match, player, aim.x, aim.y, 0.65, 'shoot')) sounds.kick(0.7);
    chargingShot = false;
    chargeSeconds = 0;
  }

  // Space charges a shot; releasing it fires toward the aim.
  const spaceDown = input.isDown('Space');
  if (spaceDown && !spaceWasDown) {
    chargingShot = true;
    chargeSeconds = 0;
  }
  if (chargingShot && spaceDown) {
    chargeSeconds = Math.min(SHOOTING.chargeSeconds, chargeSeconds + dt);
  }
  if (chargingShot && !spaceDown) {
    const aim = aimDirection(player);
    const power = 0.25 + 0.75 * (chargeSeconds / SHOOTING.chargeSeconds);
    if (kickBall(match, player, aim.x, aim.y, power, 'shoot')) {
      sounds.kick(power);
    }
    chargingShot = false;
    chargeSeconds = 0;
  }
  spaceWasDown = spaceDown;
}

// Aim at the mouse when it is over the canvas, else where the player faces.
function aimDirection(player) {
  if (input.mouse.inside) {
    const dx = input.mouse.x - player.x;
    const dy = input.mouse.y - player.y;
    if (Math.hypot(dx, dy) > 12) return { x: dx, y: dy };
  }
  return { x: player.facing.x, y: player.facing.y };
}

// Whistle and crowd noise for events the step just produced.
function playNewEventSounds() {
  if (match.events.length > seenEvents) {
    for (let i = seenEvents; i < match.events.length; i += 1) {
      const event = match.events[i];
      if (event.type === 'goal') {
        sounds.whistle(2);
        sounds.cheer();
      }
    }
    seenEvents = match.events.length;
  }
  if (seenPhase !== match.phase) {
    seenPhase = match.phase;
  }
}
