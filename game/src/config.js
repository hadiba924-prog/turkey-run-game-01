// Gobble Dash — configuration: every tunable number of the game lives here.
// One clear job: constants only, no logic.
export const CONFIG = {
  // Canvas (logical pixels; the page scales it to fit the window).
  WIDTH: 1280,
  HEIGHT: 720,

  // The turkey runs on three lanes across the ground band.
  LANES_Y: [512, 592, 664],
  TURKEY_X: 250,
  GROUND_TOP: 470,

  // Run pacing.
  START_SPEED: 250,          // px/s of world scroll at the start
  MAX_SPEED: 560,            // px/s at full tilt
  SPEED_PER_METER: 0.32,     // px/s gained per metre travelled
  METERS_PER_PIXEL: 0.055,   // metres credited per pixel scrolled
  ESCAPE_DISTANCE: 1000,     // metres to the forest = escaped

  // The farmer who chases from the left.
  FARMER_GAP_START: 230,     // px behind the turkey at the start
  FARMER_GAP_MIN: 46,        // px: any closer and he grabs the turkey
  FARMER_CLOSE_PER_HIT: 74,  // px he gains when the turkey stumbles
  FARMER_RECOVER_PER_SEC: 7, // px the turkey pulls away each second
  FARMER_GAIN_PER_CORN: 3,   // px the turkey pulls away per corn eaten

  // Turkey.
  HEARTS_START: 3,
  JUMP_VELOCITY: -860,       // px/s up
  GRAVITY: 2500,             // px/s^2 down
  SLAM_VELOCITY: 1400,       // px/s down when slamming out of a jump

  // Spawning (seconds between obstacle waves; shrinks as stages rise).
  SPAWN_MIN: 0.62,
  SPAWN_MAX: 1.35,
  SPAWN_SHRINK_PER_STAGE: 0.12,

  // Scoring.
  CORN_POINTS: 10,
  DRUMSTICK_POINTS: 50,
  METER_POINTS: 1,           // points per metre

  // Stages: farmyard, barn yard, kitchen dash.
  STAGES: [
    {
      name: 'FARMYARD',
      from: 0,
      skyTop: '#f7b733',
      skyMid: '#fcdd8a',
      skyBot: '#e8956d',
      sun: '#fff3c4',
      ground: '#8a5a2b',
      grass: '#c98f3d',
      accent: '#7a3b12',
      speedBonus: 0,
      knifeChance: 0.10,
      ovenChance: 0.12,
    },
    {
      name: 'BARN YARD',
      from: 300,
      skyTop: '#e2703a',
      skyMid: '#f2a65a',
      skyBot: '#7a4a6e',
      sun: '#ffd9a0',
      ground: '#6e4520',
      grass: '#a8762e',
      accent: '#5d2f0e',
      speedBonus: 55,
      knifeChance: 0.20,
      ovenChance: 0.20,
    },
    {
      name: 'KITCHEN DASH',
      from: 650,
      skyTop: '#3a2b4f',
      skyMid: '#7a3b5e',
      skyBot: '#c96a3b',
      sun: '#ffe9b0',
      ground: '#54331a',
      grass: '#8a5f24',
      accent: '#3d1f0a',
      speedBonus: 110,
      knifeChance: 0.32,
      ovenChance: 0.30,
    },
  ],

  // Palette shared by every screen.
  COLORS: {
    cream: '#fff6e0',
    ink: '#3a2410',
    red: '#d9382b',
    gold: '#f5b301',
    green: '#4e7a2e',
  },
};
