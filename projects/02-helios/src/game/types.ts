export type GamePhase = 'start' | 'playing' | 'paused' | 'over';

export type ShipId = 'vanguard' | 'interceptor' | 'ironclad';

export type DifficultyId = 'cadet' | 'pilot' | 'ace';

export type EnemyKind = 'interceptor' | 'striker' | 'gunship' | 'seeker' | 'beamship' | 'vault';

export type PickupKind = 'weapon' | 'drone' | 'hull' | 'shield' | 'bomb' | 'missile';

export type BossKind = 'ironmaw' | 'valkyrie' | 'leviathan';

export interface ShipSpec {
  id: ShipId;
  name: string;
  role: string;
  speed: number;
  fireRate: number;
  maxHull: number;
  dashCooldown: number;
  bulletDamage: number;
  bulletSpeed: number;
  accent: string;
  hullLight: string;
  hullMid: string;
  hullDark: string;
  engineColor: string;
  stats: {
    speed: number;
    fire: number;
    armor: number;
  };
}

export const SHIP_SPECS: Record<ShipId, ShipSpec> = {
  vanguard: {
    id: 'vanguard',
    name: 'VANGUARD',
    role: 'Balanced',
    speed: 170,
    fireRate: 0.135,
    maxHull: 4,
    dashCooldown: 2.2,
    bulletDamage: 1,
    bulletSpeed: 280,
    accent: '#67a9a0',
    hullLight: '#e3eeec',
    hullMid: '#91aeb2',
    hullDark: '#476168',
    engineColor: '#f09b45',
    stats: { speed: 4, fire: 4, armor: 3 },
  },
  interceptor: {
    id: 'interceptor',
    name: 'INTERCEPTOR',
    role: 'Rapid',
    speed: 205,
    fireRate: 0.095,
    maxHull: 3,
    dashCooldown: 1.5,
    bulletDamage: 0.9,
    bulletSpeed: 340,
    accent: '#f09b45',
    hullLight: '#fff0d6',
    hullMid: '#c69a68',
    hullDark: '#694734',
    engineColor: '#7be3d6',
    stats: { speed: 5, fire: 5, armor: 2 },
  },
  ironclad: {
    id: 'ironclad',
    name: 'IRONCLAD',
    role: 'Heavy',
    speed: 145,
    fireRate: 0.165,
    maxHull: 6,
    dashCooldown: 2.8,
    bulletDamage: 1.35,
    bulletSpeed: 250,
    accent: '#e06753',
    hullLight: '#e4dfd8',
    hullMid: '#8a827d',
    hullDark: '#484344',
    engineColor: '#ff7a4f',
    stats: { speed: 2, fire: 4, armor: 5 },
  },
};

export interface DifficultyConfig {
  id: DifficultyId;
  label: string;
  enemyHpMul: number;
  enemySpeedMul: number;
  enemyFireMul: number;
  spawnRateMul: number;
  scoreMul: number;
}

export const DIFFICULTY_CONFIGS: Record<DifficultyId, DifficultyConfig> = {
  cadet: {
    id: 'cadet',
    label: 'CADET',
    enemyHpMul: 0.85,
    enemySpeedMul: 0.84,
    enemyFireMul: 1.28,
    spawnRateMul: 1.18,
    scoreMul: 0.85,
  },
  pilot: {
    id: 'pilot',
    label: 'PILOT',
    enemyHpMul: 1,
    enemySpeedMul: 1,
    enemyFireMul: 1,
    spawnRateMul: 1,
    scoreMul: 1,
  },
  ace: {
    id: 'ace',
    label: 'ACE',
    enemyHpMul: 1.25,
    enemySpeedMul: 1.18,
    enemyFireMul: 0.78,
    spawnRateMul: 0.82,
    scoreMul: 1.4,
  },
};

export interface BiomePalette {
  id: string;
  name: string;
  bgTop: string;
  bgBot: string;
  nebulaA: string;
  nebulaB: string;
  wallDark: string;
  wallMid: string;
  wallTrim: string;
  panelBg: string;
  panelTop: string;
  panelBody: string;
  panelLightA: string;
  panelLightB: string;
  starPalette: string[];
}

export const BIOMES: BiomePalette[] = [
  {
    id: 'iron-corridor',
    name: 'IRON CORRIDOR',
    bgTop: '#050a12',
    bgBot: '#09111a',
    nebulaA: 'rgba(28, 72, 82, 0.28)',
    nebulaB: 'rgba(66, 32, 42, 0.16)',
    wallDark: '#0e181d',
    wallMid: '#1f373a',
    wallTrim: '#67a9a0',
    panelBg: '#101c22',
    panelTop: '#365453',
    panelBody: '#1a2f32',
    panelLightA: '#f09b45',
    panelLightB: '#67a9a0',
    starPalette: ['#4a6875', '#9ab8be', '#325160', '#cfe2e4'],
  },
  {
    id: 'ember-nebula',
    name: 'EMBER NEBULA',
    bgTop: '#0f0809',
    bgBot: '#180c0d',
    nebulaA: 'rgba(138, 48, 28, 0.26)',
    nebulaB: 'rgba(92, 54, 24, 0.18)',
    wallDark: '#1b1011',
    wallMid: '#3a201e',
    wallTrim: '#f09b45',
    panelBg: '#1d1213',
    panelTop: '#5e392d',
    panelBody: '#321c1a',
    panelLightA: '#ffca7a',
    panelLightB: '#e05842',
    starPalette: ['#7e5245', '#e4b389', '#5a3631', '#ffe3bd'],
  },
  {
    id: 'cobalt-drift',
    name: 'COBALT DRIFT',
    bgTop: '#060a18',
    bgBot: '#0b1429',
    nebulaA: 'rgba(34, 68, 128, 0.28)',
    nebulaB: 'rgba(42, 96, 114, 0.16)',
    wallDark: '#0d1527',
    wallMid: '#1f3354',
    wallTrim: '#7ec7e6',
    panelBg: '#101a2e',
    panelTop: '#3c5b85',
    panelBody: '#1c2c48',
    panelLightA: '#7ec7e6',
    panelLightB: '#95f0d9',
    starPalette: ['#4e6ea0', '#a9cdec', '#364d75', '#e0f2ff'],
  },
  {
    id: 'dead-sun',
    name: 'DEAD SUN',
    bgTop: '#0a090c',
    bgBot: '#16110e',
    nebulaA: 'rgba(148, 102, 28, 0.2)',
    nebulaB: 'rgba(92, 28, 36, 0.22)',
    wallDark: '#141214',
    wallMid: '#352e27',
    wallTrim: '#f2c16b',
    panelBg: '#181416',
    panelTop: '#5d4e39',
    panelBody: '#2b241f',
    panelLightA: '#ffe4a3',
    panelLightB: '#d94e39',
    starPalette: ['#6e614f', '#d7be91', '#4f4038', '#fff0cb'],
  },
];

export interface Bullet {
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  damage: number;
  pierce: number;
  homing: boolean;
  color: string;
  coreColor: string;
  kind: 'plasma' | 'needle' | 'flak' | 'missile' | 'drone';
  hitIds?: Set<number>;
}

export interface EnemyBullet {
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  color: string;
  core: string;
  grazed: boolean;
  kind: 'orb' | 'dart' | 'ring';
}

export interface Enemy {
  id: number;
  x: number;
  baseX: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  kind: EnemyKind;
  hp: number;
  maxHp: number;
  points: number;
  speed: number;
  phase: number;
  age: number;
  fireTimer: number;
  hitFlash: number;
  // Seeker telegraph
  state?: 'approach' | 'lock' | 'lunge' | 'charge' | 'fire';
  stateTimer?: number;
  targetX?: number;
  targetY?: number;
  beamActive?: boolean;
  beamAlpha?: number;
  smokeTimer?: number;
}

export interface BossTurret {
  id: string;
  ox: number;
  oy: number;
  w: number;
  h: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  hitFlash: number;
  fireTimer: number;
}

export interface Boss {
  kind: BossKind;
  name: string;
  level: number;
  x: number;
  y: number;
  w: number;
  h: number;
  hp: number;
  maxHp: number;
  phase: 1 | 2 | 3;
  age: number;
  fireTimer: number;
  altTimer: number;
  hitFlash: number;
  entering: boolean;
  dying: boolean;
  deathTimer: number;
  deathBurstTimer: number;
  turrets: BossTurret[];
  beamState: 'idle' | 'warn' | 'fire';
  beamTimer: number;
  beamOffsets: number[];
  patternIndex: number;
}

export interface Pickup {
  x: number;
  y: number;
  w: number;
  h: number;
  vy: number;
  phase: number;
  kind: PickupKind;
  life: number;
}

export interface Gem {
  x: number;
  y: number;
  vx: number;
  vy: number;
  value: number;
  color: string;
  size: number;
  life: number;
  magnetized: boolean;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  size: number;
  color: string;
  drag: number;
  gravity?: number;
}

export interface Shockwave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  age: number;
  life: number;
  color: string;
  lineWidth: number;
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  age: number;
  life: number;
  large?: boolean;
}

export interface Afterimage {
  x: number;
  y: number;
  bank: number;
  alpha: number;
  color: string;
}

export interface Explosion {
  x: number;
  y: number;
  age: number;
  life: number;
  scale: number;
}

export interface Star {
  x: number;
  y: number;
  speed: number;
  size: number;
  shade: number;
  layer: number;
}

export interface SidePanel {
  y: number;
  side: 'left' | 'right';
  variant: number;
}

export interface WreckProp {
  x: number;
  y: number;
  w: number;
  h: number;
  speed: number;
  kind: 'asteroid' | 'truss' | 'solar';
  shade: number;
}

export interface HighScoreEntry {
  score: number;
  sector: number;
  kills: number;
  maxCombo: number;
  ship: ShipId;
  difficulty: DifficultyId;
  date: string;
}

export interface SavedData {
  highScores: HighScoreEntry[];
  bestScore: number;
  bestSector: number;
  totalKills: number;
  bossesDefeated: number;
  selectedShip: ShipId;
  difficulty: DifficultyId;
  soundOn: boolean;
  musicOn: boolean;
  scanlines: boolean;
  autoFire: boolean;
}

export interface GameSnapshot {
  phase: GamePhase;
  score: number;
  bestScore: number;
  sector: number;
  sectorName: string;
  hull: number;
  maxHull: number;
  shield: boolean;
  weaponLevel: number;
  drones: number;
  missiles: boolean;
  bombs: number;
  maxBombs: number;
  empCharge: number; // 0..1
  dashCharge: number; // 0..1
  combo: number;
  maxCombo: number;
  multiplier: number;
  grazes: number;
  kills: number;
  bossesDefeated: number;
  overdrive: boolean;
  bossActive: boolean;
  bossName: string;
  bossWarning: boolean;
  shipId: ShipId;
  difficulty: DifficultyId;
  isNewBest: boolean;
  highScores: HighScoreEntry[];
  soundOn: boolean;
  musicOn: boolean;
  scanlines: boolean;
  autoFire: boolean;
}
