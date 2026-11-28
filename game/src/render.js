// Gobble Dash — every pixel the player sees.
// One clear job: canvas drawing only. All art is original vector art drawn
// in code; no image files, no fonts from the network.
import { CONFIG } from './config.js';
import { OBSTACLE_KINDS } from './world.js';

const C = CONFIG;
const { WIDTH: W, HEIGHT: H } = C;

// --- small helpers ---------------------------------------------------------
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function ellipse(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function text(ctx, str, x, y, size, color, align = 'left', weight = 800) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px Trebuchet MS, Verdana, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(str, x, y);
}

function outlinedText(ctx, str, x, y, size, color, align = 'left', weight = 900) {
  ctx.font = `${weight} ${size}px Trebuchet MS, Verdana, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.lineWidth = Math.max(3, size / 9);
  ctx.strokeStyle = 'rgba(58,36,16,0.85)';
  ctx.lineJoin = 'round';
  ctx.strokeText(str, x, y);
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

// --- background ------------------------------------------------------------
// The sky gradient is cached per stage: rebuilding a full-screen gradient
// every frame is the slowest thing this game draws (software rendering).
const skyGradients = new Map();
function skyGradient(ctx, stage) {
  let g = skyGradients.get(stage.name);
  if (!g) {
    g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, stage.skyTop);
    g.addColorStop(0.55, stage.skyMid);
    g.addColorStop(1, stage.skyBot);
    skyGradients.set(stage.name, g);
  }
  return g;
}

function drawSky(ctx, stage, time) {
  ctx.fillStyle = skyGradient(ctx, stage);
  ctx.fillRect(0, 0, W, H);

  // Sun / moon.
  ctx.fillStyle = stage.sun;
  ctx.beginPath();
  ctx.arc(1080, 96, 46, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,243,196,0.35)';
  ctx.beginPath();
  ctx.arc(1080, 96, 62, 0, Math.PI * 2);
  ctx.fill();

  // Drifting clouds.
  ctx.fillStyle = 'rgba(255,246,224,0.85)';
  for (let i = 0; i < 4; i++) {
    const cx = ((i * 340 + time * 12) % (W + 260)) - 130;
    const cy = 70 + i * 42;
    ellipse(ctx, cx, cy, 62, 20);
    ellipse(ctx, cx + 44, cy + 6, 46, 16);
    ellipse(ctx, cx - 46, cy + 8, 40, 14);
  }

  // Distant hills + farmhouse silhouette.
  ctx.fillStyle = 'rgba(122,59,18,0.35)';
  ctx.beginPath();
  ctx.moveTo(0, 470);
  ctx.quadraticCurveTo(320, 380, 640, 460);
  ctx.quadraticCurveTo(960, 400, W, 470);
  ctx.lineTo(W, 470);
  ctx.lineTo(0, 470);
  ctx.fill();

  // Barn on the left, farmhouse on the right (stage 3 hides them in dusk).
  ctx.fillStyle = stage.accent;
  ctx.fillRect(60, 372, 150, 98); // barn body
  ctx.beginPath();
  ctx.moveTo(46, 374);
  ctx.lineTo(135, 318);
  ctx.lineTo(224, 374);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = C.COLORS.cream;
  ctx.fillRect(118, 412, 34, 58); // barn door
  ctx.fillStyle = stage.accent;
  ctx.fillRect(1060, 398, 130, 72); // farmhouse
  ctx.beginPath();
  ctx.moveTo(1050, 400);
  ctx.lineTo(1125, 352);
  ctx.lineTo(1200, 400);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffd94a';
  ctx.fillRect(1090, 418, 22, 22);
  ctx.fillRect(1138, 418, 22, 22);
}

function drawGround(ctx, stage, time, speed) {
  // Ground band with grass strip and dirt.
  ctx.fillStyle = stage.grass;
  ctx.fillRect(0, C.GROUND_TOP, W, 26);
  ctx.fillStyle = stage.ground;
  ctx.fillRect(0, C.GROUND_TOP + 26, W, H - C.GROUND_TOP - 26);

  // Lane guides (subtle dashes) + scrolling leaves.
  ctx.strokeStyle = 'rgba(255,246,224,0.28)';
  ctx.lineWidth = 3;
  ctx.setLineDash([14, 22]);
  for (const y of [552, 628]) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(245,179,1,0.75)';
  for (let i = 0; i < 14; i++) {
    const lx = ((i * 173 - time * speed * 0.9) % (W + 40) + W + 40) % (W + 40) - 20;
    const ly = C.GROUND_TOP + 40 + ((i * 67) % 210);
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate((i * 0.7 + time) % 3);
    ctx.fillRect(-6, -2, 12, 4);
    ctx.restore();
  }

  // Fence posts scrolling past.
  ctx.fillStyle = '#6e4520';
  for (let i = 0; i < 9; i++) {
    const fx = ((i * 160 - time * speed) % (W + 160) + W + 160) % (W + 160) - 80;
    ctx.fillRect(fx, C.GROUND_TOP - 34, 10, 34);
  }
  ctx.fillRect(0, C.GROUND_TOP - 30, W, 6);
  ctx.fillRect(0, C.GROUND_TOP - 14, W, 6);

  // Pumpkins near the ground line.
  for (let i = 0; i < 5; i++) {
    const px = ((i * 311 - time * speed * 0.55) % (W + 120) + W + 120) % (W + 120) - 60;
    drawPumpkin(ctx, px, C.GROUND_TOP + 8, 15 + (i % 2) * 4);
  }
}

function drawPumpkin(ctx, x, y, r) {
  ctx.fillStyle = '#e2701d';
  ellipse(ctx, x, y, r, r * 0.82);
  ctx.fillStyle = '#c85a10';
  ctx.beginPath();
  ctx.ellipse(x - r * 0.45, y, r * 0.32, r * 0.8, 0, 0, Math.PI * 2);
  ctx.ellipse(x + r * 0.45, y, r * 0.32, r * 0.8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#4e7a2e';
  ctx.fillRect(x - 2, y - r - 4, 5, 8);
}

// --- characters ------------------------------------------------------------
export function drawTurkey(ctx, x, y, runPhase, jumping, squash, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  if (squash > 0) ctx.scale(1 + squash, 1 - squash * 0.7);

  const legSwing = jumping ? 0.5 : Math.sin(runPhase) * 0.55;
  const bodyBob = jumping ? 0 : Math.abs(Math.sin(runPhase)) * 3;

  // Tail fan: five feathers.
  for (let i = -2; i <= 2; i++) {
    const ang = -Math.PI / 2 + i * 0.32;
    ctx.save();
    ctx.translate(-26, -18 - bodyBob);
    ctx.rotate(ang + Math.PI / 2);
    ctx.fillStyle = i % 2 === 0 ? '#8a4b1d' : '#a8642a';
    ctx.beginPath();
    ctx.ellipse(0, -26, 11, 30, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e8b25a';
    ctx.beginPath();
    ctx.ellipse(0, -40, 6, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Legs.
  ctx.strokeStyle = '#e8963c';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-6, 6);
  ctx.lineTo(-6 + Math.sin(legSwing) * 14, 26);
  ctx.moveTo(8, 6);
  ctx.lineTo(8 + Math.sin(legSwing + Math.PI) * 14, 26);
  ctx.stroke();

  // Body.
  ctx.fillStyle = '#7a4416';
  ellipse(ctx, 0, -14 - bodyBob, 34, 28);
  ctx.fillStyle = '#9c5a24';
  ellipse(ctx, 4, -10 - bodyBob, 26, 20);

  // Wing.
  ctx.fillStyle = '#5d3410';
  ctx.save();
  ctx.translate(-4, -16 - bodyBob);
  ctx.rotate(jumping ? -0.7 : Math.sin(runPhase) * 0.25 - 0.2);
  ctx.beginPath();
  ctx.ellipse(0, 0, 20, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Head + beak + wattle + eye.
  ctx.fillStyle = '#7a4416';
  ellipse(ctx, 26, -38 - bodyBob, 15, 14);
  ctx.fillStyle = '#f5b301';
  ctx.beginPath();
  ctx.moveTo(38, -42 - bodyBob);
  ctx.lineTo(52, -36 - bodyBob);
  ctx.lineTo(38, -32 - bodyBob);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#d9382b';
  ctx.beginPath();
  ctx.ellipse(33, -28 - bodyBob, 5, 8, 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(30, -43 - bodyBob, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1d1206';
  ctx.beginPath();
  ctx.arc(31.5, -43 - bodyBob, 2.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export function drawFarmer(ctx, x, y, phase) {
  ctx.save();
  ctx.translate(x, y);
  const swing = Math.sin(phase) * 0.5;

  // Legs (running).
  ctx.strokeStyle = '#3a4a6b';
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-4, -52);
  ctx.lineTo(-4 + Math.sin(swing) * 16, 0);
  ctx.moveTo(10, -52);
  ctx.lineTo(10 + Math.sin(swing + Math.PI) * 16, 0);
  ctx.stroke();

  // Overalls + shirt.
  ctx.fillStyle = '#33507e';
  rr(ctx, -18, -96, 40, 48, 8);
  ctx.fill();
  ctx.fillStyle = '#c94f43';
  ctx.fillRect(-18, -96, 40, 16);
  ctx.fillStyle = '#e8d8b0';
  ctx.fillRect(-14, -96, 6, 22);
  ctx.fillRect(10, -96, 6, 22);

  // Reaching arms.
  ctx.strokeStyle = '#c94f43';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(16, -88);
  ctx.lineTo(40 + Math.sin(phase * 1.3) * 6, -78);
  ctx.moveTo(14, -80);
  ctx.lineTo(38, -62);
  ctx.stroke();

  // Head + straw hat + moustache.
  ctx.fillStyle = '#f2c89b';
  ctx.beginPath();
  ctx.arc(2, -110, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8c96a';
  ctx.beginPath();
  ctx.ellipse(2, -120, 30, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(-12, -138, 28, 18);
  ctx.fillStyle = '#8a5a2b';
  ctx.beginPath();
  ctx.ellipse(4, -102, 8, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1d1206';
  ctx.beginPath();
  ctx.arc(8, -114, 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1d1206';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(10, -104);
  ctx.quadraticCurveTo(16, -100, 22, -104);
  ctx.stroke();

  ctx.restore();
}

// --- obstacles & pickups ----------------------------------------------------
function drawObstacle(ctx, o, time) {
  const def = OBSTACLE_KINDS[o.kind];
  const topY = o.drops && o.state !== 'stuck' ? (o.fallY ?? o.y - 260) : o.y;
  const wobble = o.drops && o.state === 'idle' ? Math.sin(time * 14 + o.x) * 4 : 0;
  ctx.save();
  ctx.translate(o.x + wobble, topY);

  if (o.kind === 'hay') {
    ctx.fillStyle = '#d9a441';
    ctx.beginPath();
    ctx.ellipse(0, -def.h / 2, def.w / 2, def.h / 2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#a8762e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, -def.h / 2, def.w / 2 - 10, def.h / 2 - 8, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-def.w / 2 + 8, -def.h / 2);
    ctx.lineTo(def.w / 2 - 8, -def.h / 2);
    ctx.moveTo(-def.w / 2 + 12, -def.h / 2 - 12);
    ctx.lineTo(def.w / 2 - 12, -def.h / 2 - 12);
    ctx.stroke();
  } else if (o.kind === 'fence') {
    ctx.fillStyle = '#8a5a2b';
    ctx.fillRect(-def.w / 2, -def.h, 8, def.h);
    ctx.fillRect(def.w / 2 - 8, -def.h, 8, def.h);
    ctx.fillRect(-def.w / 2 - 4, -def.h + 6, def.w + 8, 8);
    ctx.fillRect(-def.w / 2 - 4, -def.h + 30, def.w + 8, 8);
  } else if (o.kind === 'oven') {
    // A kitchen oven with a glowing door and a chimney.
    ctx.fillStyle = '#4a4a52';
    rr(ctx, -def.w / 2, -def.h, def.w, def.h, 8);
    ctx.fill();
    ctx.fillStyle = '#2e2e34';
    ctx.fillRect(-def.w / 2 + 10, -def.h - 22, 22, 24); // chimney
    ctx.fillStyle = '#ff7a2a';
    rr(ctx, -def.w / 2 + 12, -def.h + 34, def.w - 24, 46, 6);
    ctx.fill();
    ctx.fillStyle = '#ffd94a';
    ctx.beginPath();
    ctx.arc(0, -def.h + 57, 12 + Math.sin(time * 9) * 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#cfd4da';
    ctx.fillRect(-def.w / 2 + 12, -def.h + 10, def.w - 24, 8);
    ctx.fillStyle = '#d9382b';
    ctx.beginPath();
    ctx.arc(-def.w / 2 + 22, -def.h + 14, 3, 0, Math.PI * 2);
    ctx.arc(def.w / 2 - 22, -def.h + 14, 3, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, 'HOT!', 0, -def.h + 96, 13, '#fff', 'center');
  } else if (o.kind === 'knife') {
    // Telegraph shadow while it hangs, then the blade drops.
    if (o.state === 'idle') {
      ctx.fillStyle = 'rgba(58,36,16,0.35)';
      ctx.beginPath();
      ctx.ellipse(0, o.y - topY + 4, 30, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      text(ctx, '!', 0, -def.h - 26, 26, '#ff5a4a', 'center');
    }
    ctx.rotate(0.5);
    ctx.fillStyle = '#cfd4da';
    ctx.beginPath();
    ctx.moveTo(-8, 10);
    ctx.lineTo(14, -def.h + 6);
    ctx.lineTo(8, -def.h - 6);
    ctx.lineTo(-16, 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#5d3410';
    rr(ctx, -22, 2, 20, 12, 4);
    ctx.fill();
  }
  ctx.restore();
}

function drawPickup(ctx, p) {
  const bobY = Math.sin(p.bob) * 4;
  ctx.save();
  ctx.translate(p.x, p.y + bobY);
  if (p.kind === 'corn') {
    ctx.fillStyle = '#f5b301';
    ctx.beginPath();
    ctx.ellipse(0, 0, 13, 18, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe27a';
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.arc(i * 6, -6, 3, 0, Math.PI * 2);
      ctx.arc(i * 6, 2, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#4e7a2e';
    ctx.fillRect(-2, 14, 4, 10);
  } else if (p.kind === 'drumstick') {
    ctx.fillStyle = '#b06a2e';
    ctx.beginPath();
    ctx.ellipse(0, -4, 16, 13, -0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8a4b1d';
    ctx.beginPath();
    ctx.ellipse(2, -6, 10, 8, -0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fff6e0';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(14, 4);
    ctx.lineTo(24, 14);
    ctx.moveTo(12, 8);
    ctx.lineTo(20, 18);
    ctx.stroke();
  } else if (p.kind === 'pie') {
    ctx.fillStyle = '#e2701d';
    ctx.beginPath();
    ctx.moveTo(-16, 8);
    ctx.lineTo(16, 8);
    ctx.lineTo(8, -14);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f2c89b';
    ctx.fillRect(-16, 4, 32, 6);
    ctx.fillStyle = '#d9382b';
    ctx.beginPath();
    ctx.arc(0, -6, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// --- HUD --------------------------------------------------------------------
function drawHearts(ctx, hearts) {
  for (let i = 0; i < C.HEARTS_START; i++) {
    const x = 36 + i * 44;
    const y = 40;
    ctx.save();
    ctx.translate(x, y);
    if (i < hearts) {
      ctx.fillStyle = '#ff4d6d';
    } else {
      ctx.fillStyle = 'rgba(58,36,16,0.35)';
    }
    ctx.beginPath();
    ctx.moveTo(0, 10);
    ctx.bezierCurveTo(-16, -6, -8, -16, 0, -7);
    ctx.bezierCurveTo(8, -16, 16, -6, 0, 10);
    ctx.fill();
    ctx.restore();
  }
}

function drawHud(ctx, world, state) {
  // Top bar.
  ctx.fillStyle = 'rgba(58,36,16,0.55)';
  rr(ctx, 16, 14, 420, 64, 12);
  ctx.fill();
  drawHearts(ctx, world.hearts);
  text(ctx, `SCORE ${Math.floor(world.score)}`, 180, 46, 24, '#fff6e0');
  text(ctx, `CORN ${world.corn}`, 180, 68, 16, '#ffd94a');

  // Distance progress to the forest.
  const barX = 456;
  const barW = 420;
  ctx.fillStyle = 'rgba(58,36,16,0.55)';
  rr(ctx, barX, 14, barW, 64, 12);
  ctx.fill();
  text(ctx, 'TO THE FOREST', barX + 16, 38, 13, '#ffd94a');
  ctx.fillStyle = 'rgba(255,246,224,0.3)';
  rr(ctx, barX + 16, 46, barW - 32, 12, 6);
  ctx.fill();
  const prog = Math.min(1, world.distance / C.ESCAPE_DISTANCE);
  ctx.fillStyle = '#4e9a3a';
  rr(ctx, barX + 16, 46, (barW - 32) * prog, 12, 6);
  ctx.fill();
  text(ctx, `${Math.floor(world.distance)}m / ${C.ESCAPE_DISTANCE}m`, barX + 16, 74, 14, '#fff6e0');
  // Little turkey marker on the bar.
  drawTurkey(ctx, barX + 16 + (barW - 32) * prog, 40, 0, false, 0, 0.32);

  // Stage + speed, top right.
  ctx.fillStyle = 'rgba(58,36,16,0.55)';
  rr(ctx, W - 300, 14, 284, 64, 12);
  ctx.fill();
  text(ctx, world.stage.name, W - 286, 44, 20, '#fff6e0');
  text(ctx, `SPEED ${Math.round(world.speed)} px/s`, W - 286, 66, 14, '#ffd94a');

  // Farmer proximity meter (bottom left).
  const gapRatio = (world.farmerGap - C.FARMER_GAP_MIN) / (C.FARMER_GAP_START - C.FARMER_GAP_MIN);
  ctx.fillStyle = 'rgba(58,36,16,0.55)';
  rr(ctx, 16, H - 56, 300, 40, 10);
  ctx.fill();
  text(ctx, 'FARMER', 30, H - 30, 13, '#fff6e0');
  ctx.fillStyle = 'rgba(255,246,224,0.3)';
  rr(ctx, 104, H - 42, 180, 12, 6);
  ctx.fill();
  ctx.fillStyle = gapRatio < 0.25 ? '#ff5a4a' : '#f5b301';
  rr(ctx, 104, H - 42, 180 * gapRatio, 12, 6);
  ctx.fill();
  if (world.spotted) {
    outlinedText(ctx, 'SPOTTED!', 330, H - 28, 20, '#ff5a4a');
  }

  if (state === 'paused') {
    ctx.fillStyle = 'rgba(30,18,6,0.6)';
    ctx.fillRect(0, 0, W, H);
    outlinedText(ctx, 'PAUSED', W / 2, H / 2 - 10, 64, '#fff6e0', 'center');
    text(ctx, 'Press P to keep running', W / 2, H / 2 + 40, 20, '#ffd94a', 'center');
  }
}

// --- screens ----------------------------------------------------------------
function drawTitle(ctx, world, best, input, time) {
  drawSky(ctx, world.stage, time);
  drawGround(ctx, world.stage, time, 60);
  // Hero turkey + farmer peeking in.
  drawTurkey(ctx, 330, 560, time * 9, false, 0, 1.7);
  drawFarmer(ctx, 1050, 640, time * 8);

  outlinedText(ctx, 'GOBBLE DASH', W / 2, 150, 92, '#ffd94a', 'center');
  outlinedText(ctx, "A Turkey's Great Thanksgiving Escape", W / 2, 200, 30, '#fff6e0', 'center');
  text(ctx, 'Tilly the turkey is on the menu. Run 1000m to the forest —', W / 2, 258, 20, '#fff6e0', 'center');
  text(ctx, 'dodge ovens and carving knives, grab corn, and don’t let Farmer Bram catch you.', W / 2, 284, 20, '#fff6e0', 'center');

  // Controls card.
  ctx.fillStyle = 'rgba(58,36,16,0.62)';
  rr(ctx, W / 2 - 300, 316, 600, 118, 14);
  ctx.fill();
  text(ctx, '↑ / ↓  or  W / S — switch lane', W / 2, 350, 19, '#fff6e0', 'center');
  text(ctx, 'SPACE — jump    •    ↓ while jumping — slam down', W / 2, 380, 19, '#fff6e0', 'center');
  text(ctx, 'CLICK — jump too    •    P — pause    •    M — mute', W / 2, 410, 19, '#fff6e0', 'center');

  // Start button.
  const bw = 320;
  const bh = 64;
  const bx = W / 2 - bw / 2;
  const by = 462;
  ctx.fillStyle = '#d9382b';
  rr(ctx, bx, by, bw, bh, 14);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  rr(ctx, bx, by, bw, 10, 7);
  ctx.fill();
  outlinedText(ctx, '▶  START ESCAPE', W / 2, by + 43, 28, '#fff6e0', 'center');
  input.button('start', bx, by, bw, bh);

  if (best > 0) text(ctx, `Best score: ${best}`, W / 2, 566, 20, '#ffd94a', 'center');
  text(ctx, 'An original game — art, sounds and code made for this bounty.', W / 2, 692, 14, 'rgba(255,246,224,0.75)', 'center');
}

function drawEnd(ctx, world, won, best, isNewBest, input) {
  ctx.fillStyle = 'rgba(30,18,6,0.62)';
  ctx.fillRect(0, 0, W, H);
  if (won) {
    drawTurkey(ctx, 300, 480, 0.4, false, 0, 1.5);
    drawTurkey(ctx, 380, 520, 1.2, false, 0, 1.1);
    outlinedText(ctx, 'ESCAPED!', W / 2, 170, 84, '#7ddc5a', 'center');
    text(ctx, 'Tilly made it to the forest. Thanksgiving is cancelled — for her, anyway.', W / 2, 220, 22, '#fff6e0', 'center');
  } else {
    drawFarmer(ctx, 300, 560, 0.2);
    drawTurkey(ctx, 420, 560, 0.4, false, 0, 1.0);
    outlinedText(ctx, 'CAUGHT!', W / 2, 170, 84, '#ff5a4a', 'center');
    text(ctx, 'Farmer Bram got his turkey… this time. Gobble again?', W / 2, 220, 22, '#fff6e0', 'center');
  }

  // Stats card.
  ctx.fillStyle = 'rgba(58,36,16,0.72)';
  rr(ctx, W / 2 - 280, 260, 560, 190, 16);
  ctx.fill();
  text(ctx, `SCORE   ${Math.floor(world.score)}`, W / 2, 306, 26, '#fff6e0', 'center');
  text(ctx, `DISTANCE   ${Math.floor(world.distance)}m / ${C.ESCAPE_DISTANCE}m`, W / 2, 344, 22, '#ffd94a', 'center');
  text(ctx, `CORN   ${world.corn}      •      STAGE   ${world.stage.name}`, W / 2, 382, 20, '#fff6e0', 'center');
  text(ctx, `BEST   ${best}`, W / 2, 420, 20, '#ffd94a', 'center');
  if (isNewBest) outlinedText(ctx, '★ NEW BEST! ★', W / 2, 470, 26, '#ffd94a', 'center');

  const bw = 320;
  const bh = 64;
  const bx = W / 2 - bw / 2;
  const by = 500;
  ctx.fillStyle = '#4e9a3a';
  rr(ctx, bx, by, bw, bh, 14);
  ctx.fill();
  outlinedText(ctx, '↻  RUN AGAIN', W / 2, by + 43, 28, '#fff6e0', 'center');
  input.button('again', bx, by, bw, bh);
  text(ctx, 'or press R / Enter', W / 2, 606, 16, 'rgba(255,246,224,0.8)', 'center');
}

// --- top-level render -------------------------------------------------------
export function render(ctx, world, view, input, best) {
  const { state, time } = view;
  ctx.save();
  if (world.shake > 0) {
    const s = world.shake * 22;
    ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
  }

  if (state === 'title') {
    drawTitle(ctx, world, best, input, time);
  } else if (state === 'caught' || state === 'escaped') {
    // Keep the last frame of the run visible behind the panel.
    drawSky(ctx, world.stage, time);
    drawGround(ctx, world.stage, time, 0);
    for (const o of world.obstacles) drawObstacle(ctx, o, time);
    for (const p of world.pickups) drawPickup(ctx, p);
    drawTurkey(ctx, world.turkey.x, world.turkey.y, world.turkey.runPhase, world.turkey.jumping, world.turkey.squash);
    drawFarmer(ctx, world.turkey.x - world.farmerGap, world.turkey.y + 8, world.farmerPhase);
    drawHud(ctx, world, state);
    drawEnd(ctx, world, state === 'escaped', best, view.isNewBest, input);
  } else {
    drawSky(ctx, world.stage, time);
    drawGround(ctx, world.stage, time, world.speed);
    for (const o of world.obstacles) drawObstacle(ctx, o, time);
    for (const p of world.pickups) drawPickup(ctx, p);
    drawTurkey(ctx, world.turkey.x, world.turkey.y, world.turkey.runPhase, world.turkey.jumping, world.turkey.squash);
    drawFarmer(ctx, world.turkey.x - world.farmerGap, world.turkey.y + 8, world.farmerPhase);
    drawHud(ctx, world, state);

    // Floating score popups.
    for (const f of world.floaters) {
      ctx.globalAlpha = Math.max(0, f.life);
      outlinedText(ctx, f.text, f.x, f.y, 20, f.color, 'center');
    }
    ctx.globalAlpha = 1;

    // Stage banner.
    if (world.banner) {
      const a = Math.min(1, world.banner.life);
      ctx.globalAlpha = a;
      outlinedText(ctx, world.banner.text, W / 2, 190, 56, '#ffd94a', 'center');
      if (world.banner.sub) text(ctx, world.banner.sub, W / 2, 226, 20, '#fff6e0', 'center');
      ctx.globalAlpha = 1;
    }
  }

  // Red flash after a hit.
  if (world.flash > 0) {
    ctx.fillStyle = `rgba(217,56,43,${world.flash * 0.35})`;
    ctx.fillRect(0, 0, W, H);
  }

  // Mute hint.
  text(ctx, isMutedLabel(), W - 16, H - 14, 13, 'rgba(255,246,224,0.7)', 'right');
  ctx.restore();
}

let mutedLabel = 'M — mute';
export function setMutedLabel(label) {
  mutedLabel = label;
}
function isMutedLabel() {
  return mutedLabel;
}
