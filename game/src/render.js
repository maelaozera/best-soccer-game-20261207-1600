// Sunset Derby — everything the eye sees, drawn on one canvas.
// The pitch, the stands and their crowd, the goals, the players in their
// kits, the ball with its trail, the scoreboard and every screen overlay.

import {
  CANVAS_WIDTH,
  CANVAS_HEIGHT,
  PITCH,
  PITCH_RIGHT,
  PITCH_BOTTOM,
  PITCH_CENTER_X,
  PITCH_CENTER_Y,
  GOAL_HALF_HEIGHT,
  GOAL_DEPTH,
  TEAM_EMBER,
  TEAM_TIDE,
  TEAMS,
  PHYSICS,
  COLORS,
} from './config.js';
import { createRng } from './random.js';
import {
  PHASE_TITLE,
  PHASE_GOAL,
  PHASE_FULLTIME,
  PHASE_PAUSED,
  clockText,
  leadingTeam,
} from './world.js';

// The crowd is one fixed set of dots, seeded once so every frame agrees.
let crowdDots = null;
function getCrowdDots() {
  if (crowdDots) return crowdDots;
  const rng = createRng(20261207);
  crowdDots = [];
  // Stands run along the top and the bottom of the pitch.
  for (const strip of [0, 1]) {
    for (let i = 0; i < 520; i += 1) {
      crowdDots.push({
        x: rng.range(PITCH.x - 8, PITCH_RIGHT + 8),
        y: strip === 0 ? rng.range(14, 82) : rng.range(PITCH_BOTTOM + 12, CANVAS_HEIGHT - 8),
        color: rng.pick(COLORS.crowdDot),
        size: rng.range(2.2, 4.2),
        // Each fan jumps on a slightly different beat.
        jumpPhase: rng.range(0, Math.PI * 2),
      });
    }
  }
  return crowdDots;
}

export function drawMatch(ctx, match, view) {
  ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  drawStands(ctx, match);
  drawPitch(ctx);
  drawGoals(ctx);
  drawBall(ctx, match);
  drawPlayers(ctx, match, view);
  drawScoreboard(ctx, match);
  drawHints(ctx, match, view);
  if (match.phase === PHASE_GOAL) drawGoalBanner(ctx, match);
  if (match.phase === PHASE_TITLE) drawTitleScreen(ctx, match);
  if (match.phase === PHASE_PAUSED) drawPauseScreen(ctx);
  if (match.phase === PHASE_FULLTIME) drawFulltimeScreen(ctx, match);
}

function drawStands(ctx, match) {
  ctx.fillStyle = COLORS.stand;
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  const excitement = match.crowdExcitement;
  const time = performance.now() / 1000;
  for (const dot of getCrowdDots()) {
    // The crowd bounces when a goal goes in, louder near the action.
    const jump = excitement > 0
      ? Math.abs(Math.sin(time * 9 + dot.jumpPhase)) * 9 * excitement
      : 0;
    ctx.fillStyle = dot.color;
    ctx.beginPath();
    ctx.arc(dot.x, dot.y - jump, dot.size, 0, Math.PI * 2);
    ctx.fill();
  }
  // Floodlight glow at the corners, a sunset touch for the derby.
  const glow = ctx.createRadialGradient(60, 30, 10, 60, 30, 260);
  glow.addColorStop(0, 'rgba(255, 190, 90, 0.20)');
  glow.addColorStop(1, 'rgba(255, 190, 90, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 320, 200);
  const glow2 = ctx.createRadialGradient(CANVAS_WIDTH - 60, 30, 10, CANVAS_WIDTH - 60, 30, 260);
  glow2.addColorStop(0, 'rgba(255, 190, 90, 0.20)');
  glow2.addColorStop(1, 'rgba(255, 190, 90, 0)');
  ctx.fillStyle = glow2;
  ctx.fillRect(CANVAS_WIDTH - 320, 0, 320, 200);
}

function drawPitch(ctx) {
  // Mown stripes across the grass.
  const stripes = 12;
  for (let i = 0; i < stripes; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? COLORS.grassLight : COLORS.grassDark;
    ctx.fillRect(
      PITCH.x + (i * PITCH.width) / stripes,
      PITCH.y,
      PITCH.width / stripes + 1,
      PITCH.height,
    );
  }
  ctx.strokeStyle = COLORS.line;
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(PITCH_CENTER_X, PITCH.y);
  ctx.lineTo(PITCH_CENTER_X, PITCH_BOTTOM);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH_CENTER_X, PITCH_CENTER_Y, 92, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = COLORS.line;
  ctx.beginPath();
  ctx.arc(PITCH_CENTER_X, PITCH_CENTER_Y, 5, 0, Math.PI * 2);
  ctx.fill();
  drawPenaltyArea(ctx, PITCH.x, 1);
  drawPenaltyArea(ctx, PITCH_RIGHT, -1);
  // Corner arcs.
  ctx.lineWidth = 3;
  for (const [cx, cy, start] of [
    [PITCH.x, PITCH.y, 0],
    [PITCH_RIGHT, PITCH.y, Math.PI / 2],
    [PITCH_RIGHT, PITCH_BOTTOM, Math.PI],
    [PITCH.x, PITCH_BOTTOM, Math.PI * 1.5],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 18, start, start + Math.PI / 2);
    ctx.stroke();
  }
}

function drawPenaltyArea(ctx, goalLineX, direction) {
  const boxDepth = 150;
  const boxHalf = 200;
  const sixDepth = 62;
  const sixHalf = 110;
  ctx.lineWidth = 3;
  ctx.strokeStyle = COLORS.line;
  ctx.strokeRect(
    direction === 1 ? goalLineX : goalLineX - boxDepth,
    PITCH_CENTER_Y - boxHalf,
    boxDepth,
    boxHalf * 2,
  );
  ctx.strokeRect(
    direction === 1 ? goalLineX : goalLineX - sixDepth,
    PITCH_CENTER_Y - sixHalf,
    sixDepth,
    sixHalf * 2,
  );
  // Penalty spot.
  ctx.fillStyle = COLORS.line;
  ctx.beginPath();
  ctx.arc(goalLineX + direction * 108, PITCH_CENTER_Y, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty arc outside the box. Angles sweep through the side away from
  // the goal: 0 degrees for the left goal, 180 for the right one.
  ctx.beginPath();
  const arcCenterX = goalLineX + direction * 108;
  const startAngle = direction === 1 ? -Math.PI / 3.2 : Math.PI - Math.PI / 3.2;
  const endAngle = direction === 1 ? Math.PI / 3.2 : Math.PI + Math.PI / 3.2;
  ctx.arc(arcCenterX, PITCH_CENTER_Y, 92, startAngle, endAngle, false);
  ctx.stroke();
}

function drawGoals(ctx) {
  for (const [goalLineX, direction] of [[PITCH.x, -1], [PITCH_RIGHT, 1]]) {
    const netX = goalLineX + direction * GOAL_DEPTH;
    // Net box behind the line.
    ctx.fillStyle = 'rgba(255, 255, 255, 0.10)';
    ctx.fillRect(
      direction === 1 ? goalLineX : netX,
      PITCH_CENTER_Y - GOAL_HALF_HEIGHT,
      GOAL_DEPTH,
      GOAL_HALF_HEIGHT * 2,
    );
    // Net mesh.
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i += 1) {
      const y = PITCH_CENTER_Y - GOAL_HALF_HEIGHT + (i * GOAL_HALF_HEIGHT * 2) / 4;
      ctx.beginPath();
      ctx.moveTo(goalLineX, y);
      ctx.lineTo(netX, y);
      ctx.stroke();
    }
    for (let i = 0; i <= 2; i += 1) {
      const x = goalLineX + (direction * GOAL_DEPTH * i) / 2;
      ctx.beginPath();
      ctx.moveTo(x, PITCH_CENTER_Y - GOAL_HALF_HEIGHT);
      ctx.lineTo(x, PITCH_CENTER_Y + GOAL_HALF_HEIGHT);
      ctx.stroke();
    }
    // Posts and crossbar.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(goalLineX, PITCH_CENTER_Y - GOAL_HALF_HEIGHT);
    ctx.lineTo(goalLineX, PITCH_CENTER_Y + GOAL_HALF_HEIGHT);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(goalLineX, PITCH_CENTER_Y - GOAL_HALF_HEIGHT, 5, 0, Math.PI * 2);
    ctx.arc(goalLineX, PITCH_CENTER_Y + GOAL_HALF_HEIGHT, 5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBall(ctx, match) {
  const ball = match.ball;
  // Motion trail: older ghosts fade out behind the ball.
  for (let i = 0; i < match.ballTrail.length; i += 1) {
    const point = match.ballTrail[i];
    const alpha = (i / match.ballTrail.length) * 0.28;
    ctx.fillStyle = `rgba(255, 255, 255, ${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(point.x, point.y - point.z * 0.55, PHYSICS.ballRadius * 0.7, 0, Math.PI * 2);
    ctx.fill();
  }
  // Shadow stays on the turf while the ball itself lifts.
  const lift = ball.z * 0.55;
  ctx.fillStyle = COLORS.ballShadow;
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 4, PHYSICS.ballRadius * 0.9, PHYSICS.ballRadius * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();
  const drawX = ball.x;
  const drawY = ball.y - lift;
  ctx.fillStyle = COLORS.ball;
  ctx.beginPath();
  ctx.arc(drawX, drawY, PHYSICS.ballRadius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1d3557';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Pentagon patch and seams, so the ball reads at speed.
  ctx.fillStyle = '#1d3557';
  ctx.beginPath();
  ctx.arc(drawX, drawY, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(drawX - 5, drawY - 4, 1.6, 0, Math.PI * 2);
  ctx.arc(drawX + 5, drawY - 3, 1.6, 0, Math.PI * 2);
  ctx.arc(drawX + 1, drawY + 6, 1.6, 0, Math.PI * 2);
  ctx.fill();
}

function drawPlayers(ctx, match, view) {
  for (const player of match.players) {
    drawPlayer(ctx, match, player, view);
  }
}

function drawPlayer(ctx, match, player, view) {
  const team = TEAMS[player.team];
  const isControlled = view.controlled === player;
  const radius = PHYSICS.playerRadius;
  // Ring under the controlled player so the eye finds them at once.
  if (isControlled) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(player.x, player.y, radius + 7, 0, Math.PI * 2);
    ctx.stroke();
    // Stamina bar under the controlled player.
    const barWidth = 44;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.fillRect(player.x - barWidth / 2, player.y + radius + 8, barWidth, 5);
    ctx.fillStyle = player.stamina > 30 ? '#7CFC98' : '#ffb703';
    ctx.fillRect(player.x - barWidth / 2, player.y + radius + 8, barWidth * (player.stamina / 100), 5);
  }
  // Shadow, body, trim ring and shirt number.
  ctx.fillStyle = COLORS.ballShadow;
  ctx.beginPath();
  ctx.ellipse(player.x, player.y + radius * 0.8, radius * 0.9, radius * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = team.color;
  ctx.beginPath();
  ctx.arc(player.x, player.y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  // Facing tick, so a dribble reads as a direction.
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(player.x, player.y);
  ctx.lineTo(player.x + player.facing.x * (radius + 5), player.y + player.facing.y * (radius + 5));
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(player.number), player.x, player.y + 0.5);
  // Keeper gloves: a white band on the keepers.
  if (player.role === 'GK') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(player.x - radius, player.y - radius - 5, radius * 2, 3);
  }
}

function drawScoreboard(ctx, match) {
  const width = 460;
  const height = 58;
  const x = (CANVAS_WIDTH - width) / 2;
  const y = 10;
  ctx.fillStyle = COLORS.scoreboard;
  roundRect(ctx, x, y, width, height, 10);
  ctx.fill();
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  // Score row: team names at the ends, the score in the middle.
  ctx.font = 'bold 24px Arial, sans-serif';
  ctx.fillStyle = TEAMS[TEAM_EMBER].color;
  ctx.fillText('EMBER', x + 82, y + 20);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${match.score[TEAM_EMBER]}  -  ${match.score[TEAM_TIDE]}`, x + width / 2, y + 20);
  ctx.fillStyle = TEAMS[TEAM_TIDE].color;
  ctx.fillText('TIDE', x + width - 82, y + 20);
  // Clock row, gold, under the score.
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 18px Arial, sans-serif';
  ctx.fillText(clockText(match), x + width / 2, y + 44);
}

function drawHints(ctx, match, view) {
  if (match.phase === PHASE_TITLE || match.phase === PHASE_FULLTIME) return;
  // Dark strip behind the hint so it reads over the crowd dots.
  ctx.fillStyle = 'rgba(10, 14, 22, 0.72)';
  ctx.fillRect(0, CANVAS_HEIGHT - 30, CANVAS_WIDTH, 30);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '13px Arial, sans-serif';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
  const hint = view.shotCharge > 0
    ? `SHOT POWER ${Math.round(view.shotCharge * 100)}% — release SPACE to shoot`
    : 'WASD / Arrows move · SPACE hold to shoot · X pass · SHIFT sprint · Click to pass / Right-click to shoot · P pause · M mute';
  ctx.fillText(hint, CANVAS_WIDTH / 2, CANVAS_HEIGHT - 15);
  // Shot power meter while charging.
  if (view.shotCharge > 0) {
    const barWidth = 220;
    const barX = (CANVAS_WIDTH - barWidth) / 2;
    const barY = CANVAS_HEIGHT - 44;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
    ctx.fillRect(barX, barY, barWidth, 10);
    const gradient = ctx.createLinearGradient(barX, 0, barX + barWidth, 0);
    gradient.addColorStop(0, '#7CFC98');
    gradient.addColorStop(0.6, '#ffd166');
    gradient.addColorStop(1, '#e8442e');
    ctx.fillStyle = gradient;
    ctx.fillRect(barX, barY, barWidth * view.shotCharge, 10);
  }
}

function drawGoalBanner(ctx, match) {
  const scorer = match.goalScorer;
  const team = scorer ? TEAMS[scorer] : null;
  ctx.fillStyle = COLORS.banner;
  roundRect(ctx, CANVAS_WIDTH / 2 - 260, PITCH_CENTER_Y - 150, 520, 110, 14);
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = team ? team.color : '#ffffff';
  ctx.font = 'bold 64px Arial, sans-serif';
  ctx.fillText('GOAL!', CANVAS_WIDTH / 2, PITCH_CENTER_Y - 118);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px Arial, sans-serif';
  ctx.fillText(
    team ? `${team.name} score — ${match.score[TEAM_EMBER]} : ${match.score[TEAM_TIDE]}` : '',
    CANVAS_WIDTH / 2,
    PITCH_CENTER_Y - 62,
  );
}

function drawTitleScreen(ctx, match) {
  dimScreen(ctx, 0.55);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 26px Arial, sans-serif';
  ctx.fillText('THE SUN SETS. THE DERBY BEGINS.', CANVAS_WIDTH / 2, 168);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 92px Arial, sans-serif';
  ctx.fillText('SUNSET DERBY', CANVAS_WIDTH / 2, 250);
  ctx.font = 'bold 30px Arial, sans-serif';
  ctx.fillStyle = TEAMS[TEAM_EMBER].color;
  ctx.fillText('EMBER FC', CANVAS_WIDTH / 2 - 170, 322);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('vs', CANVAS_WIDTH / 2, 322);
  ctx.fillStyle = TEAMS[TEAM_TIDE].color;
  ctx.fillText('TIDE FC', CANVAS_WIDTH / 2 + 170, 322);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.font = '19px Arial, sans-serif';
  ctx.fillText('A two-minute sunset derby. You play Ember FC — red shirts, white numbers.', CANVAS_WIDTH / 2, 386);
  ctx.fillText('Pass, sprint, bend your shots and beat the Tide keeper before the whistle.', CANVAS_WIDTH / 2, 414);
  ctx.font = 'bold 22px Arial, sans-serif';
  ctx.fillStyle = '#7CFC98';
  ctx.fillText('Press ENTER or click to kick off', CANVAS_WIDTH / 2, 486);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
  ctx.font = '16px Arial, sans-serif';
  ctx.fillText('WASD / Arrows — move    SPACE — hold and release to shoot    X — pass', CANVAS_WIDTH / 2, 536);
  ctx.fillText('SHIFT — sprint (drains stamina)    Mouse — aim, left-click pass, right-click shoot    P — pause', CANVAS_WIDTH / 2, 562);
}

function drawPauseScreen(ctx) {
  dimScreen(ctx, 0.55);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 64px Arial, sans-serif';
  ctx.fillText('PAUSED', CANVAS_WIDTH / 2, 300);
  ctx.font = '22px Arial, sans-serif';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.fillText('Press P or ESC to resume', CANVAS_WIDTH / 2, 372);
}

function drawFulltimeScreen(ctx, match) {
  dimScreen(ctx, 0.6);
  const winner = leadingTeam(match);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 26px Arial, sans-serif';
  ctx.fillText('FULL TIME', CANVAS_WIDTH / 2, 170);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 84px Arial, sans-serif';
  ctx.fillText(
    `${match.score[TEAM_EMBER]}  -  ${match.score[TEAM_TIDE]}`,
    CANVAS_WIDTH / 2,
    260,
  );
  ctx.font = 'bold 32px Arial, sans-serif';
  if (winner) {
    ctx.fillStyle = TEAMS[winner].color;
    ctx.fillText(`${TEAMS[winner].name} win the Sunset Derby!`, CANVAS_WIDTH / 2, 340);
  } else {
    ctx.fillStyle = '#ffffff';
    ctx.fillText('A draw under the sunset — honours even.', CANVAS_WIDTH / 2, 340);
  }
  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.font = '20px Arial, sans-serif';
  ctx.fillText(
    `Passes ${match.stats.passes} · Shots ${match.stats.shots} · Tackles ${match.stats.tackles}`,
    CANVAS_WIDTH / 2,
    404,
  );
  ctx.fillStyle = '#7CFC98';
  ctx.font = 'bold 24px Arial, sans-serif';
  ctx.fillText('Press R to play again', CANVAS_WIDTH / 2, 480);
}

function dimScreen(ctx, alpha) {
  ctx.fillStyle = `rgba(10, 14, 22, ${alpha})`;
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
}

function roundRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.arcTo(x, y, x + width, y, radius);
  ctx.closePath();
}
