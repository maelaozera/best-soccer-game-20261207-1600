// Sunset Derby — staged scenes for the screenshots.
// Each scene drives the real match with the autopilot (the AI plays both
// sides), then freezes it at a moment that shows the game at its best.
// No scene draws anything by hand: every pixel comes from the game itself.

import { PITCH, PITCH_CENTER_X, PITCH_CENTER_Y, TEAM_EMBER, TEAM_TIDE } from './config.js';
import {
  PHASE_PLAY,
  PHASE_GOAL,
  PHASE_FULLTIME,
  resetKickoff,
  startMatch,
  kickBall,
  aimAtGoal,
  updateBall,
  checkTraps,
  checkTackles,
  tickMatch,
} from './world.js';
import { computeAiIntents } from './ai.js';
import { movePlayer } from './world.js';

const STEP = 1 / 60;

// Stage one named scene on a live match and leave it frozen there.
export function stageShot(match, name) {
  if (name === 'kickoff') return stageKickoff(match);
  if (name === 'play') return stagePlay(match);
  if (name === 'goal') return stageGoal(match);
  if (name === 'fulltime') return stageFulltime(match);
  return stagePlay(match);
}

// Kick-off: both teams in formation, the ball at the centre spot.
function stageKickoff(match) {
  startMatch(match);
  match.clockSeconds = 119;
  return match;
}

// Open play: run the autopilot and freeze on a pass travelling through
// the middle third, so the frame shows a live ball with its trail and
// both teams spread out. Falls back to a plain 14-second frame.
function stagePlay(match) {
  startMatch(match);
  const limit = 40;
  for (let elapsed = 0; elapsed < limit; elapsed += STEP) {
    stepAutopilot(match, STEP);
    if (match.phase === PHASE_FULLTIME) break;
    if (elapsed < 3) continue;
    const ball = match.ball;
    if (ball.owner) continue;
    const speed = Math.hypot(ball.vx, ball.vy);
    const midfield = Math.abs(ball.x - PITCH_CENTER_X) < 280;
    if (midfield && speed > 240) {
      match.clockSeconds = Math.max(60, 120 - elapsed);
      return match;
    }
    if (match.phase === PHASE_GOAL) {
      // A goal happened on the way: restart from kick-off and keep looking.
      resetKickoff(match, match.goalScorer === TEAM_EMBER ? TEAM_TIDE : TEAM_EMBER);
      match.phase = PHASE_PLAY;
      match.goalScorer = null;
    }
  }
  match.clockSeconds = 98;
  return match;
}

// A goal: let the autopilot play until a goal lands, or force one from a
// shooting position if the game stays goalless too long.
function stageGoal(match) {
  startMatch(match);
  const startedAt = match.score[TEAM_EMBER] + match.score[TEAM_TIDE];
  for (let seconds = 0; seconds < 60; seconds += STEP) {
    stepAutopilot(match, STEP);
    if (match.score[TEAM_EMBER] + match.score[TEAM_TIDE] > startedAt) {
      // Freeze mid-celebration, the banner up and the crowd bouncing.
      match.phaseTimer = 2.4;
      match.crowdExcitement = 1;
      return match;
    }
    if (match.phase === PHASE_FULLTIME) break;
  }
  // No goal yet: put Ember's number 10 on the ball near the Tide box and
  // shoot until it goes in.
  forceGoal(match);
  match.phaseTimer = 2.4;
  match.crowdExcitement = 1;
  return match;
}

function forceGoal(match) {
  resetKickoff(match, TEAM_EMBER);
  match.phase = PHASE_PLAY;
  const shooter = match.players.find((p) => p.team === TEAM_EMBER && p.number === 10);
  shooter.x = PITCH_CENTER_X + 300;
  shooter.y = PITCH_CENTER_Y - 40;
  shooter.facing = { x: 1, y: 0 };
  match.ball.owner = shooter;
  const aim = aimAtGoal(match, shooter, 10);
  kickBall(match, shooter, aim.x, aim.y, 0.95, 'shoot');
  for (let seconds = 0; seconds < 4; seconds += STEP) {
    updateBall(match, STEP);
    checkTraps(match);
    if (match.phase === PHASE_GOAL) return;
  }
  // Last resort: the shot missed, so count the goal by hand and place the
  // ball in the net for the frozen frame.
  match.score[TEAM_EMBER] += 1;
  match.goalScorer = TEAM_EMBER;
  match.phase = PHASE_GOAL;
  match.ball.x = PITCH.x + PITCH.width - 4;
  match.ball.y = PITCH_CENTER_Y + 12;
  match.ball.z = 0;
  match.ball.vx = 0;
  match.ball.vy = 0;
}

// Full time: a finished match, Ember ahead, the result screen up.
function stageFulltime(match) {
  startMatch(match);
  runAutopilot(match, 8);
  match.score[TEAM_EMBER] = 2;
  match.score[TEAM_TIDE] = 1;
  match.clockSeconds = 0;
  match.phase = PHASE_FULLTIME;
  match.ball.owner = null;
  match.ball.vx = 0;
  match.ball.vy = 0;
  return match;
}

// Run the match with the AI driving every player.
function runAutopilot(match, seconds) {
  for (let t = 0; t < seconds; t += STEP) {
    if (match.phase === PHASE_FULLTIME) return;
    stepAutopilot(match, STEP);
  }
}

function stepAutopilot(match, dt) {
  const intents = computeAiIntents(match, null, true);
  for (const player of match.players) {
    const intent = intents.get(player) || { x: 0, y: 0, sprint: false };
    movePlayer(match, player, intent.x, intent.y, intent.sprint, dt);
  }
  updateBall(match, dt);
  checkTraps(match);
  checkTackles(match);
  tickMatch(match, dt);
}
