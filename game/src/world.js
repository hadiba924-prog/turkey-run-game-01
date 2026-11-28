// Gobble Dash — the world: entities, spawning, collisions, the farmer's
// chase, stages and scoring. One clear job: the rules of the run, no drawing.
import { CONFIG } from './config.js';
import { mulberry32, pickWeighted } from './random.js';

const C = CONFIG;

// Obstacle kinds. `tall` ones cannot be jumped; `low` ones can.
export const OBSTACLE_KINDS = {
  hay: { w: 74, h: 52, tall: false, label: 'Hay bale' },
  fence: { w: 66, h: 58, tall: false, label: 'Fence' },
  oven: { w: 96, h: 118, tall: true, label: 'Oven' },
  knife: { w: 46, h: 120, tall: true, label: 'Carving knife', drops: true },
};

export function stageFor(distance) {
  let stage = C.STAGES[0];
  for (const s of C.STAGES) if (distance >= s.from) stage = s;
  return stage;
}

export function stageIndexFor(distance) {
  let idx = 0;
  C.STAGES.forEach((s, i) => {
    if (distance >= s.from) idx = i;
  });
  return idx;
}

export class World {
  constructor(seed) {
    this.rng = mulberry32(seed >>> 0 || 1);
    this.reset();
  }

  reset() {
    this.time = 0;
    this.distance = 0;
    this.score = 0;
    this.corn = 0;
    this.hearts = C.HEARTS_START;
    this.speed = C.START_SPEED;
    this.spawnTimer = 0.9;
    this.obstacles = [];   // {kind, lane, x, y, state, dropT, hit}
    this.pickups = [];      // {kind: 'corn'|'drumstick'|'pie', lane, x, y, taken, bob}
    this.floaters = [];     // {x, y, text, color, life}
    this.turkey = {
      lane: 1,
      x: C.TURKEY_X,
      y: C.LANES_Y[1],
      vy: 0,
      jumping: false,
      runPhase: 0,
      squash: 0,
    };
    this.farmerGap = C.FARMER_GAP_START;
    this.farmerPhase = 0;
    this.shake = 0;
    this.flash = 0;         // red vignette timer after a hit
    this.banner = null;     // {text, sub, life}
    this.stageIdx = 0;
    this.spotted = false;   // farmer dangerously close
    this.events = [];       // sound/event names consumed by main.js
  }

  get stage() {
    return C.STAGES[this.stageIdx];
  }

  get escaped() {
    return this.distance >= C.ESCAPE_DISTANCE;
  }

  get caught() {
    return this.hearts <= 0 || this.farmerGap <= C.FARMER_GAP_MIN;
  }

  addFloater(x, y, text, color) {
    this.floaters.push({ x, y, text, color, life: 1 });
  }

  showBanner(text, sub) {
    this.banner = { text, sub, life: 2.4 };
  }

  // --- input actions -------------------------------------------------------
  laneUp() {
    if (this.turkey.lane > 0 && !this.turkey.jumping) {
      this.turkey.lane -= 1;
      this.events.push('swish');
    }
  }

  laneDown() {
    if (this.turkey.lane < 2 && !this.turkey.jumping) {
      this.turkey.lane += 1;
      this.events.push('swish');
    }
  }

  jump() {
    const t = this.turkey;
    if (!t.jumping) {
      t.jumping = true;
      t.vy = C.JUMP_VELOCITY;
      this.events.push('jump');
    }
  }

  slam() {
    const t = this.turkey;
    if (t.jumping && t.vy < 0) {
      t.vy = C.SLAM_VELOCITY;
      this.events.push('slam');
    }
  }

  // --- spawning ------------------------------------------------------------
  spawnWave() {
    const rng = this.rng;
    const stage = this.stage;
    const lanes = [0, 1, 2].sort(() => rng() - 0.5);
    const roll = rng();

    if (roll < 0.30) {
      // A corn trail, sometimes arched over a low obstacle.
      const lane = lanes[0];
      const arc = rng() < 0.45;
      for (let i = 0; i < 5; i++) {
        this.pickups.push({
          kind: 'corn',
          lane,
          x: C.WIDTH + 60 + i * 46,
          y: C.LANES_Y[lane] - (arc ? Math.sin((i / 4) * Math.PI) * 90 : 0),
          taken: false,
          bob: rng() * 6.28,
        });
      }
      if (arc) this.spawnObstacle('hay', lane, C.WIDTH + 60 + 2 * 46);
      return;
    }

    if (roll < 0.38) {
      // Rare treats: a golden drumstick or a pie slice that heals.
      const kind = rng() < 0.6 ? 'drumstick' : 'pie';
      this.pickups.push({
        kind,
        lane: lanes[0],
        x: C.WIDTH + 60,
        y: C.LANES_Y[lanes[0]] - 40,
        taken: false,
        bob: 0,
      });
      return;
    }

    // An obstacle wave: one lane always stays open.
    const blocked = lanes.slice(0, rng() < 0.45 && this.stageIdx > 0 ? 2 : 1);
    for (const lane of blocked) {
      const kind = pickWeighted(rng, [
        [0.34, 'hay'],
        [0.22, 'fence'],
        [stage.ovenChance, 'oven'],
        [stage.knifeChance, 'knife'],
      ]);
      this.spawnObstacle(kind, lane, C.WIDTH + 60 + rng() * 90);
    }
  }

  spawnObstacle(kind, lane, x) {
    const def = OBSTACLE_KINDS[kind];
    this.obstacles.push({
      kind,
      lane,
      x,
      y: C.LANES_Y[lane],
      w: def.w,
      h: def.h,
      tall: def.tall,
      drops: !!def.drops,
      state: 'idle', // knife: idle -> falling -> stuck
      dropT: 0,
      fallY: null,
      hit: false,
    });
  }

  // --- per-frame update ----------------------------------------------------
  update(dt) {
    this.time += dt;
    const stageIdx = stageIndexFor(this.distance);
    if (stageIdx !== this.stageIdx) {
      this.stageIdx = stageIdx;
      this.showBanner(this.stage.name, this.stageIdx === 2 ? 'The kitchen! Run, Tilly, run!' : 'It gets harder from here…');
      this.events.push('stage');
    }

    // Speed and distance.
    const targetSpeed = Math.min(
      C.MAX_SPEED,
      C.START_SPEED + this.distance * C.SPEED_PER_METER + this.stage.speedBonus,
    );
    this.speed = targetSpeed;
    const scroll = this.speed * dt;
    this.distance += scroll * C.METERS_PER_PIXEL;
    this.score += scroll * C.METERS_PER_PIXEL * C.METER_POINTS;

    // The farmer slowly closes in; corn and clean running push him back.
    this.farmerGap = Math.min(C.FARMER_GAP_START, this.farmerGap + C.FARMER_RECOVER_PER_SEC * dt);
    this.farmerPhase += dt * (6 + this.speed / 90);
    const wasSpotted = this.spotted;
    this.spotted = this.farmerGap < 110;
    if (this.spotted && !wasSpotted) this.events.push('spotted');

    // Turkey vertical physics + lane glide.
    const t = this.turkey;
    const laneY = C.LANES_Y[t.lane];
    if (t.jumping) {
      t.vy += C.GRAVITY * dt;
      t.y += t.vy * dt;
      if (t.y >= laneY) {
        t.y = laneY;
        t.jumping = false;
        t.vy = 0;
        t.squash = 0.16;
        this.events.push('land');
      }
    } else {
      t.y += (laneY - t.y) * Math.min(1, dt * 14);
    }
    t.runPhase += dt * (7 + this.speed / 55);
    if (t.squash > 0) t.squash -= dt;

    // Spawn waves.
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnWave();
      const shrink = this.stageIdx * C.SPAWN_SHRINK_PER_STAGE;
      this.spawnTimer = C.SPAWN_MIN + this.rng() * (C.SPAWN_MAX - C.SPAWN_MIN) - shrink;
      if (this.spawnTimer < 0.45) this.spawnTimer = 0.45;
    }

    // Move obstacles, drop knives, cull the past.
    for (const o of this.obstacles) {
      o.x -= scroll;
      if (o.drops && o.state === 'idle') {
        // Telegraph: the knife wobbles above its lane, then drops.
        o.dropT += dt;
        if (o.x < C.WIDTH * 0.72 && o.dropT > 0.55) {
          o.state = 'falling';
          o.fallY = o.y - 260;
        }
      } else if (o.drops && o.state === 'falling') {
        o.fallY = Math.min(o.y, o.fallY + 1500 * dt);
        if (o.fallY >= o.y) {
          o.state = 'stuck';
          this.events.push('thud');
        }
      }
    }
    this.obstacles = this.obstacles.filter((o) => o.x > -160 && !o.hit);

    // Move pickups.
    for (const p of this.pickups) {
      p.x -= scroll;
      p.bob += dt * 4;
    }
    this.pickups = this.pickups.filter((p) => p.x > -60 && !p.taken);

    // Floaters drift up and fade.
    for (const f of this.floaters) {
      f.y -= 42 * dt;
      f.life -= dt * 0.9;
    }
    this.floaters = this.floaters.filter((f) => f.life > 0);

    if (this.shake > 0) this.shake -= dt;
    if (this.flash > 0) this.flash -= dt;
    if (this.banner) {
      this.banner.life -= dt;
      if (this.banner.life <= 0) this.banner = null;
    }

    this.checkCollisions();
  }

  checkCollisions() {
    const t = this.turkey;
    const tTop = t.y - 46 - (t.jumping ? (C.LANES_Y[t.lane] - t.y) * 0.55 : 0);
    const tBottom = t.y + 8;
    const tLeft = t.x - 30;
    const tRight = t.x + 34;

    for (const o of this.obstacles) {
      if (o.hit) continue;
      const oTop = o.drops && o.state !== 'stuck' ? (o.fallY ?? o.y - 260) - o.h : o.y - o.h;
      const oBottom = o.y + 6;
      const oLeft = o.x - o.w / 2;
      const oRight = o.x + o.w / 2;
      const sameLane = o.lane === t.lane;
      const overlapX = tRight > oLeft + 8 && tLeft < oRight - 8;
      const overlapY = tBottom > oTop + 6 && tTop < oBottom;
      if (!sameLane || !overlapX || !overlapY) continue;
      // A low obstacle is cleared by jumping high enough over it.
      if (!o.tall && t.jumping && t.y < C.LANES_Y[t.lane] - o.h - 6) continue;
      o.hit = true;
      this.registerHit(o);
    }

    for (const p of this.pickups) {
      if (p.taken) continue;
      const dx = p.x - t.x;
      const dy = p.y - t.y;
      if (Math.abs(dx) < 46 && Math.abs(dy) < 56) {
        p.taken = true;
        if (p.kind === 'corn') {
          this.corn += 1;
          this.score += C.CORN_POINTS;
          this.farmerGap = Math.min(C.FARMER_GAP_START, this.farmerGap + C.FARMER_GAIN_PER_CORN);
          this.addFloater(p.x, p.y - 30, `+${C.CORN_POINTS}`, '#f5b301');
          this.events.push('pickup');
        } else if (p.kind === 'drumstick') {
          this.score += C.DRUMSTICK_POINTS;
          this.addFloater(p.x, p.y - 30, `+${C.DRUMSTICK_POINTS} DRUMSTICK!`, '#ffd94a');
          this.events.push('drumstick');
        } else if (p.kind === 'pie') {
          this.hearts = Math.min(C.HEARTS_START, this.hearts + 1);
          this.addFloater(p.x, p.y - 30, '+1 HEART', '#ff7d9c');
          this.events.push('heart');
        }
      }
    }
  }

  registerHit(obstacle) {
    this.hearts -= 1;
    this.farmerGap = Math.max(C.FARMER_GAP_MIN - 4, this.farmerGap - C.FARMER_CLOSE_PER_HIT);
    this.shake = 0.35;
    this.flash = 0.5;
    this.events.push('hit');
    this.addFloater(this.turkey.x, this.turkey.y - 90, 'OUCH!', '#ff5a4a');
  }

  // --- autopilot: plays the game well enough for screenshot / demo mode ---
  autopilot() {
    const t = this.turkey;
    const ahead = this.obstacles
      .filter((o) => !o.hit && o.x > t.x && o.x - t.x < 300)
      .sort((a, b) => a.x - b.x)[0];
    if (!ahead) return;
    if (ahead.lane !== t.lane) return;
    const dist = ahead.x - t.x;
    if (ahead.tall) {
      // Switch to a lane with no tall obstacle near the same x.
      const free = [0, 1, 2].find((lane) => {
        if (lane === t.lane) return false;
        return !this.obstacles.some(
          (o) => !o.hit && o.lane === lane && Math.abs(o.x - ahead.x) < 170,
        );
      });
      if (free !== undefined && dist < 240) {
        if (free < t.lane) this.laneUp();
        else this.laneDown();
      }
    } else if (dist < 190 && !t.jumping) {
      this.jump();
    }
  }
}
