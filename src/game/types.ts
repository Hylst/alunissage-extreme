export interface Point { x: number; y: number; }

export type GameMode = 'simple' | 'complet';

export interface Lander {
  x: number; y: number; vx: number; vy: number;
  rotation: number; angularVel: number;
  fuel: number; maxFuel: number;
  alive: boolean; landed: boolean;
  width: number; height: number;
}

export interface LandingPad {
  startIdx: number; endIdx: number;
  x: number; y: number; width: number; level: number;
}

export interface Asteroid {
  x: number; y: number; vx: number; vy: number;
  radius: number; vertices: Point[]; rotation: number; rotSpeed: number;
}

export interface GravityZone {
  x: number; y: number; width: number; height: number; phase: number;
}

export interface SolarWind {
  strength: number; direction: number;
  timer: number; changeInterval: number;
}

export interface Particle {
  x: number; y: number; vx: number; vy: number;
  life: number; maxLife: number;
  color: string; size: number; gravity?: number;
}

export interface Star {
  x: number; y: number; z: number;
  size: number; brightness: number; twinkleSpeed: number;
}

export interface Nebula {
  x: number; y: number; radius: number;
  color1: string; color2: string; alpha: number;
}

export interface Crater { x: number; y: number; r: number; }

export interface LevelConfig {
  name: string;
  description: string;
  gravity: number;
  numPads: number;
  asteroidFreq: number;
  maxAsteroids: number;
  asteroidSpeed: number;
  windMaxStrength: number;
  windChangeInterval: number;
  numGravityZones: number;
  fuelAmount: number;
  safeVY: number;
  safeVX: number;
  safeRot: number;
  bgSpeed: number;
  craters: number;
}

export type GameState = 'menu' | 'modeSelect' | 'playing' | 'gameover' | 'win';

export interface GameStats {
  score: number; level: number; highScore: number; lives: number;
}
