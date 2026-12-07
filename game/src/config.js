// Sunset Derby — shared constants for the pitch, the teams and the physics.
// Every number the game uses lives here so the other modules stay readable.

export const CANVAS_WIDTH = 1280;
export const CANVAS_HEIGHT = 720;

// The pitch sits below the scoreboard strip and leaves a thin strip at the
// bottom for the controls hint.
export const PITCH = {
  x: 48,
  y: 96,
  width: 1184,
  height: 576,
};
export const PITCH_RIGHT = PITCH.x + PITCH.width;
export const PITCH_BOTTOM = PITCH.y + PITCH.height;
export const PITCH_CENTER_X = PITCH.x + PITCH.width / 2;
export const PITCH_CENTER_Y = PITCH.y + PITCH.height / 2;

// Goal mouth half-height and the depth of the drawn net box.
export const GOAL_HALF_HEIGHT = 70;
export const GOAL_DEPTH = 26;
// A shot only counts when the ball is below the crossbar as it crosses.
export const CROSSBAR_HEIGHT = 70;

// A full match lasts two minutes of playing time.
export const MATCH_SECONDS = 120;
// How long the goal celebration holds the game before the next kick-off.
export const GOAL_CELEBRATION_SECONDS = 3;

export const TEAM_EMBER = 'ember';
export const TEAM_TIDE = 'tide';

export const TEAMS = {
  [TEAM_EMBER]: {
    name: 'Ember FC',
    short: 'EMBER',
    color: '#e8442e',
    trim: '#ffd166',
    // Ember attacks the right-hand goal.
    attackDirection: 1,
  },
  [TEAM_TIDE]: {
    name: 'Tide FC',
    short: 'TIDE',
    color: '#2e7fe8',
    trim: '#aee2ff',
    // Tide attacks the left-hand goal.
    attackDirection: -1,
  },
};

// Formation spots as fractions of the pitch, measured from the team's own
// goal line (fx) and from the top touchline (fy). Five players a side:
// one keeper, two defenders, two forwards.
export const FORMATION = [
  { role: 'GK', number: 1, fx: 0.04, fy: 0.5 },
  { role: 'DF', number: 2, fx: 0.28, fy: 0.24 },
  { role: 'DF', number: 3, fx: 0.28, fy: 0.76 },
  { role: 'FW', number: 9, fx: 0.58, fy: 0.32 },
  { role: 'FW', number: 10, fx: 0.58, fy: 0.68 },
];

export const PHYSICS = {
  // Fixed simulation step, one sixtieth of a second.
  stepSeconds: 1 / 60,
  // Ground friction applied to the ball every step.
  ballFriction: 0.988,
  // Air drag on a lifted ball, per step.
  ballAirDrag: 0.996,
  // Gravity pulling a lifted ball back to the turf, px per second squared.
  ballGravity: 1500,
  // How much speed a bouncing ball keeps when it lands.
  ballBounceKeep: 0.45,
  // Top speed of a player at a walk, px per second.
  playerWalkSpeed: 210,
  // Top speed while sprinting, px per second.
  playerSprintSpeed: 320,
  // How fast a player accelerates toward the wanted velocity.
  playerAcceleration: 2400,
  // A dribbling player moves a little slower than a free runner.
  dribbleSpeedFactor: 0.82,
  // Radius of a player and of the ball on the pitch.
  playerRadius: 15,
  ballRadius: 9,
  // Distance at which a free ball can be trapped.
  trapRadius: 18,
  // Distance at which an opponent can poke the ball away.
  tackleRadius: 17,
};

export const SHOOTING = {
  // Seconds of holding the shoot key to reach full power.
  chargeSeconds: 0.9,
  // Weakest and strongest shot speeds, px per second.
  minPower: 420,
  maxPower: 980,
  // How high a full-power shot lifts off the turf.
  maxLift: 260,
  // How much sideways bend a shot gets from the shooter's sideways motion.
  curlFromSidestep: 260,
  // Curl fades over this many seconds of flight.
  curlDecaySeconds: 0.9,
};

export const PASSING = {
  minSpeed: 380,
  maxSpeed: 720,
  // A pass leads its receiver by this fraction of the receiver's velocity.
  leadSeconds: 0.25,
};

export const STAMINA = {
  max: 100,
  // Points drained per second of sprinting.
  sprintDrainPerSecond: 32,
  // Points recovered per second while not sprinting.
  regenPerSecond: 16,
  // Below this a player is too tired to sprint.
  sprintFloor: 12,
};

// Colours used by the renderer, kept here so the look stays consistent.
export const COLORS = {
  grassLight: '#3f9e4d',
  grassDark: '#378f45',
  line: 'rgba(255, 255, 255, 0.92)',
  stand: '#20242e',
  crowdDot: ['#ffd166', '#f4f1de', '#e07a5f', '#81b29a', '#f2cc8f', '#a8dadc'],
  ball: '#f8f9fa',
  ballShadow: 'rgba(0, 0, 0, 0.35)',
  scoreboard: 'rgba(16, 20, 28, 0.92)',
  banner: 'rgba(16, 20, 28, 0.88)',
};
