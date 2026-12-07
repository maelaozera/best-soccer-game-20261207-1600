// Sunset Derby — the brains of the other nine players and the keeper.
// Each AI player picks a target spot every step: chase the ball, hold a
// formation slot, support the carrier, or guard the goal. When an AI player
// has the ball it decides whether to pass, shoot or dribble on.

import {
  PITCH,
  PITCH_RIGHT,
  PITCH_BOTTOM,
  PITCH_CENTER_X,
  PITCH_CENTER_Y,
  GOAL_HALF_HEIGHT,
  TEAM_EMBER,
  TEAMS,
} from './config.js';
import {
  kickBall,
  passBall,
  aimAtGoal,
  teammatesOf,
  opponentsOf,
} from './world.js';

// Fill an intents map for every player the human does not control. The
// caller moves the players with world.movePlayer. `autopilot` hands every
// player, including Ember's, to the AI — used by the staged screenshots.
export function computeAiIntents(match, controlledPlayer, autopilot) {
  const intents = new Map();
  for (const player of match.players) {
    if (!autopilot && player === controlledPlayer) continue;
    if (match.phase !== 'play') {
      intents.set(player, { x: 0, y: 0, sprint: false });
      continue;
    }
    intents.set(player, intentForPlayer(match, player));
    maybeActWithBall(match, player);
  }
  return intents;
}

function intentForPlayer(match, player) {
  if (player.role === 'GK') return keeperIntent(match, player);
  const ball = match.ball;
  const carrier = ball.owner;
  if (carrier === player) return carrierIntent(match, player);
  if (!carrier) return chaseIntent(match, player);
  if (carrier.team === player.team) return supportIntent(match, player, carrier);
  return defendIntent(match, player, carrier);
}

// The keeper shuffles along his line, tracking the ball, and rushes out
// when the ball comes close.
function keeperIntent(match, keeper) {
  const ball = match.ball;
  const ownGoalX = TEAMS[keeper.team].attackDirection === 1 ? PITCH.x : PITCH_RIGHT;
  const guardX = ownGoalX + TEAMS[keeper.team].attackDirection * -22;
  // Stay on the line between the ball and the middle of the goal.
  const t = clamp((ball.x - ownGoalX) / (PITCH_RIGHT - PITCH.x), 0, 1);
  const lineY = PITCH_CENTER_Y + (ball.y - PITCH_CENTER_Y) * 0.32;
  let targetX = guardX;
  let targetY = lineY;
  const ballDistance = Math.hypot(ball.x - keeper.x, ball.y - keeper.y);
  if (!ball.owner && ballDistance < 260) {
    // Rush a loose ball in the box.
    targetX = ball.x;
    targetY = ball.y;
  }
  return steerToward(keeper, targetX, targetY, ballDistance < 260);
}

// With the ball: dribble up the pitch toward the opponents' goal,
// steering away from the nearest defender.
function carrierIntent(match, player) {
  const goalX = TEAMS[player.team].attackDirection === 1 ? PITCH_RIGHT : PITCH.x;
  const goalY = PITCH_CENTER_Y;
  let dx = goalX - player.x;
  let dy = goalY - player.y;
  const nearestFoe = nearestOf(match, player, opponentsOf(match, player.team));
  if (nearestFoe && nearestFoe.distance < 130) {
    const awayX = player.x - nearestFoe.player.x;
    const awayY = player.y - nearestFoe.player.y;
    const awayLength = Math.hypot(awayX, awayY) || 1;
    dx += (awayX / awayLength) * 160;
    dy += (awayY / awayLength) * 160;
  }
  const length = Math.hypot(dx, dy) || 1;
  return { x: dx / length, y: dy / length, sprint: false };
}

// No one has the ball: the closest outfield player on each side chases it,
// the rest fall back toward their formation slots.
function chaseIntent(match, player) {
  const mates = match.players.filter(
    (p) => p.team === player.team && p.role !== 'GK',
  );
  const closest = mates.reduce((best, mate) => {
    const d = Math.hypot(mate.x - match.ball.x, mate.y - match.ball.y);
    const bestD = Math.hypot(best.x - match.ball.x, best.y - match.ball.y);
    return d < bestD ? mate : best;
  }, mates[0]);
  if (player === closest) {
    return steerToward(player, match.ball.x, match.ball.y, true);
  }
  return holdFormation(match, player);
}

// A teammate has the ball: push up the pitch into space, ahead of the play.
function supportIntent(match, player, carrier) {
  const attack = TEAMS[player.team].attackDirection;
  const aheadX = clamp(
    carrier.x + attack * 190,
    PITCH.x + 60,
    PITCH_RIGHT - 60,
  );
  const laneY = clamp(player.homeY + (carrier.y - PITCH_CENTER_Y) * 0.4, PITCH.y + 50, PITCH_BOTTOM - 50);
  // Drift toward the open lane rather than standing on the carrier.
  const targetX = aheadX * 0.7 + player.homeX * 0.3;
  const targetY = laneY;
  return steerToward(player, targetX, targetY, false);
}

// The other team has the ball: the nearest player presses the carrier,
// the rest drop between the ball and their own goal.
function defendIntent(match, player, carrier) {
  const mates = match.players.filter(
    (p) => p.team === player.team && p.role !== 'GK',
  );
  const closest = mates.reduce((best, mate) => {
    const d = Math.hypot(mate.x - carrier.x, mate.y - carrier.y);
    const bestD = Math.hypot(best.x - carrier.x, best.y - carrier.y);
    return d < bestD ? mate : best;
  }, mates[0]);
  if (player === closest) {
    return steerToward(player, carrier.x, carrier.y, true);
  }
  const ownGoalX = TEAMS[player.team].attackDirection === 1 ? PITCH.x : PITCH_RIGHT;
  const guardX = carrier.x * 0.55 + ownGoalX * 0.45;
  const guardY = clamp(carrier.y * 0.6 + player.homeY * 0.4, PITCH.y + 50, PITCH_BOTTOM - 50);
  return steerToward(player, guardX, guardY, false);
}

function holdFormation(match, player) {
  return steerToward(player, player.homeX, player.homeY, false);
}

// Steer toward a point; sprint only when the target is far away.
function steerToward(player, targetX, targetY, sprint) {
  const dx = targetX - player.x;
  const dy = targetY - player.y;
  const distance = Math.hypot(dx, dy);
  if (distance < 6) return { x: 0, y: 0, sprint: false };
  return {
    x: dx / distance,
    y: dy / distance,
    sprint: sprint && distance > 140,
  };
}

// An AI carrier with the ball: shoot when close, pass when pressed, and
// dribble otherwise. A small random pause keeps the AI from acting every
// single step.
function maybeActWithBall(match, player) {
  if (match.ball.owner !== player) return;
  if (player.actionCooldown > 0) return;
  if (match.rng.chance(0.55)) return;
  const goalX = TEAMS[player.team].attackDirection === 1 ? PITCH_RIGHT : PITCH.x;
  const distanceToGoal = Math.hypot(goalX - player.x, PITCH_CENTER_Y - player.y);
  const nearestFoe = nearestOf(match, player, opponentsOf(match, player.team));
  const pressed = nearestFoe && nearestFoe.distance < 95;

  if (distanceToGoal < 330 && match.rng.chance(0.6)) {
    const aim = aimAtGoal(match, player, 46);
    const power = clamp(1 - distanceToGoal / 700, 0.45, 1);
    kickBall(match, player, aim.x, aim.y, power, 'shoot');
    return;
  }
  if (pressed || match.rng.chance(0.3)) {
    const mates = teammatesOf(match, player);
    const ahead = mates.filter((mate) => {
      const attack = TEAMS[player.team].attackDirection;
      return (mate.x - player.x) * attack > -40;
    });
    if (ahead.length > 0) {
      const target = ahead.reduce((best, mate) => {
        const attack = TEAMS[player.team].attackDirection;
        return (mate.x - player.x) * attack > (best.x - player.x) * attack ? mate : best;
      }, ahead[0]);
      const dx = target.x - player.x;
      const dy = target.y - player.y;
      passBall(match, player, dx, dy);
    }
  }
}

function nearestOf(match, player, candidates) {
  let best = null;
  let bestDistance = Infinity;
  for (const candidate of candidates) {
    const d = Math.hypot(candidate.x - player.x, candidate.y - player.y);
    if (d < bestDistance) {
      bestDistance = d;
      best = candidate;
    }
  }
  return best ? { player: best, distance: bestDistance } : null;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}
