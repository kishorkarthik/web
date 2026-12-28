import { ArcadeAudio } from './audio';
import { SECTOR_LORE } from './lore';
import {
  drawBackdrop,
  drawBoss,
  drawEnemy,
  drawEnemyBullet,
  drawPickup,
  drawPlayerBullet,
  drawPlayerShip,
} from './sprites';
import { loadSavedData, persistSavedData, recordRun } from './storage';
import {
  Afterimage,
  BIOMES,
  Boss,
  BossKind,
  BossTurret,
  Bullet,
  DIFFICULTY_CONFIGS,
  DifficultyId,
  Enemy,
  EnemyBullet,
  EnemyKind,
  Explosion,
  FloatingText,
  GamePhase,
  GameSnapshot,
  Gem,
  Particle,
  Pickup,
  PickupKind,
  SHIP_SPECS,
  SavedData,
  ShipId,
  Shockwave,
  SidePanel,
  Star,
  WreckProp,
} from './types';

export interface InputState {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  fire: boolean;
}

const LOGICAL_W = 288;
const MAX_BOMBS = 3;

export class ShipGameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private onSnapshot: (snap: GameSnapshot) => void;
  private audio = new ArcadeAudio();
  private saved: SavedData;

  private rafId: number | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private lastTime = 0;
  private snapshotTimer = 0;
  private w = LOGICAL_W;
  private h = 384;

  // Input state
  private keys: InputState = { up: false, down: false, left: false, right: false, fire: false };
  private pointerDragging = false;
  private pointerTargetX = 0;
  private pointerTargetY = 0;

  // Core game state
  private phase: GamePhase = 'start';
  private shipId: ShipId;
  private difficulty: DifficultyId;
  private score = 0;
  private isNewBest = false;
  private sector = 1;
  private sectorFlash = 0;
  private runTime = 0;
  private gameTime = 0;
  private hitstop = 0;
  private screenFlash = 0;
  private screenFlashColor = '#ffffff';
  private cameraShake = 0;
  private nextEnemyId = 1;

  // Player state
  private player = {
    x: LOGICAL_W / 2,
    y: 318,
    w: 22,
    h: 18,
    bank: 0,
    hull: 4,
    maxHull: 4,
    shield: true,
    weaponLevel: 1,
    drones: 0,
    missiles: false,
    missileTimer: 0,
    fireCooldown: 0,
    muzzleFlash: 0,
    hitCooldown: 0,
    regenTimer: 0,
    dashCooldown: 0,
    dashActive: 0,
    dashVx: 0,
    dashVy: 0,
    bombs: 2,
    empCharge: 0,
  };

  // Scoring & arcade loop
  private kills = 0;
  private grazes = 0;
  private combo = 0;
  private maxCombo = 0;
  private comboTimer = 0;
  private overdriveTimer = 0;
  private bossesDefeated = 0;
  private nextBossScore = 2200;
  private bossWarning = 0;
  private pendingBossKind: BossKind = 'ironmaw';
  private boss: Boss | null = null;
  private spawnTimer = 0.5;
  private waveCounter = 0;
  private vaultCooldown = 26;

  // Entities
  private bullets: Bullet[] = [];
  private enemyBullets: EnemyBullet[] = [];
  private enemies: Enemy[] = [];
  private pickups: Pickup[] = [];
  private gems: Gem[] = [];
  private particles: Particle[] = [];
  private shockwaves: Shockwave[] = [];
  private floatingTexts: FloatingText[] = [];
  private afterimages: Afterimage[] = [];
  private explosions: Explosion[] = [];

  // Backdrop
  private stars: Star[] = [];
  private panels: SidePanel[] = [];
  private wrecks: WreckProp[] = [];

  constructor(canvas: HTMLCanvasElement, onSnapshot: (snap: GameSnapshot) => void) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Could not initialize 2D canvas context');
    }
    this.ctx = context;
    this.ctx.imageSmoothingEnabled = false;
    this.onSnapshot = onSnapshot;
    this.saved = loadSavedData();
    this.shipId = this.saved.selectedShip;
    this.difficulty = this.saved.difficulty;
    this.audio.setPrefs(this.saved.soundOn, this.saved.musicOn);

    this.populateBackdrop();
    this.handleResize();

    if (typeof ResizeObserver !== 'undefined' && this.canvas.parentElement) {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(this.canvas.parentElement);
    }

    this.lastTime = performance.now();
    this.emitSnapshot();
    this.loop(this.lastTime);
  }

  public dispose(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }
    this.audio.dispose();
  }

  private handleResize(): void {
    const parent = this.canvas.parentElement;
    if (!parent) return;
    const rect = parent.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nextH = Math.max(300, Math.min(480, Math.round(LOGICAL_W * (rect.height / rect.width))));
    if (nextH === this.h && this.canvas.width === LOGICAL_W && this.canvas.height === nextH) return;
    const oldH = this.h;
    this.h = nextH;
    this.w = LOGICAL_W;
    this.canvas.width = this.w;
    this.canvas.height = this.h;
    this.ctx.imageSmoothingEnabled = false;
    this.player.y = Math.max(36, Math.min(this.h - 24, this.player.y + (this.h - oldH)));
    this.populateBackdrop();
  }

  private populateBackdrop(): void {
    this.panels = [];
    for (let y = -32, i = 0; y < this.h + 32; y += 36, i++) {
      this.panels.push({ y, side: i % 2 ? 'right' : 'left', variant: i });
    }
    const starCount = Math.max(60, Math.round(this.h * 0.2));
    this.stars = Array.from({ length: starCount }, (_, i) => {
      const layer = i % 3;
      return {
        x: 16 + ((i * 83 + 29) % (this.w - 32)),
        y: (i * 59 + 17) % this.h,
        speed: 14 + layer * 16 + (i % 4) * 5,
        size: layer === 2 && i % 5 === 0 ? 2 : 1,
        shade: i % 4,
        layer,
      };
    });
    this.wrecks = Array.from({ length: 5 }, (_, i) => ({
      x: 34 + ((i * 61 + 23) % (this.w - 68)),
      y: (i * 92 + 30) % this.h,
      w: i % 2 === 0 ? 20 : 14,
      h: i % 3 === 0 ? 14 : 10,
      speed: 8 + (i % 3) * 4,
      kind: i % 3 === 0 ? 'solar' : i % 2 === 0 ? 'asteroid' : 'truss',
      shade: 0.38 + (i % 2) * 0.14,
    }));
  }

  public setKey(action: keyof InputState, pressed: boolean): void {
    this.keys[action] = pressed;
  }

  public releaseAllKeys(): void {
    this.keys = { up: false, down: false, left: false, right: false, fire: false };
    this.pointerDragging = false;
  }

  public handlePointerDown(clientX: number, clientY: number): void {
    this.audio.unlock();
    if (this.phase === 'start' || this.phase === 'over') {
      this.startGame();
      return;
    }
    if (this.phase === 'playing') {
      this.pointerDragging = true;
      this.updatePointerTarget(clientX, clientY);
    }
  }

  public handlePointerMove(clientX: number, clientY: number): void {
    if (!this.pointerDragging || this.phase !== 'playing') return;
    this.updatePointerTarget(clientX, clientY);
  }

  public handlePointerUp(): void {
    this.pointerDragging = false;
  }

  private updatePointerTarget(clientX: number, clientY: number): void {
    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const x = ((clientX - rect.left) / rect.width) * this.w;
    const y = ((clientY - rect.top) / rect.height) * this.h - 24;
    this.pointerTargetX = Math.max(22, Math.min(this.w - 22, x));
    this.pointerTargetY = Math.max(40, Math.min(this.h - 20, y));
  }

  public selectShip(ship: ShipId): void {
    this.shipId = ship;
    this.saved = { ...this.saved, selectedShip: ship };
    persistSavedData(this.saved);
    this.emitSnapshot();
  }

  public setDifficulty(diff: DifficultyId): void {
    this.difficulty = diff;
    this.saved = { ...this.saved, difficulty: diff };
    persistSavedData(this.saved);
    this.emitSnapshot();
  }

  public toggleSound(): void {
    this.audio.unlock();
    const soundOn = !this.saved.soundOn;
    this.saved = { ...this.saved, soundOn };
    this.audio.setPrefs(soundOn, this.saved.musicOn);
    persistSavedData(this.saved);
    this.emitSnapshot();
  }

  public toggleMusic(): void {
    this.audio.unlock();
    const musicOn = !this.saved.musicOn;
    this.saved = { ...this.saved, musicOn };
    this.audio.setPrefs(this.saved.soundOn, musicOn);
    persistSavedData(this.saved);
    this.emitSnapshot();
  }

  public toggleScanlines(): void {
    const scanlines = !this.saved.scanlines;
    this.saved = { ...this.saved, scanlines };
    persistSavedData(this.saved);
    this.emitSnapshot();
  }

  public toggleAutoFire(): void {
    const autoFire = !this.saved.autoFire;
    this.saved = { ...this.saved, autoFire };
    persistSavedData(this.saved);
    this.emitSnapshot();
  }

  public returnToTitle(): void {
    this.phase = 'start';
    this.boss = null;
    this.bossWarning = 0;
    this.audio.setContextState(false, false, false);
    this.emitSnapshot();
  }

  public startGame(): void {
    this.audio.unlock();
    const spec = SHIP_SPECS[this.shipId];
    this.bullets = [];
    this.enemyBullets = [];
    this.enemies = [];
    this.pickups = [];
    this.gems = [];
    this.particles = [];
    this.shockwaves = [];
    this.floatingTexts = [];
    this.afterimages = [];
    this.explosions = [];

    this.score = 0;
    this.isNewBest = false;
    this.sector = 1;
    this.sectorFlash = 2.0;
    this.runTime = 0;
    this.hitstop = 0;
    this.screenFlash = 0;
    this.cameraShake = 0;

    this.kills = 0;
    this.grazes = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.comboTimer = 0;
    this.overdriveTimer = 0;
    this.bossesDefeated = 0;
    this.nextBossScore = 2400;
    this.bossWarning = 0;
    this.pendingBossKind = 'ironmaw';
    this.boss = null;
    this.spawnTimer = 0.45;
    this.waveCounter = 0;
    this.vaultCooldown = 22;

    this.player = {
      x: this.w / 2,
      y: this.h - 48,
      w: this.shipId === 'ironclad' ? 24 : 20,
      h: 16,
      bank: 0,
      hull: spec.maxHull,
      maxHull: spec.maxHull,
      shield: true,
      weaponLevel: 1,
      drones: 0,
      missiles: this.shipId === 'ironclad',
      missileTimer: 0.6,
      fireCooldown: 0,
      muzzleFlash: 0,
      hitCooldown: 1.0,
      regenTimer: 0,
      dashCooldown: 0,
      dashActive: 0,
      dashVx: 0,
      dashVy: 0,
      bombs: 2,
      empCharge: 0,
    };

    this.phase = 'playing';
    this.audio.setContextState(true, false, false);
    this.addFloatingText(this.w / 2, this.h * 0.36, 'SECTOR 01 · IRON CORRIDOR', '#ffe4a3', true);
    this.addFloatingText(this.w / 2, this.h * 0.43, SECTOR_LORE[0].tagline, '#8ef5ea', false);
    this.emitSnapshot();
  }

  public togglePause(): void {
    if (this.phase === 'start' || this.phase === 'over') return;
    this.phase = this.phase === 'paused' ? 'playing' : 'paused';
    this.audio.setContextState(this.phase === 'playing', !!this.boss, this.overdriveTimer > 0);
    this.emitSnapshot();
  }

  public handleConfirmKey(): void {
    if (this.phase === 'start' || this.phase === 'over') {
      this.startGame();
    } else if (this.phase === 'paused') {
      this.togglePause();
    }
  }

  public triggerDash(): void {
    if (this.phase !== 'playing') return;
    if (this.player.dashCooldown > 0 || this.player.dashActive > 0) return;

    this.audio.unlock();
    const spec = SHIP_SPECS[this.shipId];
    let dx = (this.keys.right ? 1 : 0) - (this.keys.left ? 1 : 0);
    let dy = (this.keys.down ? 1 : 0) - (this.keys.up ? 1 : 0);
    if (dx === 0 && dy === 0) {
      dy = -1; // Default forward snap-dash
    } else {
      const len = Math.hypot(dx, dy);
      dx /= len;
      dy /= len;
    }

    const dashSpeed = 460;
    this.player.dashVx = dx * dashSpeed;
    this.player.dashVy = dy * dashSpeed;
    this.player.dashActive = 0.14;
    this.player.dashCooldown = spec.dashCooldown;
    this.player.hitCooldown = Math.max(this.player.hitCooldown, 0.28);
    this.shockwaves.push({
      x: this.player.x,
      y: this.player.y,
      radius: 4,
      maxRadius: 24,
      age: 0,
      life: 0.22,
      color: spec.accent,
      lineWidth: 2,
    });
    this.audio.playDash();
  }

  public triggerEmp(): void {
    if (this.phase !== 'playing') return;
    if (this.player.bombs <= 0) return;

    this.audio.unlock();
    this.player.bombs -= 1;
    this.player.hitCooldown = Math.max(this.player.hitCooldown, 1.4);
    this.hitstop = 0.055;
    this.cameraShake = 11;
    this.screenFlash = 0.28;
    this.screenFlashColor = '#b8fff5';

    this.shockwaves.push({
      x: this.player.x,
      y: this.player.y,
      radius: 8,
      maxRadius: Math.max(this.w, this.h) * 1.15,
      age: 0,
      life: 0.52,
      color: '#7ef2e2',
      lineWidth: 5,
    });
    this.shockwaves.push({
      x: this.player.x,
      y: this.player.y,
      radius: 2,
      maxRadius: Math.max(this.w, this.h) * 0.85,
      age: 0,
      life: 0.36,
      color: '#fff6d6',
      lineWidth: 2,
    });

    // Vaporize all enemy bullets into glowing score gems!
    for (const eb of this.enemyBullets) {
      this.spawnGem(eb.x, eb.y, 40, true);
    }
    this.enemyBullets = [];

    // Heavy EMP AoE damage to enemies
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      e.hp -= 12;
      e.hitFlash = 0.16;
      if (e.hp <= 0) {
        this.destroyEnemy(e);
        this.enemies.splice(i, 1);
      }
    }

    // Damage boss & turrets
    if (this.boss && !this.boss.dying) {
      this.boss.hp -= 24;
      this.boss.hitFlash = 0.18;
      this.boss.beamState = 'idle';
      for (const t of this.boss.turrets) {
        if (t.alive) {
          t.hp -= 10;
          t.hitFlash = 0.18;
          if (t.hp <= 0) {
            this.destroyBossTurret(t);
          }
        }
      }
      this.checkBossPhaseAndDeath();
    }

    this.addFloatingText(this.player.x, this.player.y - 22, 'EMP NOVA', '#b8fff5', true);
    this.audio.playEmp();
    this.emitSnapshot();
  }

  private getMultiplier(): number {
    return Math.min(5, 1 + Math.floor(Math.max(0, this.combo - 1) / 4));
  }

  private loop = (now: number): void => {
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(Math.max(rawDt, 0), 0.035);

    this.update(dt);
    this.draw();

    this.snapshotTimer += dt;
    if (this.snapshotTimer >= 0.08) {
      this.snapshotTimer = 0;
      this.emitSnapshot();
    }

    this.rafId = requestAnimationFrame(this.loop);
  };

  private update(dt: number): void {
    if (this.phase === 'paused') return;

    // Hitstop impact freeze
    if (this.hitstop > 0) {
      this.hitstop = Math.max(0, this.hitstop - dt);
      this.cameraShake = Math.max(0, this.cameraShake - dt * 6);
      return;
    }

    this.gameTime += dt;
    this.cameraShake = Math.max(0, this.cameraShake - dt * 18);
    this.screenFlash = Math.max(0, this.screenFlash - dt * 1.4);
    this.sectorFlash = Math.max(0, this.sectorFlash - dt);

    const scrollBoost = this.overdriveTimer > 0 ? 1.85 : 1;
    for (const p of this.panels) {
      p.y += 18 * scrollBoost * dt;
      if (p.y > this.h + 32) p.y -= this.h + 72;
    }
    for (const s of this.stars) {
      s.y += s.speed * scrollBoost * dt;
      if (s.y > this.h) s.y -= this.h;
    }
    for (const wr of this.wrecks) {
      wr.y += wr.speed * scrollBoost * dt;
      if (wr.y > this.h + 24) {
        wr.y = -24;
        wr.x = 30 + Math.random() * (this.w - 60);
      }
    }

    // Update ambient particles/explosions even on game over screen
    this.updateFx(dt);

    if (this.phase !== 'playing') return;

    const diff = DIFFICULTY_CONFIGS[this.difficulty];
    const spec = SHIP_SPECS[this.shipId];
    this.runTime += dt;

    // Combo & Overdrive timers
    if (this.comboTimer > 0) {
      this.comboTimer = Math.max(0, this.comboTimer - dt);
      if (this.comboTimer === 0) this.combo = 0;
    }
    if (this.overdriveTimer > 0) {
      this.overdriveTimer = Math.max(0, this.overdriveTimer - dt);
    }

    // Sector progression (every 30s or after boss defeat)
    const timeSector = 1 + Math.floor(this.runTime / 32) + this.bossesDefeated;
    if (timeSector > this.sector && !this.boss) {
      this.sector = timeSector;
      this.sectorFlash = 2.0;
      const biomeIdx = (this.sector - 1) % BIOMES.length;
      const biome = BIOMES[biomeIdx];
      const lore = SECTOR_LORE[biomeIdx];
      this.addFloatingText(this.w / 2, this.h * 0.33, `SECTOR ${String(this.sector).padStart(2, '0')}`, biome.wallTrim, true);
      this.addFloatingText(this.w / 2, this.h * 0.39, biome.name, '#dce7e5', false);
      if (lore) {
        this.addFloatingText(this.w / 2, this.h * 0.44, lore.tagline, '#ffe4a3', false);
      }
    }

    // Player cooldowns
    this.player.hitCooldown = Math.max(0, this.player.hitCooldown - dt);
    this.player.dashCooldown = Math.max(0, this.player.dashCooldown - dt);
    this.player.muzzleFlash = Math.max(0, this.player.muzzleFlash - dt);

    // Passive slow shield recharge if missing hull (keeps tension fun)
    if (this.player.hull < this.player.maxHull) {
      this.player.regenTimer += dt;
      if (this.player.regenTimer >= 16) {
        this.player.regenTimer = 0;
        this.player.hull += 1;
        this.addFloatingText(this.player.x, this.player.y - 16, '+HULL', '#7be3d6', false);
      }
    } else {
      this.player.regenTimer = 0;
    }

    // Player movement / dash / pointer drag
    if (this.player.dashActive > 0) {
      this.player.dashActive = Math.max(0, this.player.dashActive - dt);
      this.player.x += this.player.dashVx * dt;
      this.player.y += this.player.dashVy * dt;
      this.afterimages.push({
        x: this.player.x,
        y: this.player.y,
        bank: this.player.bank,
        alpha: 0.52,
        color: spec.accent,
      });
    } else {
      let vx = (this.keys.right ? 1 : 0) - (this.keys.left ? 1 : 0);
      let vy = (this.keys.down ? 1 : 0) - (this.keys.up ? 1 : 0);
      if (vx !== 0 || vy !== 0) {
        if (vx !== 0 && vy !== 0) {
          vx *= 0.7071;
          vy *= 0.7071;
        }
        const moveSpeed = spec.speed * (this.overdriveTimer > 0 ? 1.15 : 1);
        this.player.x += vx * moveSpeed * dt;
        this.player.y += vy * moveSpeed * dt;
        this.player.bank += (vx - this.player.bank) * Math.min(1, dt * 14);
      } else if (this.pointerDragging) {
        const dx = this.pointerTargetX - this.player.x;
        const dy = this.pointerTargetY - this.player.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 2) {
          const step = Math.min(dist, spec.speed * 1.45 * dt);
          const nx = dx / dist;
          const ny = dy / dist;
          this.player.x += nx * step;
          this.player.y += ny * step;
          this.player.bank += (Math.max(-1, Math.min(1, nx * 1.3)) - this.player.bank) * Math.min(1, dt * 14);
        } else {
          this.player.bank *= 0.85;
        }
      } else {
        this.player.bank *= 0.84;
      }
    }

    this.player.x = Math.max(20, Math.min(this.w - 20, this.player.x));
    this.player.y = Math.max(36, Math.min(this.h - 20, this.player.y));

    // Player firing
    this.player.fireCooldown -= dt;
    const wantsFire = this.keys.fire || this.saved.autoFire || this.pointerDragging;
    if (wantsFire && this.player.fireCooldown <= 0) {
      this.firePlayerWeapons();
      this.player.fireCooldown = spec.fireRate * (this.overdriveTimer > 0 ? 0.76 : 1);
      this.player.muzzleFlash = 0.045;
    }

    // Homing missiles
    if (this.player.missiles && (this.enemies.length > 0 || (this.boss && !this.boss.dying))) {
      this.player.missileTimer -= dt;
      if (this.player.missileTimer <= 0) {
        this.player.missileTimer = this.overdriveTimer > 0 ? 0.75 : 1.15;
        for (const side of [-1, 1]) {
          this.bullets.push({
            x: this.player.x + side * 12,
            y: this.player.y - 4,
            w: 5,
            h: 9,
            vx: side * 42,
            vy: -135,
            damage: 2.2,
            pierce: 0,
            homing: true,
            color: '#f09b45',
            coreColor: '#fff5cf',
            kind: 'missile',
          });
        }
      }
    }

    // Spawner
    if (!this.boss && this.bossWarning <= 0) {
      this.spawnTimer -= dt;
      this.vaultCooldown -= dt;
      if (this.vaultCooldown <= 0) {
        this.spawnVault();
        this.vaultCooldown = 28 + Math.random() * 14;
      }
      if (this.spawnTimer <= 0) {
        this.spawnWaveFormation();
        const baseInterval = Math.max(0.75, 1.85 - (this.sector - 1) * 0.12);
        this.spawnTimer = baseInterval * diff.spawnRateMul;
      }
    }

    // Update bullets
    this.updatePlayerBullets(dt);

    // Update enemies
    this.updateEnemies(dt, diff);

    // Update boss
    this.updateBoss(dt, diff);

    // Check boss trigger
    if (!this.boss && this.bossWarning <= 0 && this.score >= this.nextBossScore) {
      const cycle: BossKind[] = ['ironmaw', 'valkyrie', 'leviathan'];
      this.pendingBossKind = cycle[this.bossesDefeated % cycle.length];
      this.bossWarning = 2.6;
      this.audio.playAlarm();
      this.audio.setContextState(true, true, this.overdriveTimer > 0);
    }
    if (this.bossWarning > 0) {
      this.bossWarning = Math.max(0, this.bossWarning - dt);
      if (this.bossWarning === 0) {
        this.spawnBoss(this.pendingBossKind);
      }
    }

    // Update enemy bullets + Bullet Grazing!
    this.updateEnemyBullets(dt);

    // Update pickups & magnetic score gems
    this.updatePickupsAndGems(dt);

    // Update collisions
    this.resolveCollisions();

    // Update audio music state
    this.audio.setContextState(true, !!this.boss || this.bossWarning > 0, this.overdriveTimer > 0);
  }

  private firePlayerWeapons(): void {
    const spec = SHIP_SPECS[this.shipId];
    const lv = this.player.weaponLevel;
    const od = this.overdriveTimer > 0;
    const dmg = spec.bulletDamage * (od ? 1.3 : 1);
    const spd = spec.bulletSpeed;
    const x = this.player.x;
    const y = this.player.y - 12;

    if (this.shipId === 'interceptor') {
      const spreads = [
        [0],
        [-7, 7],
        [-11, 0, 11],
        [-15, -5, 5, 15],
      ];
      for (const ox of spreads[lv - 1]) {
        this.bullets.push({
          x: x + ox,
          y,
          w: 3,
          h: 12,
          vx: ox * 1.4,
          vy: -spd,
          damage: dmg,
          pierce: lv >= 3 ? 1 : 0,
          homing: false,
          color: od ? '#ffe878' : '#7be3d6',
          coreColor: '#ffffff',
          kind: 'needle',
          hitIds: new Set<number>(),
        });
      }
    } else if (this.shipId === 'ironclad') {
      const fans = [
        [0],
        [-0.14, 0.14],
        [-0.22, 0, 0.22],
        [-0.3, -0.1, 0.1, 0.3],
      ];
      for (const angle of fans[lv - 1]) {
        this.bullets.push({
          x: x + angle * 24,
          y,
          w: 5,
          h: 8,
          vx: Math.sin(angle) * spd,
          vy: -Math.cos(angle) * spd,
          damage: dmg,
          pierce: 0,
          homing: false,
          color: od ? '#ffe484' : '#f07b55',
          coreColor: '#fff5d1',
          kind: 'flak',
        });
      }
    } else {
      const offsets = [
        [-6, 6],
        [-10, 0, 10],
        [-14, -5, 5, 14],
        [-18, -9, 0, 9, 18],
      ];
      for (const ox of offsets[lv - 1]) {
        this.bullets.push({
          x: x + ox,
          y,
          w: 4,
          h: 10,
          vx: lv >= 4 ? ox * 2.1 : 0,
          vy: -spd,
          damage: dmg,
          pierce: 0,
          homing: false,
          color: od ? '#ffe878' : '#f09b45',
          coreColor: '#fff6d8',
          kind: 'plasma',
        });
      }
    }

    // Wing Drones mirror fire!
    for (let i = 0; i < this.player.drones; i++) {
      const side = i === 0 ? -1 : 1;
      const dx = x + side * 22;
      this.bullets.push({
        x: dx,
        y: y + 4,
        w: 3,
        h: 8,
        vx: 0,
        vy: -spd * 0.96,
        damage: 0.75 * (od ? 1.25 : 1),
        pierce: 0,
        homing: false,
        color: '#67a9a0',
        coreColor: '#e8fffb',
        kind: 'drone',
      });
    }

    this.audio.playShot(this.shipId, od);
  }

  private spawnEnemy(kind: EnemyKind, x: number, y: number, extraPhase = 0): void {
    const diff = DIFFICULTY_CONFIGS[this.difficulty];
    const hpScale = diff.enemyHpMul * (1 + (this.sector - 1) * 0.16);

    const defs: Record<EnemyKind, { w: number; h: number; hp: number; pts: number; spd: number }> = {
      interceptor: { w: 22, h: 16, hp: 1.5, pts: 100, spd: 62 },
      striker: { w: 28, h: 18, hp: 3, pts: 160, spd: 44 },
      gunship: { w: 36, h: 22, hp: 7, pts: 280, spd: 28 },
      seeker: { w: 18, h: 18, hp: 2, pts: 180, spd: 42 },
      beamship: { w: 36, h: 20, hp: 6.5, pts: 340, spd: 30 },
      vault: { w: 30, h: 18, hp: 9, pts: 650, spd: 34 },
    };

    const d = defs[kind];
    const maxHp = Math.max(1, Math.round(d.hp * hpScale));

    this.enemies.push({
      id: this.nextEnemyId++,
      x,
      baseX: x,
      y,
      vx: 0,
      vy: d.spd * diff.enemySpeedMul,
      w: d.w,
      h: d.h,
      kind,
      hp: maxHp,
      maxHp,
      points: d.pts,
      speed: d.spd * diff.enemySpeedMul,
      phase: extraPhase,
      age: 0,
      fireTimer: (0.7 + Math.random() * 0.9) * diff.enemyFireMul,
      hitFlash: 0,
      state: kind === 'seeker' || kind === 'beamship' ? 'approach' : undefined,
      stateTimer: 1.2 + Math.random() * 0.6,
      smokeTimer: 0,
    });
  }

  private spawnVault(): void {
    const x = 48 + Math.random() * (this.w - 96);
    this.spawnEnemy('vault', x, -24);
  }

  private spawnWaveFormation(): void {
    this.waveCounter += 1;
    const roll = Math.random();

    if (this.sector >= 2 && roll < 0.2) {
      // Laser carrier escort
      const bx = 56 + Math.random() * (this.w - 112);
      this.spawnEnemy('beamship', bx, -24);
      this.spawnEnemy('interceptor', Math.max(28, bx - 44), -48);
      this.spawnEnemy('interceptor', Math.min(this.w - 28, bx + 44), -48);
    } else if (roll < 0.42) {
      // Sleek V-Formation of Interceptors
      const cx = 64 + Math.random() * (this.w - 128);
      this.spawnEnemy('interceptor', cx, -18, 0);
      this.spawnEnemy('interceptor', cx - 28, -42, 0.5);
      this.spawnEnemy('interceptor', cx + 28, -42, 0.5);
      if (this.sector >= 2) {
        this.spawnEnemy('interceptor', cx - 54, -66, 1.0);
        this.spawnEnemy('interceptor', cx + 54, -66, 1.0);
      }
    } else if (roll < 0.62) {
      // Lock-on Seeker duo
      this.spawnEnemy('seeker', 48 + Math.random() * 60, -20);
      this.spawnEnemy('seeker', this.w - 48 - Math.random() * 60, -40);
    } else if (roll < 0.82) {
      // Gunship + striker flank
      const gx = 54 + Math.random() * (this.w - 108);
      this.spawnEnemy('gunship', gx, -24);
      this.spawnEnemy('striker', gx < this.w / 2 ? gx + 68 : gx - 68, -46, Math.random() * 3);
    } else {
      // Twin weaving strikers
      this.spawnEnemy('striker', 72, -18, 0);
      this.spawnEnemy('striker', this.w - 72, -36, Math.PI);
    }
  }

  private spawnBoss(kind: BossKind): void {
    const diff = DIFFICULTY_CONFIGS[this.difficulty];
    const level = this.bossesDefeated + 1;
    const baseHp = kind === 'leviathan' ? 240 : kind === 'valkyrie' ? 195 : 165;
    const maxHp = Math.round(baseHp * diff.enemyHpMul * (1 + (level - 1) * 0.25));
    const turretHp = Math.round(28 * diff.enemyHpMul * (1 + (level - 1) * 0.2));

    let name = 'IRON MAW';
    let turrets: BossTurret[] = [
      { id: 'L', ox: -48, oy: 4, w: 16, h: 20, hp: turretHp, maxHp: turretHp, alive: true, hitFlash: 0, fireTimer: 1.1 },
      { id: 'R', ox: 48, oy: 4, w: 16, h: 20, hp: turretHp, maxHp: turretHp, alive: true, hitFlash: 0, fireTimer: 1.4 },
    ];
    let w = 134;
    let h = 58;

    if (kind === 'valkyrie') {
      name = 'VALKYRIE CORE';
      w = 104;
      h = 56;
      turrets = [
        { id: 'L', ox: -42, oy: -4, w: 14, h: 16, hp: turretHp, maxHp: turretHp, alive: true, hitFlash: 0, fireTimer: 0.9 },
        { id: 'R', ox: 42, oy: -4, w: 14, h: 16, hp: turretHp, maxHp: turretHp, alive: true, hitFlash: 0, fireTimer: 1.2 },
      ];
    } else if (kind === 'leviathan') {
      name = 'SOLAR LEVIATHAN';
      w = 148;
      h = 58;
      turrets = [
        { id: 'L', ox: -58, oy: 4, w: 16, h: 20, hp: Math.round(turretHp * 1.2), maxHp: Math.round(turretHp * 1.2), alive: true, hitFlash: 0, fireTimer: 1.0 },
        { id: 'R', ox: 58, oy: 4, w: 16, h: 20, hp: Math.round(turretHp * 1.2), maxHp: Math.round(turretHp * 1.2), alive: true, hitFlash: 0, fireTimer: 1.0 },
      ];
    }

    this.boss = {
      kind,
      name,
      level,
      x: this.w / 2,
      y: -48,
      w,
      h,
      hp: maxHp,
      maxHp,
      phase: 1,
      age: 0,
      fireTimer: 1.2,
      altTimer: 3.4,
      hitFlash: 0,
      entering: true,
      dying: false,
      deathTimer: 0,
      deathBurstTimer: 0,
      turrets,
      beamState: 'idle',
      beamTimer: 4.2,
      beamOffsets: kind === 'leviathan' ? [-37, 37] : [0],
      patternIndex: 0,
    };

    this.enemies = [];
    this.enemyBullets = [];
    this.cameraShake = 6;
    this.addFloatingText(this.w / 2, this.h * 0.35, name, '#ff6b4a', true);
  }

  private updatePlayerBullets(dt: number): void {
    for (const b of this.bullets) {
      if (b.homing) {
        // Seek nearest enemy or boss
        let tx: number | null = null;
        let ty: number | null = null;
        let bestDist = Infinity;

        for (const e of this.enemies) {
          const d = Math.hypot(e.x - b.x, e.y - b.y);
          if (d < bestDist) {
            bestDist = d;
            tx = e.x;
            ty = e.y;
          }
        }
        if (this.boss && !this.boss.dying) {
          const d = Math.hypot(this.boss.x - b.x, this.boss.y - b.y);
          if (d < bestDist) {
            tx = this.boss.x;
            ty = this.boss.y;
          }
        }

        if (tx !== null && ty !== null) {
          const desired = Math.atan2(ty - b.y, tx - b.x);
          const cur = Math.atan2(b.vy, b.vx);
          let diff = desired - cur;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          const nextA = cur + Math.max(-7 * dt, Math.min(7 * dt, diff));
          const spd = Math.min(260, Math.hypot(b.vx, b.vy) + 180 * dt);
          b.vx = Math.cos(nextA) * spd;
          b.vy = Math.sin(nextA) * spd;
        }
      }
      b.x += b.vx * dt;
      b.y += b.vy * dt;
    }
    this.bullets = this.bullets.filter((b) => b.y > -20 && b.y < this.h + 20 && b.x > -20 && b.x < this.w + 20);
  }

  private updateEnemies(dt: number, diff: typeof DIFFICULTY_CONFIGS['pilot']): void {
    for (const e of this.enemies) {
      e.age += dt;
      e.hitFlash = Math.max(0, e.hitFlash - dt);

      // Damaged smoke puffs
      if (e.maxHp >= 4 && e.hp <= e.maxHp * 0.5) {
        e.smokeTimer = (e.smokeTimer ?? 0) - dt;
        if (e.smokeTimer <= 0) {
          e.smokeTimer = 0.14;
          this.particles.push({
            x: e.x + (Math.random() - 0.5) * 14,
            y: e.y + (Math.random() - 0.5) * 8,
            vx: (Math.random() - 0.5) * 18,
            vy: -12,
            age: 0,
            life: 0.35,
            size: 3,
            color: Math.random() < 0.4 ? '#f09b45' : '#4a5256',
            drag: 0.94,
          });
        }
      }

      if (e.kind === 'seeker') {
        if (e.state === 'approach') {
          e.y += e.speed * dt;
          if (e.y > 54 && e.age > 0.6) {
            e.state = 'lock';
            e.stateTimer = 0.68;
            e.targetX = this.player.x;
            e.targetY = this.player.y;
          }
        } else if (e.state === 'lock') {
          e.targetX = this.player.x;
          e.targetY = this.player.y;
          e.stateTimer = (e.stateTimer ?? 0) - dt;
          if (e.stateTimer <= 0) {
            e.state = 'lunge';
            const angle = Math.atan2((e.targetY ?? this.h) - e.y, (e.targetX ?? e.x) - e.x);
            const lungeSpeed = 195 * diff.enemySpeedMul;
            e.vx = Math.cos(angle) * lungeSpeed;
            e.vy = Math.sin(angle) * lungeSpeed;
          }
        } else {
          e.x += e.vx * dt;
          e.y += e.vy * dt;
        }
        continue;
      }

      if (e.kind === 'beamship') {
        if (e.state === 'approach') {
          e.y += e.speed * dt;
          if (e.y >= 62) {
            e.y = 62;
            e.state = 'charge';
            e.stateTimer = 1.05;
          }
        } else if (e.state === 'charge') {
          e.stateTimer = (e.stateTimer ?? 0) - dt;
          if (e.stateTimer <= 0) {
            e.state = 'fire';
            e.stateTimer = 1.15;
            e.beamActive = true;
            this.audio.playLaser();
          }
        } else if (e.state === 'fire') {
          e.stateTimer = (e.stateTimer ?? 0) - dt;
          // Beam collision check
          if (
            this.player.hitCooldown <= 0 &&
            Math.abs(this.player.x - e.x) < 10 + this.player.w * 0.25 &&
            this.player.y > e.y + 8
          ) {
            this.damagePlayer();
          }
          if (e.stateTimer <= 0) {
            e.beamActive = false;
            e.state = 'approach';
            e.y += 10;
            e.vy = e.speed * 1.4;
          }
        }
        continue;
      }

      if (e.kind === 'vault') {
        e.y += e.speed * dt;
        e.x = Math.max(28, Math.min(this.w - 28, e.baseX + Math.sin(e.age * 2.2) * 32));
        continue;
      }

      // Standard flyers
      e.y += e.speed * dt;
      e.phase += dt * 2.8;
      const sway = e.kind === 'striker' ? 32 : e.kind === 'gunship' ? 14 : 12;
      e.x = Math.max(20, Math.min(this.w - 20, e.baseX + Math.sin(e.phase) * sway));

      e.fireTimer -= dt;
      if (e.fireTimer <= 0 && e.y > 16 && e.y < this.h * 0.72) {
        if (e.kind === 'gunship') {
          for (const sp of [-0.28, 0, 0.28]) {
            this.fireAimedEnemyShot(e.x, e.y + 8, 96 * diff.enemySpeedMul, sp, 'orb');
          }
          e.fireTimer = 1.65 * diff.enemyFireMul;
        } else if (e.kind === 'striker') {
          this.fireAimedEnemyShot(e.x - 8, e.y + 6, 108 * diff.enemySpeedMul, 0, 'dart');
          this.fireAimedEnemyShot(e.x + 8, e.y + 6, 108 * diff.enemySpeedMul, 0, 'dart');
          e.fireTimer = 1.85 * diff.enemyFireMul;
        } else {
          this.fireAimedEnemyShot(e.x, e.y + 6, 94 * diff.enemySpeedMul, (Math.random() - 0.5) * 0.14, 'orb');
          e.fireTimer = 2.05 * diff.enemyFireMul;
        }
        this.audio.playEnemyShot();
      }
    }

    this.enemies = this.enemies.filter((e) => e.y < this.h + 36 && e.x > -40 && e.x < this.w + 40);
  }

  private updateBoss(dt: number, diff: typeof DIFFICULTY_CONFIGS['pilot']): void {
    const b = this.boss;
    if (!b) return;
    b.age += dt;
    b.hitFlash = Math.max(0, b.hitFlash - dt);

    if (b.dying) {
      b.deathTimer -= dt;
      b.deathBurstTimer -= dt;
      if (b.deathBurstTimer <= 0) {
        b.deathBurstTimer = 0.11;
        const bx = b.x + (Math.random() - 0.5) * b.w * 0.85;
        const by = b.y + (Math.random() - 0.5) * b.h * 0.85;
        this.spawnExplosion(bx, by, 1.3);
        this.audio.playExplosion('med');
        this.cameraShake = Math.max(this.cameraShake, 6);
      }
      if (b.deathTimer <= 0) {
        this.finishBossDeath();
      }
      return;
    }

    if (b.entering) {
      b.y += 48 * dt;
      if (b.y >= 76) {
        b.y = 76;
        b.entering = false;
      }
      return;
    }

    // Horizontal weave
    const sway = b.kind === 'valkyrie' ? 58 : 42;
    const freq = b.phase === 3 ? 1.15 : b.phase === 2 ? 0.92 : 0.68;
    b.x = this.w / 2 + Math.sin(b.age * freq) * sway;

    // Update destructible wing turrets
    for (const t of b.turrets) {
      if (!t.alive) continue;
      t.hitFlash = Math.max(0, t.hitFlash - dt);
      t.fireTimer -= dt;
      if (t.fireTimer <= 0) {
        this.fireAimedEnemyShot(b.x + t.ox, b.y + t.oy + 8, 96 * diff.enemySpeedMul, (Math.random() - 0.5) * 0.12, 'dart');
        t.fireTimer = (b.phase >= 2 ? 1.4 : 2.1) * diff.enemyFireMul;
      }
    }

    // Primary attack patterns by phase
    b.fireTimer -= dt;
    if (b.fireTimer <= 0) {
      b.patternIndex += 1;
      if (b.kind === 'valkyrie') {
        // Radial ring burst
        const count = b.phase === 3 ? 14 : b.phase === 2 ? 10 : 8;
        const rot = b.age * 0.8;
        for (let i = 0; i < count; i++) {
          const a = rot + (Math.PI * 2 * i) / count;
          this.enemyBullets.push({
            x: b.x,
            y: b.y,
            w: 6,
            h: 6,
            vx: Math.cos(a) * 86 * diff.enemySpeedMul,
            vy: Math.sin(a) * 86 * diff.enemySpeedMul,
            color: '#67a9a0',
            core: '#e8fffb',
            grazed: false,
            kind: 'orb',
          });
        }
        b.fireTimer = (b.phase === 3 ? 1.05 : 1.35) * diff.enemyFireMul;
      } else if (b.kind === 'leviathan') {
        const spread = b.phase === 3 ? [-0.55, -0.35, -0.15, 0.15, 0.35, 0.55] : [-0.42, -0.2, 0, 0.2, 0.42];
        for (const s of spread) {
          this.fireAimedEnemyShot(b.x + s * 46, b.y + 20, 102 * diff.enemySpeedMul, s * 0.6, 'orb');
        }
        b.fireTimer = (b.phase === 3 ? 0.95 : 1.25) * diff.enemyFireMul;
      } else {
        // Iron Maw alternating spread & ring
        if (b.phase >= 2 && b.patternIndex % 2 === 0) {
          const count = b.phase === 3 ? 12 : 8;
          for (let i = 0; i < count; i++) {
            const a = Math.PI * 0.15 + (Math.PI * 0.7 * i) / (count - 1);
            this.enemyBullets.push({
              x: b.x,
              y: b.y + 18,
              w: 6,
              h: 6,
              vx: Math.cos(a) * 92 * diff.enemySpeedMul,
              vy: Math.sin(a) * 92 * diff.enemySpeedMul,
              color: '#ff6347',
              core: '#ffe8af',
              grazed: false,
              kind: 'orb',
            });
          }
        } else {
          for (const s of [-0.32, -0.1, 0.1, 0.32]) {
            this.fireAimedEnemyShot(b.x + s * 44, b.y + 22, 102 * diff.enemySpeedMul, s * 0.55, 'orb');
          }
        }
        b.fireTimer = (b.phase === 3 ? 0.92 : b.phase === 2 ? 1.15 : 1.38) * diff.enemyFireMul;
      }
      this.audio.playEnemyShot();
    }

    // Beam attacks in Phase 2+ (Iron Maw & Leviathan)
    if (b.kind !== 'valkyrie' && b.phase >= 2) {
      b.beamTimer -= dt;
      if (b.beamState === 'idle' && b.beamTimer <= 0) {
        b.beamState = 'warn';
        b.beamTimer = 0.95;
      } else if (b.beamState === 'warn' && b.beamTimer <= 0) {
        b.beamState = 'fire';
        b.beamTimer = 1.05;
        this.audio.playLaser();
      } else if (b.beamState === 'fire') {
        if (this.player.hitCooldown <= 0) {
          for (const off of b.beamOffsets) {
            if (Math.abs(this.player.x - (b.x + off)) < 11 + this.player.w * 0.25 && this.player.y > b.y + 16) {
              this.damagePlayer();
              break;
            }
          }
        }
        if (b.beamTimer <= 0) {
          b.beamState = 'idle';
          b.beamTimer = b.phase === 3 ? 3.5 : 5.0;
        }
      }
    }
  }

  private destroyBossTurret(t: BossTurret): void {
    if (!this.boss) return;
    t.alive = false;
    const tx = this.boss.x + t.ox;
    const ty = this.boss.y + t.oy;
    this.spawnExplosion(tx, ty, 1.35);
    this.audio.playExplosion('large');
    this.score += 500;
    this.hitstop = 0.04;
    this.cameraShake = 7;
    this.spawnPickup(tx, ty, Math.random() < 0.5 ? 'weapon' : 'shield');
    this.addFloatingText(tx, ty - 12, 'TURRET +500', '#ffe4a3', false);
    for (let i = 0; i < 6; i++) this.spawnGem(tx, ty, 60, false);
  }

  private checkBossPhaseAndDeath(): void {
    const b = this.boss;
    if (!b || b.dying) return;
    const frac = b.hp / b.maxHp;

    if (b.hp <= 0) {
      b.dying = true;
      b.deathTimer = 1.35;
      b.deathBurstTimer = 0;
      b.beamState = 'idle';
      this.enemyBullets = [];
      this.hitstop = 0.07;
      this.screenFlash = 0.35;
      this.screenFlashColor = '#fff0cc';
      this.cameraShake = 12;
      this.audio.playExplosion('boss');
      return;
    }

    const nextPhase: 1 | 2 | 3 = frac <= 0.33 ? 3 : frac <= 0.66 ? 2 : 1;
    if (nextPhase > b.phase) {
      b.phase = nextPhase;
      this.hitstop = 0.045;
      this.screenFlash = 0.2;
      this.screenFlashColor = '#ffd09c';
      this.cameraShake = 9;
      this.enemyBullets.forEach((eb) => this.spawnGem(eb.x, eb.y, 25, true));
      this.enemyBullets = [];
      this.shockwaves.push({
        x: b.x,
        y: b.y,
        radius: 10,
        maxRadius: 96,
        age: 0,
        life: 0.42,
        color: '#f09b45',
        lineWidth: 3,
      });
      this.addFloatingText(b.x, b.y - 26, `PHASE ${nextPhase}!`, '#ffe4a3', true);
      this.audio.playExplosion('large');
    }
  }

  private finishBossDeath(): void {
    const b = this.boss;
    if (!b) return;
    const bonus = Math.round((2500 + b.level * 1000) * DIFFICULTY_CONFIGS[this.difficulty].scoreMul);
    this.score += bonus;
    this.bossesDefeated += 1;
    this.nextBossScore = this.score + 3400 + this.bossesDefeated * 1200;

    // Massive gem fountain + guaranteed powerup
    for (let i = 0; i < 20; i++) {
      this.spawnGem(b.x + (Math.random() - 0.5) * 60, b.y + (Math.random() - 0.5) * 32, 100, true);
    }
    this.spawnPickup(b.x - 18, b.y, this.player.weaponLevel < 4 ? 'weapon' : 'drone');
    this.spawnPickup(b.x + 18, b.y, this.player.bombs < MAX_BOMBS ? 'bomb' : 'hull');
    this.shockwaves.push({
      x: b.x,
      y: b.y,
      radius: 12,
      maxRadius: 180,
      age: 0,
      life: 0.6,
      color: '#ffe4a3',
      lineWidth: 4,
    });
    this.addFloatingText(b.x, b.y, `+${bonus}`, '#fff5cf', true);
    this.boss = null;
    this.audio.setContextState(true, false, this.overdriveTimer > 0);
  }

  private fireAimedEnemyShot(x: number, y: number, speed: number, spread: number, kind: 'orb' | 'dart'): void {
    const angle = Math.atan2(this.player.y - y, this.player.x - x) + spread;
    this.enemyBullets.push({
      x,
      y,
      w: kind === 'dart' ? 6 : 7,
      h: kind === 'dart' ? 7 : 7,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      color: kind === 'dart' ? '#ff6f4f' : '#d94e39',
      core: '#ffe0a3',
      grazed: false,
      kind,
    });
  }

  private updateEnemyBullets(dt: number): void {
    for (const b of this.enemyBullets) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;

      // Bullet Graze detection!
      if (!b.grazed && this.phase === 'playing') {
        const d = Math.hypot(b.x - this.player.x, b.y - this.player.y);
        if (d < 23 && d > 9) {
          b.grazed = true;
          this.grazes += 1;
          this.score += 25 * this.getMultiplier();
          this.comboTimer = Math.max(this.comboTimer, 2.2);
          this.addEmpCharge(0.06);
          this.audio.playGraze();
          for (let k = 0; k < 3; k++) {
            this.particles.push({
              x: (this.player.x + b.x) / 2,
              y: (this.player.y + b.y) / 2,
              vx: (Math.random() - 0.5) * 90,
              vy: (Math.random() - 0.5) * 90,
              age: 0,
              life: 0.2,
              size: 2,
              color: '#8ef5ea',
              drag: 0.9,
            });
          }
          if (this.grazes % 5 === 0) {
            this.addFloatingText(this.player.x, this.player.y - 18, 'GRAZE!', '#8ef5ea', false);
          }
        }
      }
    }
    this.enemyBullets = this.enemyBullets.filter(
      (b) => b.y > -20 && b.y < this.h + 20 && b.x > -20 && b.x < this.w + 20
    );
  }

  private addEmpCharge(amount: number): void {
    if (this.player.bombs >= MAX_BOMBS) {
      this.player.empCharge = 0;
      return;
    }
    this.player.empCharge += amount;
    if (this.player.empCharge >= 1) {
      this.player.empCharge -= 1;
      this.player.bombs = Math.min(MAX_BOMBS, this.player.bombs + 1);
      this.addFloatingText(this.player.x, this.player.y - 22, '+1 EMP!', '#c48eff', true);
      this.audio.playPowerup();
    }
  }

  private spawnGem(x: number, y: number, value: number, magnetized: boolean): void {
    const a = Math.random() * Math.PI * 2;
    const spd = magnetized ? 20 + Math.random() * 50 : 28 + Math.random() * 44;
    this.gems.push({
      x,
      y,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd - 26,
      value,
      color: value >= 80 ? '#ffe484' : '#7ef2e2',
      size: value >= 80 ? 4 : 3,
      life: 6.5,
      magnetized,
    });
  }

  private spawnPickup(x: number, y: number, kind: PickupKind): void {
    this.pickups.push({
      x,
      y,
      w: 16,
      h: 16,
      vy: 42,
      phase: Math.random() * 6,
      kind,
      life: 10,
    });
  }

  private updatePickupsAndGems(dt: number): void {
    for (const p of this.pickups) {
      p.y += p.vy * dt;
      p.phase += dt * 5;
      p.life -= dt;
    }
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i];
      if (Math.hypot(p.x - this.player.x, p.y - this.player.y) < 22) {
        this.applyPickup(p);
        this.pickups.splice(i, 1);
      } else if (p.y > this.h + 24 || p.life <= 0) {
        this.pickups.splice(i, 1);
      }
    }

    const magnetRange = this.overdriveTimer > 0 ? 999 : 68;
    for (let i = this.gems.length - 1; i >= 0; i--) {
      const g = this.gems[i];
      g.life -= dt;
      const dx = this.player.x - g.x;
      const dy = this.player.y - g.y;
      const d = Math.hypot(dx, dy);

      if (d < magnetRange) g.magnetized = true;

      if (g.magnetized && d > 1) {
        const pull = 280;
        g.vx = (dx / d) * pull;
        g.vy = (dy / d) * pull;
      } else {
        g.vx *= 0.94;
        g.vy = Math.min(72, g.vy + 120 * dt);
      }

      g.x += g.vx * dt;
      g.y += g.vy * dt;

      if (d < 15) {
        this.score += g.value * this.getMultiplier();
        this.addEmpCharge(0.012);
        this.audio.playGem();
        this.gems.splice(i, 1);
      } else if (g.y > this.h + 24 || g.life <= 0) {
        this.gems.splice(i, 1);
      }
    }
  }

  private applyPickup(p: Pickup): void {
    this.audio.playPowerup();
    this.score += 200;
    this.shockwaves.push({
      x: p.x,
      y: p.y,
      radius: 4,
      maxRadius: 28,
      age: 0,
      life: 0.28,
      color: '#ffe4a3',
      lineWidth: 2,
    });

    if (p.kind === 'weapon') {
      if (this.player.weaponLevel < 4) {
        this.player.weaponLevel += 1;
        this.addFloatingText(p.x, p.y - 10, `WEAPON LV${this.player.weaponLevel}`, '#f09b45', true);
      } else {
        this.score += 600;
        this.addFloatingText(p.x, p.y - 10, 'MAX +600', '#ffe484', false);
      }
    } else if (p.kind === 'drone') {
      if (this.player.drones < 2) {
        this.player.drones += 1;
        this.addFloatingText(p.x, p.y - 10, 'WING DRONE!', '#7ef2e2', true);
      } else {
        this.score += 500;
        this.addFloatingText(p.x, p.y - 10, '+500', '#7ef2e2', false);
      }
    } else if (p.kind === 'hull') {
      if (this.player.hull < this.player.maxHull) {
        this.player.hull += 1;
        this.addFloatingText(p.x, p.y - 10, '+1 HULL', '#ff8c7a', true);
      } else {
        this.score += 450;
        this.addFloatingText(p.x, p.y - 10, 'FULL +450', '#ff8c7a', false);
      }
    } else if (p.kind === 'shield') {
      this.player.shield = true;
      this.addFloatingText(p.x, p.y - 10, 'AEGIS SHIELD', '#8ee6ff', true);
    } else if (p.kind === 'bomb') {
      if (this.player.bombs < MAX_BOMBS) {
        this.player.bombs += 1;
        this.addFloatingText(p.x, p.y - 10, '+1 EMP BOMB', '#c48eff', true);
      } else {
        this.score += 500;
        this.addFloatingText(p.x, p.y - 10, 'EMP FULL +500', '#c48eff', false);
      }
    } else if (p.kind === 'missile') {
      this.player.missiles = true;
      this.addFloatingText(p.x, p.y - 10, 'MISSILES ON!', '#ff9d63', true);
    }
  }

  private resolveCollisions(): void {
    // Player bullets vs Enemies & Boss
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      let removed = false;

      for (let j = this.enemies.length - 1; j >= 0; j--) {
        const e = this.enemies[j];
        if (b.hitIds?.has(e.id)) continue;
        if (this.rectsOverlap(b, e)) {
          e.hp -= b.damage;
          e.hitFlash = 0.08;
          this.spawnImpactSparks(b.x, b.y, b.color);

          if (e.hp <= 0) {
            this.destroyEnemy(e);
            this.enemies.splice(j, 1);
          } else {
            this.audio.playHit();
          }

          if (b.pierce > 0 && b.hitIds) {
            b.pierce -= 1;
            b.hitIds.add(e.id);
          } else {
            this.bullets.splice(i, 1);
            removed = true;
            break;
          }
        }
      }

      if (removed || !this.boss || this.boss.dying) continue;

      // Check destructible boss turrets first
      let hitTurret = false;
      for (const t of this.boss.turrets) {
        if (!t.alive) continue;
        const tx = this.boss.x + t.ox;
        const ty = this.boss.y + t.oy;
        if (this.rectsOverlap(b, { x: tx, y: ty, w: t.w, h: t.h })) {
          t.hp -= b.damage;
          t.hitFlash = 0.08;
          this.spawnImpactSparks(b.x, b.y, '#ffe4a3');
          this.bullets.splice(i, 1);
          hitTurret = true;
          if (t.hp <= 0) {
            this.destroyBossTurret(t);
          } else {
            this.audio.playHit();
          }
          break;
        }
      }
      if (hitTurret) continue;

      // Boss main hull
      if (this.rectsOverlap(b, { x: this.boss.x, y: this.boss.y, w: this.boss.w * 0.72, h: this.boss.h * 0.75 })) {
        this.boss.hp -= b.damage;
        this.boss.hitFlash = 0.06;
        this.spawnImpactSparks(b.x, b.y, '#ffe4a3');
        this.bullets.splice(i, 1);
        this.audio.playHit();
        this.checkBossPhaseAndDeath();
      }
    }

    if (this.player.hitCooldown > 0) return;

    // Enemy bullets vs Player (forgiving core hitbox!)
    const coreBox = { x: this.player.x, y: this.player.y, w: 8, h: 8 };
    for (let i = this.enemyBullets.length - 1; i >= 0; i--) {
      if (this.rectsOverlap(this.enemyBullets[i], coreBox)) {
        this.enemyBullets.splice(i, 1);
        this.damagePlayer();
        return;
      }
    }

    // Enemies vs Player
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      if (this.rectsOverlap(this.enemies[i], coreBox)) {
        const e = this.enemies[i];
        this.destroyEnemy(e);
        this.enemies.splice(i, 1);
        this.damagePlayer();
        return;
      }
    }

    // Boss hull vs Player
    if (this.boss && !this.boss.dying && this.rectsOverlap(this.boss, coreBox)) {
      this.damagePlayer();
    }
  }

  private destroyEnemy(e: Enemy): void {
    this.kills += 1;
    this.combo += 1;
    if (this.combo > this.maxCombo) this.maxCombo = this.combo;
    this.comboTimer = 2.8;

    const mul = this.getMultiplier();
    // Activate Overdrive at x5 combo!
    if (mul === 5 && this.overdriveTimer <= 0 && this.combo % 20 === 17) {
      this.overdriveTimer = 7.5;
      this.audio.playOverdrive();
      this.addFloatingText(this.w / 2, this.h * 0.45, 'OVERDRIVE!', '#ffe878', true);
    }

    const pts = Math.round(e.points * mul * DIFFICULTY_CONFIGS[this.difficulty].scoreMul);
    this.score += pts;
    this.addEmpCharge(e.kind === 'gunship' || e.kind === 'beamship' ? 0.08 : 0.03);

    const big = e.kind === 'gunship' || e.kind === 'beamship' || e.kind === 'vault';
    this.spawnExplosion(e.x, e.y, big ? 1.45 : 0.9);
    this.audio.playExplosion(big ? 'large' : 'small');
    this.cameraShake = Math.max(this.cameraShake, big ? 5 : 2.2);
    if (big) this.hitstop = 0.025;

    // Score popup for bigger kills
    if (big) {
      this.addFloatingText(e.x, e.y - 8, `+${pts}`, '#ffe4a3', false);
    }

    // Score Gems!
    const gemCount = e.kind === 'vault' ? 10 : big ? 4 : 2;
    for (let i = 0; i < gemCount; i++) {
      this.spawnGem(e.x, e.y, e.kind === 'vault' ? 80 : 35, false);
    }

    // Loot drops
    if (e.kind === 'vault') {
      this.spawnPickup(e.x - 10, e.y, this.player.weaponLevel < 4 ? 'weapon' : 'missile');
      this.spawnPickup(e.x + 10, e.y, this.player.drones < 2 ? 'drone' : 'shield');
    } else if (this.kills % 10 === 0) {
      const pool: PickupKind[] = [];
      if (this.player.weaponLevel < 4) pool.push('weapon', 'weapon');
      if (this.player.drones < 2) pool.push('drone');
      if (!this.player.missiles) pool.push('missile');
      if (!this.player.shield) pool.push('shield');
      if (this.player.hull < this.player.maxHull) pool.push('hull');
      if (this.player.bombs < MAX_BOMBS) pool.push('bomb');
      const pick = pool.length ? pool[Math.floor(Math.random() * pool.length)] : 'weapon';
      this.spawnPickup(e.x, e.y, pick);
    }
  }

  private damagePlayer(): void {
    if (this.player.hitCooldown > 0 || this.phase !== 'playing') return;

    // Shield absorbs hit!
    if (this.player.shield) {
      this.player.shield = false;
      this.player.hitCooldown = 1.8;
      this.hitstop = 0.04;
      this.cameraShake = 6;
      this.screenFlash = 0.18;
      this.screenFlashColor = '#8ee6ff';
      this.shockwaves.push({
        x: this.player.x,
        y: this.player.y,
        radius: 6,
        maxRadius: 48,
        age: 0,
        life: 0.35,
        color: '#8ee6ff',
        lineWidth: 3,
      });
      this.addFloatingText(this.player.x, this.player.y - 20, 'SHIELD BROKEN', '#8ee6ff', false);
      this.audio.playShieldBreak();
      return;
    }

    this.player.hull -= 1;
    this.player.hitCooldown = 2.4;
    this.combo = 0;
    this.comboTimer = 0;
    this.overdriveTimer = 0;
    this.hitstop = 0.055;
    this.cameraShake = 9;
    this.screenFlash = 0.28;
    this.screenFlashColor = '#ff5149';
    this.spawnExplosion(this.player.x, this.player.y, 1.15);

    if (this.player.hull <= 0) {
      this.phase = 'over';
      this.releaseAllKeys();
      this.audio.setContextState(false, false, false);
      this.audio.playGameOver();

      const { data, isNewBest } = recordRun(
        this.saved,
        {
          score: this.score,
          sector: this.sector,
          kills: this.kills,
          maxCombo: this.maxCombo,
          ship: this.shipId,
          difficulty: this.difficulty,
        },
        this.bossesDefeated
      );
      this.saved = data;
      this.isNewBest = isNewBest;
      this.emitSnapshot();
    } else {
      this.audio.playExplosion('med');
    }
  }

  private spawnExplosion(x: number, y: number, scale = 1): void {
    this.explosions.push({ x, y, age: 0, life: 0.42, scale });
    this.shockwaves.push({
      x,
      y,
      radius: 4 * scale,
      maxRadius: 22 * scale,
      age: 0,
      life: 0.3,
      color: '#f09b45',
      lineWidth: 2,
    });
    const count = Math.round(10 * scale);
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = (24 + Math.random() * 88) * scale;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        age: 0,
        life: 0.24 + Math.random() * 0.28,
        size: 1 + Math.floor(Math.random() * 3),
        color: i % 3 === 0 ? '#ffe8af' : i % 2 === 0 ? '#f09b45' : '#d94e39',
        drag: 0.94,
      });
    }
  }

  private spawnImpactSparks(x: number, y: number, color: string): void {
    for (let i = 0; i < 3; i++) {
      const a = Math.PI * 0.2 + Math.random() * Math.PI * 0.6;
      const spd = 40 + Math.random() * 55;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd * (Math.random() < 0.5 ? -1 : 1),
        vy: Math.sin(a) * spd,
        age: 0,
        life: 0.14,
        size: 2,
        color,
        drag: 0.9,
      });
    }
  }

  private addFloatingText(x: number, y: number, text: string, color: string, large: boolean): void {
    this.floatingTexts.push({
      x: Math.max(40, Math.min(this.w - 40, x)),
      y,
      vy: large ? -18 : -28,
      text,
      color,
      age: 0,
      life: large ? 1.15 : 0.72,
      large,
    });
  }

  private updateFx(dt: number): void {
    for (const e of this.explosions) e.age += dt;
    this.explosions = this.explosions.filter((e) => e.age < e.life);

    for (const s of this.shockwaves) {
      s.age += dt;
      const t = s.age / s.life;
      s.radius = s.maxRadius * (1 - Math.pow(1 - t, 3));
    }
    this.shockwaves = this.shockwaves.filter((s) => s.age < s.life);

    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= p.drag;
      p.vy *= p.drag;
      p.age += dt;
    }
    this.particles = this.particles.filter((p) => p.age < p.life);

    for (const t of this.floatingTexts) {
      t.y += t.vy * dt;
      t.age += dt;
    }
    this.floatingTexts = this.floatingTexts.filter((t) => t.age < t.life);

    for (const g of this.afterimages) g.alpha -= dt * 3.4;
    this.afterimages = this.afterimages.filter((g) => g.alpha > 0);
  }

  private rectsOverlap(
    a: { x: number; y: number; w: number; h: number },
    b: { x: number; y: number; w: number; h: number }
  ): boolean {
    return (
      a.x - a.w / 2 < b.x + b.w / 2 &&
      a.x + a.w / 2 > b.x - b.w / 2 &&
      a.y - a.h / 2 < b.y + b.h / 2 &&
      a.y + a.h / 2 > b.y - b.h / 2
    );
  }

  private draw(): void {
    const ctx = this.ctx;
    const biome = BIOMES[(this.sector - 1) % BIOMES.length];

    ctx.save();
    if (this.cameraShake > 0.25) {
      ctx.translate(
        Math.round((Math.random() - 0.5) * this.cameraShake),
        Math.round((Math.random() - 0.5) * this.cameraShake)
      );
    }

    drawBackdrop(
      ctx,
      this.w,
      this.h,
      biome,
      this.stars,
      this.wrecks,
      this.panels,
      this.gameTime,
      this.overdriveTimer > 0
    );

    // Gems
    for (const g of this.gems) {
      const gx = Math.round(g.x);
      const gy = Math.round(g.y);
      ctx.fillStyle = '#090f14';
      ctx.fillRect(gx - g.size / 2 - 1, gy - g.size / 2 - 1, g.size + 2, g.size + 2);
      ctx.fillStyle = g.color;
      ctx.fillRect(gx - g.size / 2, gy - g.size / 2, g.size, g.size);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(gx - 1, gy - 1, 1, 1);
    }

    // Pickups
    for (const p of this.pickups) drawPickup(ctx, p);

    // Player Bullets
    for (const b of this.bullets) drawPlayerBullet(ctx, b);

    // Dash afterimages
    for (const ai of this.afterimages) {
      drawPlayerShip(ctx, this.shipId, ai.x, ai.y, ai.bank, this.gameTime, {
        hitCooldown: 0,
        shield: false,
        overdrive: false,
        weaponLevel: 1,
        drones: 0,
        muzzleFlash: 0,
        dashActive: false,
        ghost: true,
        alpha: ai.alpha,
      });
    }

    // Enemies
    for (const e of this.enemies) drawEnemy(ctx, e, this.gameTime, this.h);

    // Boss
    if (this.boss) drawBoss(ctx, this.boss, this.w, this.h, this.gameTime);

    // Player Ship (also render gently hovering in Start attract view!)
    if (this.phase === 'start') {
      const hoverX = this.w / 2 + Math.sin(this.gameTime * 1.1) * 26;
      const hoverY = this.h - 68 + Math.cos(this.gameTime * 1.8) * 5;
      const hoverBank = Math.cos(this.gameTime * 1.1) * 0.45;
      drawPlayerShip(ctx, this.shipId, hoverX, hoverY, hoverBank, this.gameTime, {
        hitCooldown: 0,
        shield: true,
        overdrive: false,
        weaponLevel: 2,
        drones: 1,
        muzzleFlash: 0,
        dashActive: false,
      });
    } else if (this.phase !== 'over') {
      drawPlayerShip(ctx, this.shipId, this.player.x, this.player.y, this.player.bank, this.gameTime, {
        hitCooldown: this.player.hitCooldown,
        shield: this.player.shield,
        overdrive: this.overdriveTimer > 0,
        weaponLevel: this.player.weaponLevel,
        drones: this.player.drones,
        muzzleFlash: this.player.muzzleFlash,
        dashActive: this.player.dashActive > 0,
      });
    }

    // Enemy Bullets (drawn above ships for bullet-hell clarity!)
    for (const eb of this.enemyBullets) drawEnemyBullet(ctx, eb);

    // Shockwave Rings
    for (const sw of this.shockwaves) {
      const alpha = Math.max(0, 1 - sw.age / sw.life);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = sw.lineWidth;
      ctx.beginPath();
      ctx.arc(Math.round(sw.x), Math.round(sw.y), Math.round(sw.radius), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Explosions
    for (const ex of this.explosions) {
      const t = ex.age / ex.life;
      const s = Math.floor(t * 14 * ex.scale);
      ctx.fillStyle = t < 0.45 ? '#fff6d6' : '#f09b45';
      ctx.fillRect(Math.round(ex.x - 8 * ex.scale - s), Math.round(ex.y - 4), 4, 4);
      ctx.fillRect(Math.round(ex.x + 5 * ex.scale + s), Math.round(ex.y + 3), 4, 4);
      ctx.fillRect(Math.round(ex.x - 2), Math.round(ex.y - 10 * ex.scale - s * 0.5), 3, 3);
      ctx.fillRect(Math.round(ex.x + 2), Math.round(ex.y + 7 * ex.scale + s * 0.5), 3, 3);
      ctx.fillStyle = '#d94e39';
      ctx.fillRect(Math.round(ex.x - 4 * ex.scale), Math.round(ex.y - 4 * ex.scale), Math.round(8 * ex.scale), Math.round(8 * ex.scale));
    }

    // Particles
    for (const pt of this.particles) {
      ctx.globalAlpha = Math.max(0, 1 - pt.age / pt.life);
      ctx.fillStyle = pt.color;
      ctx.fillRect(Math.round(pt.x), Math.round(pt.y), pt.size, pt.size);
    }
    ctx.globalAlpha = 1;

    // Floating combat popups
    for (const ft of this.floatingTexts) {
      ctx.globalAlpha = Math.max(0, 1 - Math.pow(ft.age / ft.life, 2));
      ctx.font = ft.large ? 'bold 11px monospace' : 'bold 8px monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#080c10';
      ctx.fillText(ft.text, Math.round(ft.x) + 1, Math.round(ft.y) + 1);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, Math.round(ft.x), Math.round(ft.y));
      ctx.textAlign = 'start';
    }
    ctx.globalAlpha = 1;

    // Screen flash
    if (this.screenFlash > 0) {
      ctx.fillStyle = this.screenFlashColor;
      ctx.globalAlpha = this.screenFlash;
      ctx.fillRect(0, 0, this.w, this.h);
      ctx.globalAlpha = 1;
    }

    // Boss warning banner
    if (this.bossWarning > 0 && this.phase === 'playing') {
      const pulse = Math.sin(this.gameTime * 16) > 0;
      ctx.fillStyle = pulse ? 'rgba(217, 48, 37, 0.14)' : 'rgba(217, 48, 37, 0.04)';
      ctx.fillRect(0, 0, this.w, this.h);
      const cy = Math.round(this.h / 2 - 22);
      ctx.fillStyle = 'rgba(6, 10, 16, 0.92)';
      ctx.fillRect(18, cy, this.w - 36, 44);
      ctx.fillStyle = '#d94e39';
      ctx.fillRect(18, cy, this.w - 36, 2);
      ctx.fillRect(18, cy + 42, this.w - 36, 2);
      ctx.font = 'bold 8px monospace';
      ctx.fillStyle = '#ff6b4a';
      ctx.textAlign = 'center';
      ctx.fillText('WARNING · HOSTILE DREADNOUGHT', this.w / 2, cy + 16);
      ctx.font = 'bold 12px monospace';
      ctx.fillStyle = '#ffe8af';
      const label =
        this.pendingBossKind === 'valkyrie'
          ? 'VALKYRIE CORE'
          : this.pendingBossKind === 'leviathan'
            ? 'SOLAR LEVIATHAN'
            : 'IRON MAW';
      ctx.fillText(label, this.w / 2, cy + 33);
      ctx.textAlign = 'start';
    }

    // Minimal crisp in-canvas arcade HUD during play (no clutter!)
    if (this.phase === 'playing' || this.phase === 'paused') {
      this.drawHud(ctx);
    }

    // Optional CRT scanline polish
    if (this.saved.scanlines) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.14)';
      for (let y = 0; y < this.h; y += 3) {
        ctx.fillRect(0, y, this.w, 1);
      }
    }

    ctx.restore();
  }

  private drawHud(ctx: CanvasRenderingContext2D): void {
    // Score top-left
    ctx.fillStyle = '#dce7e5';
    ctx.font = 'bold 10px monospace';
    ctx.fillText(String(this.score).padStart(7, '0'), 18, 16);
    ctx.fillStyle = '#67a9a0';
    ctx.font = 'bold 7px monospace';
    ctx.fillText(`SEC ${String(this.sector).padStart(2, '0')}`, 18, 26);

    // Hull & Shield pips top-right
    const rightX = this.w - 18;
    const pipW = 6;
    const gap = 2;
    const totalW = this.player.maxHull * (pipW + gap) - gap;
    for (let i = 0; i < this.player.maxHull; i++) {
      const px = rightX - totalW + i * (pipW + gap);
      ctx.fillStyle = i < this.player.hull ? '#e0584a' : '#253336';
      ctx.fillRect(px, 9, pipW, 6);
      if (i < this.player.hull) {
        ctx.fillStyle = '#ffe0a3';
        ctx.fillRect(px + 1, 10, pipW - 2, 1);
      }
    }
    if (this.player.shield) {
      ctx.fillStyle = '#7be3d6';
      ctx.font = 'bold 6px monospace';
      ctx.textAlign = 'right';
      ctx.fillText('SHIELD', rightX, 25);
      ctx.textAlign = 'start';
    } else if (this.player.hull < this.player.maxHull) {
      ctx.fillStyle = '#182428';
      ctx.fillRect(rightX - 36, 19, 36, 3);
      ctx.fillStyle = '#67a9a0';
      ctx.fillRect(rightX - 36, 19, Math.round(36 * (this.player.regenTimer / 16)), 3);
    }

    // Bottom tiny charge gauges (Dash left, EMP right)
    const spec = SHIP_SPECS[this.shipId];
    const dashReady = 1 - Math.min(1, this.player.dashCooldown / spec.dashCooldown);
    ctx.fillStyle = 'rgba(8, 12, 16, 0.72)';
    ctx.fillRect(16, this.h - 11, 44, 5);
    ctx.fillStyle = dashReady >= 1 ? spec.accent : '#3b5759';
    ctx.fillRect(17, this.h - 10, Math.round(42 * dashReady), 3);

    // EMP bomb dots + charge bar
    const empX = this.w - 60;
    ctx.fillStyle = 'rgba(8, 12, 16, 0.72)';
    ctx.fillRect(empX, this.h - 11, 44, 5);
    ctx.fillStyle = this.player.bombs > 0 ? '#c48eff' : '#4a3d5a';
    ctx.fillRect(empX + 1, this.h - 10, Math.round(42 * this.player.empCharge), 3);
    for (let i = 0; i < MAX_BOMBS; i++) {
      ctx.fillStyle = i < this.player.bombs ? '#d4a6ff' : '#262030';
      ctx.fillRect(empX + 42 - (MAX_BOMBS - i) * 7, this.h - 17, 5, 4);
    }

    // Combo badge center-top (only when active & no boss bar colliding)
    if (this.combo > 1 && this.comboTimer > 0 && !this.boss) {
      const mul = this.getMultiplier();
      ctx.textAlign = 'center';
      ctx.font = 'bold 9px monospace';
      ctx.fillStyle = mul === 5 ? '#ffe878' : '#ffe4a3';
      ctx.fillText(`x${mul} · ${this.combo} HIT`, this.w / 2, 15);
      // Tiny combo decay bar
      const bw = 48;
      ctx.fillStyle = 'rgba(8, 12, 16, 0.7)';
      ctx.fillRect(this.w / 2 - bw / 2, 19, bw, 2);
      ctx.fillStyle = mul === 5 ? '#ffe878' : '#f09b45';
      ctx.fillRect(this.w / 2 - bw / 2, 19, Math.round(bw * (this.comboTimer / 2.8)), 2);
      ctx.textAlign = 'start';
    }
  }

  private emitSnapshot(): void {
    const spec = SHIP_SPECS[this.shipId];
    const biome = BIOMES[(this.sector - 1) % BIOMES.length];
    this.onSnapshot({
      phase: this.phase,
      score: this.score,
      bestScore: Math.max(this.saved.bestScore, this.score),
      sector: this.sector,
      sectorName: biome.name,
      hull: this.player.hull,
      maxHull: this.player.maxHull,
      shield: this.player.shield,
      weaponLevel: this.player.weaponLevel,
      drones: this.player.drones,
      missiles: this.player.missiles,
      bombs: this.player.bombs,
      maxBombs: MAX_BOMBS,
      empCharge: this.player.empCharge,
      dashCharge: 1 - Math.min(1, this.player.dashCooldown / spec.dashCooldown),
      combo: this.combo,
      maxCombo: this.maxCombo,
      multiplier: this.getMultiplier(),
      grazes: this.grazes,
      kills: this.kills,
      bossesDefeated: this.bossesDefeated,
      overdrive: this.overdriveTimer > 0,
      bossActive: !!this.boss,
      bossName: this.boss?.name ?? '',
      bossWarning: this.bossWarning > 0,
      shipId: this.shipId,
      difficulty: this.difficulty,
      isNewBest: this.isNewBest,
      highScores: this.saved.highScores,
      soundOn: this.saved.soundOn,
      musicOn: this.saved.musicOn,
      scanlines: this.saved.scanlines,
      autoFire: this.saved.autoFire,
    });
  }
}
