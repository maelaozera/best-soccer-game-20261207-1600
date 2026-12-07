// Sunset Derby — the match state, the ball physics and the rules of play.
// This module owns the data (players, ball, clock, score) and the steps that
// move it. Decisions about where to run live in ai.js; drawing lives in
// render.js; this file only answers "what happens next".

import {
  PITCH,
  PITCH_RIGHT,
  PITCH_BOTTOM,
  PITCH_CENTER_X,
  PITCH_CENTER_Y,
  GOAL_HALF_HEIGHT,
  CROSSBAR_HEIGHT,
  MATCH_SECONDS,
  GOAL_CELEBRATION_SECONDS,
  TEAM_EMBER,
  TEAM_TIDE,
  TEAMS,
  FORMATION,
  PHYSICS,
  SHOOTING,
  PASSING,
  STAMINA,
} from './config.js';
import { createRng } from './random.js';

export const PHASE_TITLE = 'title';
export const PHASE_PLAY = 'play';
export const PHASE_GOAL = 'goal';
export const PHASE_FULLTIME = 'fulltime';
export const PHASE_PAUSED = 'paused';

// Build a fresh match. Players start in formation, the ball at the centre
// spot, and Ember kicking off.
export function createMatch(seed) {
  const rng = createRng(seed);
  const match = {
    seed,
    rng,
    phase: PHASE_TITLE,
    phaseTimer: 0,
    clockSeconds: MATCH_SECONDS,
    score: { [TEAM_EMBER]: 0, [TEAM_TIDE]: 0 },
    // Which team kicks off after a goal.
    kickoffTeam: TEAM_EMBER,
    players: [],
    ball: makeBall(),
    // Last few ball positions, for the motion trail in the renderer.
    ballTrail: [],
    events: [],
    crowdExcitement: 0,
    goalScorer: null,
    // True while the controlled player holds Space to charge a shot.
    shotCharge: 0,
    stats: { passes: 0, shots: 0, tackles: 0 },
  };
  for (const team of [TEAM_EMBER, TEAM_TIDE]) {
    FORMATION.forEach((slot, index) => {
      match.players.push(makePlayer(team, slot, index, match));
    });
  }
  resetKickoff(match, TEAM_EMBER);
  return match;
}

function makeBall() {
  return {
    x: PITCH_CENTER_X,
    y: PITCH_CENTER_Y,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    // Sideways bend left on a shot, px per second squared.
    curl: 0,
    owner: null,
    lastTouch: null,
  };
}

function makePlayer(team, slot, index, match) {
  const attack = TEAMS[team].attackDirection;
  const fx = attack === 1 ? slot.fx : 1 - slot.fx;
  const homeX = PITCH.x + fx * PITCH.width;
  const homeY = PITCH.y + slot.fy * PITCH.height;
  return {
    id: `${team}-${index}`,
    team,
    role: slot.role,
    number: slot.number,
    x: homeX,
    y: homeY,
    vx: 0,
    vy: 0,
    homeX,
    homeY,
    stamina: STAMINA.max,
    sprinting: false,
    facing: { x: attack, y: 0 },
    // Seconds until this player may act again (pass/shot cooldown).
    actionCooldown: 0,
    // Seconds until this player may steal the ball again.
    tackleCooldown: 0,
  };
}

// Put everyone back in formation and give the ball to the kicking-off team.
export function resetKickoff(match, kickingTeam) {
  match.kickoffTeam = kickingTeam;
  for (const player of match.players) {
    player.x = player.homeX;
    player.y = player.homeY;
    player.vx = 0;
    player.vy = 0;
    player.stamina = STAMINA.max;
    player.actionCooldown = 0;
    player.tackleCooldown = 0;
  }
  // The kicking team's number 10 starts with the ball at the centre spot.
  const kicker = match.players.find(
    (p) => p.team === kickingTeam && p.number === 10,
  );
  kicker.x = PITCH_CENTER_X - TEAMS[kickingTeam].attackDirection * 26;
  kicker.y = PITCH_CENTER_Y;
  kicker.facing = { x: TEAMS[kickingTeam].attackDirection, y: 0 };
  match.ball = makeBall();
  match.ball.owner = kicker;
  match.ball.lastTouch = kicker;
  match.ballTrail = [];
  match.shotCharge = 0;
  // Nudge the other forward off the spot so the kick-off looks real.
  const partner = match.players.find(
    (p) => p.team === kickingTeam && p.number === 9,
  );
  partner.x = PITCH_CENTER_X + TEAMS[kickingTeam].attackDirection * -70;
  partner.y = PITCH_CENTER_Y + 46;
}

// The Ember outfield player nearest the ball is the one the human drives.
// When the ball is loose the nearest player takes over; the keeper is never
// handed to the human.
export function controlledPlayer(match) {
  let best = null;
  let bestDistance = Infinity;
  for (const player of match.players) {
    if (player.team !== TEAM_EMBER || player.role === 'GK') continue;
    const d = Math.hypot(player.x - match.ball.x, player.y - match.ball.y);
    if (d < bestDistance) {
      bestDistance = d;
      best = player;
    }
  }
  return best;
}

export function ballOwner(match) {
  return match.ball.owner;
}

export function opponentsOf(match, team) {
  return match.players.filter((p) => p.team !== team);
}

export function teammatesOf(match, player) {
  return match.players.filter((p) => p.team === player.team && p !== player);
}

// Move one player toward a wanted velocity, with acceleration and stamina.
export function movePlayer(match, player, wantX, wantY, sprint, dt) {
  const speed = sprint && player.stamina > STAMINA.sprintFloor
    ? PHYSICS.playerSprintSpeed
    : PHYSICS.playerWalkSpeed;
  const carrying = match.ball.owner === player;
  const capped = speed * (carrying ? PHYSICS.dribbleSpeedFactor : 1);
  const length = Math.hypot(wantX, wantY);
  const targetVx = length > 0 ? (wantX / length) * capped : 0;
  const targetVy = length > 0 ? (wantY / length) * capped : 0;
  const accel = PHYSICS.playerAcceleration * dt;
  player.vx = approach(player.vx, targetVx, accel);
  player.vy = approach(player.vy, targetVy, accel);
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  player.x = clamp(player.x, PITCH.x + PHYSICS.playerRadius, PITCH_RIGHT - PHYSICS.playerRadius);
  player.y = clamp(player.y, PITCH.y + PHYSICS.playerRadius, PITCH_BOTTOM - PHYSICS.playerRadius);
  if (length > 0) {
    player.facing = { x: wantX / length, y: wantY / length };
  }
  player.sprinting = sprint && length > 0 && player.stamina > STAMINA.sprintFloor;
  if (player.sprinting) {
    player.stamina = Math.max(0, player.stamina - STAMINA.sprintDrainPerSecond * dt);
  } else {
    player.stamina = Math.min(STAMINA.max, player.stamina + STAMINA.regenPerSecond * dt);
  }
  player.actionCooldown = Math.max(0, player.actionCooldown - dt);
  player.tackleCooldown = Math.max(0, player.tackleCooldown - dt);
}

function approach(value, target, maxStep) {
  if (value < target) return Math.min(target, value + maxStep);
  if (value > target) return Math.max(target, value - maxStep);
  return value;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

// One physics step for the ball: friction, lift, curl, walls and goals.
export function updateBall(match, dt) {
  const ball = match.ball;
  if (ball.owner) {
    const owner = ball.owner;
    ball.x = owner.x + owner.facing.x * (PHYSICS.playerRadius + PHYSICS.ballRadius + 2);
    ball.y = owner.y + owner.facing.y * (PHYSICS.playerRadius + PHYSICS.ballRadius + 2);
    ball.z = 0;
    ball.vx = 0;
    ball.vy = 0;
    ball.vz = 0;
    ball.curl = 0;
    return;
  }

  // Curl bends the flight sideways and fades as the ball travels.
  if (ball.curl !== 0) {
    ball.vy += ball.curl * dt;
    ball.curl *= Math.pow(0.5, dt / SHOOTING.curlDecaySeconds);
    if (Math.abs(ball.curl) < 4) ball.curl = 0;
  }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  if (ball.z > 0) {
    ball.vz -= PHYSICS.ballGravity * dt;
    ball.vx *= Math.pow(PHYSICS.ballAirDrag, dt * 60);
    ball.vy *= Math.pow(PHYSICS.ballAirDrag, dt * 60);
  } else {
    ball.z = 0;
    if (ball.vz < 0) ball.vz = -ball.vz * PHYSICS.ballBounceKeep;
    ball.vx *= Math.pow(PHYSICS.ballFriction, dt * 60);
    ball.vy *= Math.pow(PHYSICS.ballFriction, dt * 60);
  }
  if (ball.z <= 0 && Math.abs(ball.vx) < 6 && Math.abs(ball.vy) < 6) {
    ball.vx = 0;
    ball.vy = 0;
  }

  // Top and bottom touchlines bounce the ball back: the boards keep play
  // flowing instead of stopping for throw-ins.
  if (ball.y < PITCH.y + PHYSICS.ballRadius) {
    ball.y = PITCH.y + PHYSICS.ballRadius;
    ball.vy = Math.abs(ball.vy) * 0.7;
  }
  if (ball.y > PITCH_BOTTOM - PHYSICS.ballRadius) {
    ball.y = PITCH_BOTTOM - PHYSICS.ballRadius;
    ball.vy = -Math.abs(ball.vy) * 0.7;
  }

  // Goal lines: inside the mouth and under the bar is a goal, otherwise
  // the ball bounces off the wall behind the goal.
  if (ball.x < PITCH.x - PHYSICS.ballRadius) {
    if (inGoalMouth(ball.y) && ball.z < CROSSBAR_HEIGHT) {
      registerGoal(match, TEAM_TIDE);
    } else {
      ball.x = PITCH.x - PHYSICS.ballRadius;
      ball.vx = Math.abs(ball.vx) * 0.6;
    }
  }
  if (ball.x > PITCH_RIGHT + PHYSICS.ballRadius) {
    if (inGoalMouth(ball.y) && ball.z < CROSSBAR_HEIGHT) {
      registerGoal(match, TEAM_EMBER);
    } else {
      ball.x = PITCH_RIGHT + PHYSICS.ballRadius;
      ball.vx = -Math.abs(ball.vx) * 0.6;
    }
  }

  match.ballTrail.push({ x: ball.x, y: ball.y, z: ball.z });
  if (match.ballTrail.length > 14) match.ballTrail.shift();
}

function inGoalMouth(y) {
  return Math.abs(y - PITCH_CENTER_Y) <= GOAL_HALF_HEIGHT;
}

function registerGoal(match, scoringTeam) {
  if (match.phase !== PHASE_PLAY) return;
  match.score[scoringTeam] += 1;
  match.goalScorer = scoringTeam;
  match.phase = PHASE_GOAL;
  match.phaseTimer = GOAL_CELEBRATION_SECONDS;
  match.crowdExcitement = 1;
  match.ball.vx = 0;
  match.ball.vy = 0;
  match.events.push({
    type: 'goal',
    team: scoringTeam,
    at: MATCH_SECONDS - match.clockSeconds,
  });
}

// A free ball is trapped by the first player close enough and slow enough;
// a keeper may claim a faster ball inside his box.
export function checkTraps(match) {
  const ball = match.ball;
  if (ball.owner || match.phase !== PHASE_PLAY) return;
  const speed = Math.hypot(ball.vx, ball.vy);
  for (const player of match.players) {
    const d = Math.hypot(player.x - ball.x, player.y - ball.y);
    const keeperClaim = player.role === 'GK' && d < 26 && speed < 900;
    if ((speed < 430 && d < PHYSICS.trapRadius) || keeperClaim) {
      ball.owner = player;
      ball.lastTouch = player;
      ball.vx = 0;
      ball.vy = 0;
      ball.vz = 0;
      ball.z = 0;
      ball.curl = 0;
      return;
    }
  }
}

// An opponent close to the carrier can poke the ball loose.
export function checkTackles(match) {
  const ball = match.ball;
  if (!ball.owner || match.phase !== PHASE_PLAY) return;
  const carrier = ball.owner;
  for (const player of match.players) {
    if (player.team === carrier.team) continue;
    if (player.tackleCooldown > 0) continue;
    const d = Math.hypot(player.x - ball.x, player.y - ball.y);
    if (d < PHYSICS.tackleRadius) {
      // A standing tackle succeeds about a third of the time per attempt;
      // the cooldown keeps it from firing every frame.
      if (match.rng.chance(0.35)) {
        ball.owner = player;
        ball.lastTouch = player;
        player.tackleCooldown = 0.9;
        carrier.tackleCooldown = 0.9;
        match.stats.tackles += 1;
        match.events.push({ type: 'tackle', team: player.team });
      } else {
        player.tackleCooldown = 0.45;
      }
      return;
    }
  }
}

// Kick the ball in a direction with a power from 0 to 1. A shot lifts and
// bends; a pass stays low. Returns true when the kick happened.
export function kickBall(match, player, dirX, dirY, power, kind) {
  if (match.ball.owner !== player) return false;
  if (player.actionCooldown > 0) return false;
  const length = Math.hypot(dirX, dirY) || 1;
  const nx = dirX / length;
  const ny = dirY / length;
  const ball = match.ball;
  ball.owner = null;
  if (kind === 'shoot') {
    const speed = SHOOTING.minPower + (SHOOTING.maxPower - SHOOTING.minPower) * power;
    ball.vx = nx * speed;
    ball.vy = ny * speed;
    ball.vz = SHOOTING.maxLift * power;
    // A shooter drifting sideways bends the shot the same way.
    const sideStep = player.vx * -ny + player.vy * nx;
    ball.curl = clamp(sideStep * 0.9, -SHOOTING.curlFromSidestep, SHOOTING.curlFromSidestep);
    match.stats.shots += 1;
  } else {
    const speed = PASSING.minSpeed + (PASSING.maxSpeed - PASSING.minSpeed) * power;
    ball.vx = nx * speed;
    ball.vy = ny * speed;
    ball.vz = 0;
  }
  ball.z = 0;
  ball.lastTouch = player;
  player.actionCooldown = 0.35;
  match.ballTrail = [];
  return true;
}

// Pass to the teammate best aligned with the given direction.
export function passBall(match, player, dirX, dirY) {
  const mates = teammatesOf(match, player);
  if (mates.length === 0) return false;
  const length = Math.hypot(dirX, dirY) || 1;
  const nx = dirX / length;
  const ny = dirY / length;
  let best = null;
  let bestScore = -Infinity;
  for (const mate of mates) {
    const dx = mate.x - player.x;
    const dy = mate.y - player.y;
    const dist = Math.hypot(dx, dy) || 1;
    const alignment = (dx * nx + dy * ny) / dist;
    if (alignment < 0.1) continue;
    const score = alignment * 2 - dist / 900;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  if (!best) best = mates[0];
  const leadX = best.x + best.vx * PASSING.leadSeconds;
  const leadY = best.y + best.vy * PASSING.leadSeconds;
  const dx = leadX - player.x;
  const dy = leadY - player.y;
  const dist = Math.hypot(dx, dy);
  const power = clamp(dist / 700, 0.15, 1);
  if (kickBall(match, player, dx, dy, power, 'pass')) {
    match.stats.passes += 1;
    return true;
  }
  return false;
}

// Aim at the opponents' goal from a player's position, with a little error
// so not every shot is on target.
export function aimAtGoal(match, player, errorPx) {
  const targetX = TEAMS[player.team].attackDirection === 1 ? PITCH_RIGHT : PITCH.x;
  const targetY = PITCH_CENTER_Y + match.rng.range(-errorPx, errorPx);
  return { x: targetX - player.x, y: targetY - player.y };
}

// Tick the clock and the celebration timer; called once per step.
export function tickMatch(match, dt) {
  match.crowdExcitement = Math.max(0, match.crowdExcitement - dt * 0.25);
  if (match.phase === PHASE_PLAY) {
    match.clockSeconds = Math.max(0, match.clockSeconds - dt);
    if (match.clockSeconds <= 0) {
      match.phase = PHASE_FULLTIME;
      match.phaseTimer = 0;
      match.ball.owner = null;
      match.events.push({ type: 'fulltime' });
    }
  } else if (match.phase === PHASE_GOAL) {
    match.phaseTimer -= dt;
    if (match.phaseTimer <= 0) {
      const conceding = match.goalScorer === TEAM_EMBER ? TEAM_TIDE : TEAM_EMBER;
      resetKickoff(match, conceding);
      match.phase = PHASE_PLAY;
      match.goalScorer = null;
    }
  }
}

// Start a match from the title screen.
export function startMatch(match) {
  match.phase = PHASE_PLAY;
  match.clockSeconds = MATCH_SECONDS;
  match.score = { [TEAM_EMBER]: 0, [TEAM_TIDE]: 0 };
  match.events = [];
  match.stats = { passes: 0, shots: 0, tackles: 0 };
  resetKickoff(match, TEAM_EMBER);
}

// Restart after full time.
export function restartMatch(match) {
  startMatch(match);
}

export function clockText(match) {
  const total = Math.ceil(match.clockSeconds);
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

export function leadingTeam(match) {
  if (match.score[TEAM_EMBER] > match.score[TEAM_TIDE]) return TEAM_EMBER;
  if (match.score[TEAM_TIDE] > match.score[TEAM_EMBER]) return TEAM_TIDE;
  return null;
}
