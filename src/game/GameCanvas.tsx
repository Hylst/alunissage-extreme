import React, { useEffect, useRef, useCallback, useState } from 'react';
import { Lander, LandingPad, Asteroid, GravityZone, SolarWind, Particle, Star, Nebula, Crater, GameState, GameStats, Point, LevelConfig, GameMode } from './types';
import { startMusic, stopMusic, playThrust, playLand, playCrash, playExplosion, playSelect, playWind, playWarning, toggleMute } from './audio';

const LEVELS: LevelConfig[] = [
  { name: "Mer de la Tranquillité", description: "Apprentissage : aucun danger",        gravity: 0.011, numPads: 4, asteroidFreq: 0,   maxAsteroids: 0, asteroidSpeed: 0,   windMaxStrength: 0,     windChangeInterval: 9999, numGravityZones: 0, fuelAmount: 100, safeVY: 2.5, safeVX: 1.8, safeRot: 0.45, bgSpeed: 0.05, craters: 4 },
  { name: "Sinus Medii",            description: "Gravité très douce",                   gravity: 0.016, numPads: 3, asteroidFreq: 0,   maxAsteroids: 0, asteroidSpeed: 0,   windMaxStrength: 0.003, windChangeInterval: 9999, numGravityZones: 0, fuelAmount: 100, safeVY: 2.2, safeVX: 1.5, safeRot: 0.38, bgSpeed: 0.08, craters: 5 },
  { name: "Océan des Tempêtes",     description: "Léger vent solaire",                   gravity: 0.021, numPads: 3, asteroidFreq: 0,   maxAsteroids: 0, asteroidSpeed: 0,   windMaxStrength: 0.01,  windChangeInterval: 800,  numGravityZones: 0, fuelAmount: 95,  safeVY: 2.0, safeVX: 1.3, safeRot: 0.34, bgSpeed: 0.13, craters: 6 },
  { name: "Mare Imbrium",           description: "Premiers astéroïdes",                  gravity: 0.026, numPads: 3, asteroidFreq: 320, maxAsteroids: 2, asteroidSpeed: 0.45,windMaxStrength: 0.016, windChangeInterval: 650,  numGravityZones: 0, fuelAmount: 90,  safeVY: 1.8, safeVX: 1.1, safeRot: 0.30, bgSpeed: 0.18, craters: 6 },
  { name: "Cratère Tycho",          description: "Zones de gravité inversée",            gravity: 0.030, numPads: 2, asteroidFreq: 220, maxAsteroids: 3, asteroidSpeed: 0.6,  windMaxStrength: 0.025, windChangeInterval: 520,  numGravityZones: 1, fuelAmount: 85,  safeVY: 1.5, safeVX: 0.9,  safeRot: 0.26, bgSpeed: 0.24, craters: 7 },
  { name: "Face Cachée",            description: "Conditions hostiles",                  gravity: 0.035, numPads: 2, asteroidFreq: 160, maxAsteroids: 4, asteroidSpeed: 0.8,  windMaxStrength: 0.035, windChangeInterval: 400,  numGravityZones: 2, fuelAmount: 78,  safeVY: 1.2, safeVX: 0.7,  safeRot: 0.22, bgSpeed: 0.32, craters: 7 },
  { name: "Pôle Sud Lunaire",       description: "Difficulté extrême",                   gravity: 0.041, numPads: 1, asteroidFreq: 120, maxAsteroids: 5, asteroidSpeed: 1.0,  windMaxStrength: 0.05,  windChangeInterval: 300,  numGravityZones: 3, fuelAmount: 65,  safeVY: 1.0, safeVX: 0.55, safeRot: 0.18, bgSpeed: 0.42, craters: 8 },
];

const getLevel = (lvl: number): LevelConfig => LEVELS[Math.min(lvl - 1, LEVELS.length - 1)];

const THRUST_SIMPLE = 0.078;
const THRUST_COMPLET = 0.092;
const MAX_VEL = 6.5;
const FUEL_SIMPLE = 0.07;
const FUEL_COMPLET = 0.10;
const THRUST_SFX_COOLDOWN = 8;

interface TouchControl { left: boolean; right: boolean; thrust: boolean; }

const GameCanvas: React.FC<{
  gameState: GameState; onStateChange: (s: GameState) => void;
  stats: GameStats; onStatsUpdate: (s: GameStats) => void;
  mode: GameMode;
}> = ({ gameState, onStateChange, stats, onStatsUpdate, mode }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const keysRef = useRef(new Set<string>());
  const touchRef = useRef<TouchControl>({ left: false, right: false, thrust: false });
  const animRef = useRef(0);
  const tRef = useRef(0);
  const modeRef = useRef<GameMode>(mode);
  const [showControls, setShowControls] = useState(false);
  const [isM, setIsM] = useState(false);

  const landerRef = useRef<Lander>(makeLander(400, 80));
  const terrainRef = useRef<Point[]>([]);
  const padsRef = useRef<LandingPad[]>([]);
  const asteroidsRef = useRef<Asteroid[]>([]);
  const gzRef = useRef<GravityZone[]>([]);
  const swRef = useRef<SolarWind>({ strength: 0, direction: 1, timer: 0, changeInterval: 500 });
  const partsRef = useRef<Particle[]>([]);
  const starsRef = useRef<Star[]>([]);
  const nebulasRef = useRef<Nebula[]>([]);
  const cratersRef = useRef<Crater[]>([]);
  const debrisRef = useRef<{ x: number; y: number; r: number; alpha: number }[]>([]);
  const ambPartsRef = useRef<{ x: number; y: number; vx: number; vy: number; size: number; alpha: number }[]>([]);
  const trailRef = useRef<Point[]>([]);
  const lvlRef = useRef(stats.level);
  const sfxTimerRef = useRef(0);
  const screenShakeRef = useRef({ x: 0, y: 0, intensity: 0 });
  const audioStartedRef = useRef(false);
  const flashRef = useRef(0);
  const shockRingRef = useRef<{ x: number; y: number; r: number; max: number; life: number }[]>([]);
  const landingCelebrationRef = useRef<{ time: number; x: number; y: number; active: boolean }>({ time: 0, x: 0, y: 0, active: false });

  useEffect(() => { modeRef.current = mode; }, [mode]);

  function makeLander(x: number, y: number, fuel = 100): Lander {
    return { x, y, vx: 0, vy: 0, rotation: 0, angularVel: 0, fuel, maxFuel: fuel, alive: true, landed: false, width: 26, height: 34 };
  }

  function resize() {
    const c = canvasRef.current;
    if (c) { c.width = window.innerWidth; c.height = window.innerHeight; }
  }

  function genTerrain() {
    const W = window.innerWidth, H = window.innerHeight;
    const terrain: Point[] = [];
    const segs = 300;
    const baseY = H * 0.78;
    for (let i = 0; i <= segs; i++) {
      const x = (i / segs) * (W + 100) - 50;
      const n = Math.sin(i*0.032)*26 + Math.sin(i*0.09)*14 + Math.sin(i*0.24)*7 + Math.sin(i*0.5)*3;
      terrain.push({ x, y: baseY + n });
    }
    const pads: LandingPad[] = [];
    const pw = [180, 150, 120, 95, 70];
    const used: [number,number][] = [];
    const lvl = getLevel(lvlRef.current);
    for (let p = 0; p < lvl.numPads; p++) {
      let att = 0;
      while (att < 150) {
        const idx = Math.floor(Math.random() * (segs - 30)) + 12;
        const lev = p === 0 ? 1 : Math.min(p, 4);
        const pws = pw[lev - 1] || 90;
        const sc = Math.max(Math.floor(pws / ((W+100)/segs)), 5);
        const clash = used.some(([s,e]) => idx < e + 18 && idx + sc > s - 18);
        if (!clash && idx + sc < segs - 14) {
          const py = terrain[idx].y;
          for (let s = 0; s <= sc && idx+s < terrain.length; s++) terrain[idx+s].y = py;
          used.push([idx, idx+sc]);
          pads.push({ startIdx: idx, endIdx: idx+sc, x: terrain[idx].x, y: py, width: pws, level: lev });
          break;
        }
        att++;
      }
    }
    return { terrain, pads };
  }

  function genCraters(): Crater[] {
    const W = window.innerWidth;
    const lvl = getLevel(lvlRef.current);
    const c: Crater[] = [];
    for (let i = 0; i < lvl.craters; i++) c.push({ x: Math.random() * W, y: 0, r: 5 + Math.random() * 16 });
    return c;
  }

  function genDebris() {
    const terrain = terrainRef.current;
    const debris: typeof debrisRef.current = [];
    for (let i = 0; i < 50; i++) {
      const idx = Math.floor(Math.random() * terrain.length);
      const dx = (Math.random() - 0.5) * 18;
      const dy = Math.random() * 12 + 2;
      debris.push({ x: terrain[idx].x + dx, y: terrain[idx].y + dy, r: 0.8 + Math.random() * 3, alpha: Math.random() * 0.5 + 0.15 });
    }
    return debris;
  }

  function genStars() {
    const W = window.innerWidth, H = window.innerHeight;
    const s: Star[] = [];
    for (let i = 0; i < 240; i++) {
      s.push({ x: Math.random()*W, y: Math.random()*H, z: Math.random()*3+0.4, size: Math.random()*2.2+0.2, brightness: Math.random()*0.5+0.5, twinkleSpeed: Math.random()*0.04+0.005 });
    }
    return s;
  }

  function genNebulas() {
    const W = window.innerWidth, H = window.innerHeight;
    const n: Nebula[] = [];
    const palettes = [
      ['#1a0033','#330066'], ['#001a33','#003366'], ['#330011','#660022'],
      ['#003322','#006644'], ['#220033','#440066'], ['#1a1a00','#333300']
    ];
    for (let i = 0; i < (3 + Math.random()*2|0); i++) {
      const pal = palettes[Math.floor(Math.random()*palettes.length)];
      n.push({ x: Math.random()*W, y: Math.random()*H*0.55, radius: 150+Math.random()*240, color1: pal[0], color2: pal[1], alpha: 0.06+Math.random()*0.05 });
    }
    return n;
  }

  function spawnAsteroid(): Asteroid {
    const W = window.innerWidth, H = window.innerHeight;
    const lvl = getLevel(lvlRef.current);
    const sp = lvl.asteroidSpeed;
    const side = Math.floor(Math.random()*4);
    let x: number, y: number, vx: number, vy: number;
    if (side===0) { x=-40; y=Math.random()*H*0.45; vx=(Math.random()*0.5+0.35)*sp; vy=(Math.random()-0.5)*0.25*sp; }
    else if (side===1) { x=W+40; y=Math.random()*H*0.45; vx=-(Math.random()*0.5+0.35)*sp; vy=(Math.random()-0.5)*0.25*sp; }
    else if (side===2) { x=Math.random()*W; y=-40; vx=(Math.random()-0.5)*0.15*sp; vy=(Math.random()*0.4+0.2)*sp; }
    else { x=Math.random()*W; y=H*0.5; vx=(Math.random()-0.5)*0.15*sp; vy=-(Math.random()*0.35+0.2)*sp; }
    const r = Math.random()*14+7;
    const nv = Math.floor(Math.random()*5)+7;
    const verts: Point[] = [];
    for (let i=0;i<nv;i++){const a=(i/nv)*Math.PI*2;const rr=r*(0.6+Math.random()*0.4);verts.push({x:Math.cos(a)*rr,y:Math.sin(a)*rr});}
    return { x, y, vx, vy, radius: r, vertices: verts, rotation: 0, rotSpeed: (Math.random()-0.5)*0.035 };
  }

  function genGZ(): GravityZone[] {
    const W = window.innerWidth, H = window.innerHeight;
    const lvl = getLevel(lvlRef.current);
    const z: GravityZone[] = [];
    for (let i = 0; i < lvl.numGravityZones; i++) {
      z.push({ x: 130+Math.random()*(W-360), y: 100+Math.random()*(H*0.3), width: 85+Math.random()*65, height: 60+Math.random()*45, phase: Math.random()*Math.PI*2 });
    }
    return z;
  }

  function genAmbParts() {
    const W = window.innerWidth, H = window.innerHeight;
    const p: typeof ambPartsRef.current = [];
    for (let i = 0; i < 35; i++) p.push({ x: Math.random()*W, y: Math.random()*H, vx: (Math.random()-0.5)*0.12, vy: (Math.random()-0.5)*0.08, size: Math.random()*1.5+0.3, alpha: Math.random()*0.12+0.04 });
    return p;
  }

  function addThrustParts(l: Lander) {
    const s=Math.sin(l.rotation), c=Math.cos(l.rotation);
    const ex=l.x-s*(l.height/2+6), ey=l.y+c*(l.height/2+6);
    for (let i=0;i<3;i++){
      partsRef.current.push({
        x:ex+(Math.random()-0.5)*6, y:ey+(Math.random()-0.5)*6,
        vx:-s*(1.5+Math.random()*2.5)+(Math.random()-0.5)*0.3,
        vy:c*(1.5+Math.random()*2.5)+(Math.random()-0.5)*0.3,
        life:1, maxLife:1, gravity:0, color:Math.random()>0.4?'#ff6600':'#ffcc00', size:Math.random()*3+1.2
      });
    }
  }

  function addRcsParts(l: Lander, dir: -1|1) {
    const c=Math.cos(l.rotation), s=Math.sin(l.rotation);
    // Side position: (dir>0 ? -1 : 1) gives left side for right key (clockwise)
    const sign = dir > 0 ? -1 : 1;
    const nx = l.x + sign * (l.width/2) * c;
    const ny = l.y + sign * (l.width/2) * s;
    for (let i=0;i<2;i++){
      partsRef.current.push({
        x:nx+(Math.random()-0.5)*3, y:ny+(Math.random()-0.5)*3,
        vx:(dir>0?-1:1)*(0.6+Math.random()*0.8)+(Math.random()-0.5)*0.2,
        vy:(Math.random()-0.5)*0.5,
        life:0.55, maxLife:0.55, gravity:0, color:'#88ddff', size:1+Math.random()*0.8
      });
    }
  }

  function addBoom(x:number,y:number,count=50){
    const cols=['#ff3300','#ff6600','#ffaa00','#ffffff','#00ffff','#ff00ff'];
    for(let i=0;i<count;i++){const a=Math.random()*Math.PI*2,sp=Math.random()*4.5+0.5;partsRef.current.push({x,y,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp,life:1,maxLife:1,color:cols[Math.floor(Math.random()*cols.length)],size:Math.random()*4+1,gravity:0.02});}
  }

  function addShockwave(x:number,y:number){
    for(let i=0;i<36;i++){const a=(i/36)*Math.PI*2,sp=3.5;partsRef.current.push({x,y,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp,life:0.8,maxLife:0.8,color:'#ffffff',size:2.5,gravity:0});}
    shockRingRef.current.push({x,y,r:5,max:90,life:1});
  }

  function addLandingDust(x:number,y:number){
    for(let i=0;i<30;i++){const dir=Math.random()>0.5?1:-1,sp=Math.random()*3+0.5;partsRef.current.push({x,y,vx:dir*sp,vy:-Math.random()*2,life:1,maxLife:1,color:'#aabbcc',size:Math.random()*2.5+1,gravity:0.05});}
  }

  function addRing(x:number,y:number){
    for(let i=0;i<36;i++){const a=(i/36)*Math.PI*2,sp=2+Math.random()*2.5;partsRef.current.push({x,y,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp,life:1,maxLife:1,color:'#00ffff',size:2.5,gravity:0});}
    for(let i=0;i<28;i++){const a=Math.random()*Math.PI*2,sp=1+Math.random()*3;partsRef.current.push({x,y,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp-1.5,life:1,maxLife:1,color:'#00ff88',size:1.5,gravity:0.01});}
    for(let i=0;i<14;i++){const a=Math.random()*Math.PI*2,sp=Math.random();partsRef.current.push({x,y,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp,life:1,maxLife:1,color:'#ffffff',size:3.5,gravity:0});}
  }

  function resetGame() {
    const W = window.innerWidth;
    const lvl = getLevel(stats.level);
    lvlRef.current = stats.level;
    const { terrain, pads } = genTerrain();
    terrainRef.current = terrain; padsRef.current = pads;
    cratersRef.current = genCraters();
    debrisRef.current = genDebris();
    landerRef.current = makeLander(W/2, 70, lvl.fuelAmount);
    asteroidsRef.current = []; partsRef.current = []; trailRef.current = []; shockRingRef.current = [];
    swRef.current = { strength:0, direction: Math.random()>0.5?1:-1, timer:0, changeInterval: lvl.windChangeInterval };
    gzRef.current = genGZ();
    screenShakeRef.current = { x:0, y:0, intensity:0 };
    flashRef.current = 0;
    landingCelebrationRef.current = { time:0, x:0, y:0, active:false };
    if (!starsRef.current.length) starsRef.current = genStars();
    nebulasRef.current = genNebulas();
    if (!ambPartsRef.current.length) ambPartsRef.current = genAmbParts();
    if (!audioStartedRef.current) { audioStartedRef.current=true; startMusic(); }
  }

  const getAlt = useCallback((l: Lander, t: Point[]): number => {
    for (let i=0;i<t.length-1;i++){ if (l.x>=t[i].x&&l.x<=t[i+1].x){const f=(l.x-t[i].x)/(t[i+1].x-t[i].x);return Math.max(0,t[i].y*(1-f)+t[i+1].y*f-l.y-l.height/2);} }
    return 999;
  }, []);

  const inGZ = useCallback((l: Lander) => gzRef.current.some(z => l.x>z.x&&l.x<z.x+z.width&&l.y>z.y&&l.y<z.y+z.height), []);

  const checkTerrain = useCallback((l: Lander, t: Point[], pads: LandingPad[]): { hit: boolean; pad: LandingPad|null } => {
    const bot=l.y+l.height/2;
    for (let i=0;i<t.length-1;i++){ if (l.x>=t[i].x&&l.x<=t[i+1].x){const f=(l.x-t[i].x)/(t[i+1].x-t[i].x);const ty=t[i].y*(1-f)+t[i+1].y*f;
      if (bot>=ty-4){for(const p of pads){if (l.x>=t[p.startIdx].x&&l.x<=t[p.endIdx].x&&Math.abs(bot-ty)<10)return{hit:true,pad:p};} return{hit:true,pad:null};} break;}}
    return{hit:false,pad:null};
  }, []);

  const checkAst = useCallback((l: Lander): Asteroid|null => {
    for (const a of asteroidsRef.current){const dx=l.x-a.x,dy=l.y-a.y;if(Math.sqrt(dx*dx+dy*dy)<a.radius+Math.max(l.width,l.height)/3.5)return a;}
    return null;
  }, []);

  const loop = useCallback(() => {
    const canvas = canvasRef.current; if (!canvas) return;
    const ctx = canvas.getContext('2d'); if (!ctx) return;
    const W=canvas.width, H=canvas.height;
    const keys=keysRef.current, touch=touchRef.current;
    tRef.current++; const t=tRef.current;
    const lvl=getLevel(lvlRef.current);
    const m=modeRef.current;
    const isSimple=m==='simple';

    if (gameState==='playing') {
      const l=landerRef.current;
      const sw=swRef.current;

      if (l.alive&&!l.landed) {
        const la=keys.has('ArrowLeft')||keys.has('a')||keys.has('A')||touch.left;
        const ra=keys.has('ArrowRight')||keys.has('d')||keys.has('D')||touch.right;
        const ta=keys.has('ArrowUp')||keys.has('w')||keys.has('W')||keys.has(' ')||touch.thrust;

        if (isSimple) {
          if (la){l.angularVel-=0.004;addRcsParts(l,-1);} if (ra){l.angularVel+=0.004;addRcsParts(l,1);}
          l.angularVel*=0.87; l.rotation+=l.angularVel;
          if (!la&&!ra){l.rotation*=0.91;l.angularVel*=0.72;} // auto-level
          const maxR=Math.PI/4.2; if(l.rotation>maxR){l.rotation=maxR;l.angularVel=0;} if(l.rotation<-maxR){l.rotation=-maxR;l.angularVel=0;}
          const inv=inGZ(l); l.vy+=lvl.gravity*(inv?-1.25:1); l.vx+=sw.strength*sw.direction;
          if (ta&&l.fuel>0){ l.vy-=THRUST_SIMPLE; l.vx+=Math.sin(l.rotation)*THRUST_SIMPLE*0.55; l.fuel=Math.max(0,l.fuel-FUEL_SIMPLE);
            addThrustParts(l); sfxTimerRef.current++; if(sfxTimerRef.current%THRUST_SFX_COOLDOWN===0)playThrust(); }
        } else {
          if (la){l.angularVel-=0.003;addRcsParts(l,-1);} if (ra){l.angularVel+=0.003;addRcsParts(l,1);}
          l.angularVel*=0.93; l.rotation+=l.angularVel;
          const inv=inGZ(l); l.vy+=lvl.gravity*(inv?-1.25:1); l.vx+=sw.strength*sw.direction;
          if (ta&&l.fuel>0){ l.vx+=Math.sin(l.rotation)*THRUST_COMPLET; l.vy-=Math.cos(l.rotation)*THRUST_COMPLET; l.fuel=Math.max(0,l.fuel-FUEL_COMPLET);
            addThrustParts(l); sfxTimerRef.current++; if(sfxTimerRef.current%THRUST_SFX_COOLDOWN===0)playThrust(); }
        }

        if (t%3===0){trailRef.current.push({x:l.x,y:l.y});if(trailRef.current.length>45)trailRef.current.shift();}
        const spd=Math.sqrt(l.vx*l.vx+l.vy*l.vy); if(spd>MAX_VEL){l.vx=l.vx/spd*MAX_VEL;l.vy=l.vy/spd*MAX_VEL;}

        const SUBSTEPS=4; let crashed=false;
        for (let s=0;s<SUBSTEPS&&!crashed;s++){
          l.x+=l.vx/SUBSTEPS; l.y+=l.vy/SUBSTEPS;
          const {hit,pad}=checkTerrain(l,terrainRef.current,padsRef.current);
          if (hit) {
            if (pad) {
              const sv=Math.abs(l.vy)<lvl.safeVY, sx=Math.abs(l.vx)<lvl.safeVX, sr=Math.abs(l.rotation)<lvl.safeRot;
              if (sv&&sx&&sr) {
                l.landed=true; l.vx=0;l.vy=0;l.angularVel=0;l.rotation=0;
                l.y=pad.y-l.height/2-1;
                const bonus=pad.level*150+Math.floor(l.fuel)+(isSimple?0:250);
                const ns=stats.score+bonus, nh=Math.max(ns,stats.highScore);
                playLand(); addRing(l.x,l.y); addLandingDust(l.x,pad.y);
                landingCelebrationRef.current={time:90,x:l.x,y:pad.y,active:true};
                flashRef.current=0.5;
                onStatsUpdate({score:ns,level:stats.level+1,highScore:nh,lives:stats.lives});
                setTimeout(()=>onStateChange('win'),1000);
              } else {
                l.alive=false; trailRef.current=[];
                screenShakeRef.current={x:0,y:0,intensity:12}; flashRef.current=0.6;
                addBoom(l.x,l.y,60); addShockwave(l.x,l.y); playCrash();
                setTimeout(()=>onStateChange('gameover'),1500);
              }
            } else {
              l.alive=false; trailRef.current=[];
              screenShakeRef.current={x:0,y:0,intensity:15}; flashRef.current=0.6;
              addBoom(l.x,l.y,60); addShockwave(l.x,l.y); playCrash();
              setTimeout(()=>onStateChange('gameover'),1500);
            }
            crashed=true; continue;
          }
          const ha=checkAst(l);
          if (ha){ l.alive=false; trailRef.current=[];
            screenShakeRef.current={x:0,y:0,intensity:18}; flashRef.current=0.5;
            addBoom(l.x,l.y,50);addBoom(ha.x,ha.y,30);addShockwave(l.x,l.y); playExplosion();
            setTimeout(()=>onStateChange('gameover'),1500); crashed=true; }
        }

        if (!crashed&&(l.x<-80||l.x>W+80||l.y<-300)){ l.alive=false; trailRef.current=[];
          screenShakeRef.current={x:0,y:0,intensity:10}; addBoom(Math.max(0,Math.min(W,l.x)),Math.max(0,Math.min(H,l.y)),40); playCrash();
          setTimeout(()=>onStateChange('gameover'),1500); }

        sw.timer++; if (sw.timer>=sw.changeInterval){ sw.timer=0; sw.direction=Math.random()>0.5?1:-1; sw.strength=(Math.random()*lvl.windMaxStrength*0.8+lvl.windMaxStrength*0.2); if(sw.strength>0.012)playWind(); }
        if (lvl.asteroidFreq>0&&t%lvl.asteroidFreq===0&&asteroidsRef.current.length<lvl.maxAsteroids)asteroidsRef.current.push(spawnAsteroid());
        asteroidsRef.current=asteroidsRef.current.filter(a=>{a.x+=a.vx;a.y+=a.vy;a.rotation+=a.rotSpeed;return a.x>-100&&a.x<W+100&&a.y>-100&&a.y<H+100;});
        if (l.fuel<15&&l.fuel>0&&t%60===0)playWarning();
      }

      partsRef.current=partsRef.current.filter(p=>{p.x+=p.vx;p.y+=p.vy;p.vy+=p.gravity||0;p.life-=0.018;return p.life>0;});
      shockRingRef.current=shockRingRef.current.filter(r=>{r.r+=(r.max-r.r)*0.15;r.life-=0.04;return r.life>0;});

      const ss=screenShakeRef.current; if(ss.intensity>0){ss.x=(Math.random()-0.5)*ss.intensity;ss.y=(Math.random()-0.5)*ss.intensity;ss.intensity*=0.9;if(ss.intensity<0.5){ss.intensity=0;ss.x=0;ss.y=0;}}
      if (flashRef.current>0) flashRef.current*=0.88;
      if (landingCelebrationRef.current.active) landingCelebrationRef.current.time--; if (landingCelebrationRef.current.time<=0) landingCelebrationRef.current.active=false;
    }

    // ─── DRAW ───
    ctx.save();
    ctx.translate(screenShakeRef.current.x, screenShakeRef.current.y);
    ctx.clearRect(-30,-30,W+60,H+60);

    const bg=ctx.createLinearGradient(0,0,0,H); bg.addColorStop(0,'#02020a');bg.addColorStop(0.45,'#050518');bg.addColorStop(1,'#0b0b2e');
    ctx.fillStyle=bg; ctx.fillRect(-30,-30,W+60,H+60);

    drawPlanet(ctx,W,H,t);

    nebulasRef.current.forEach(n=>{const g=ctx.createRadialGradient(n.x,n.y,0,n.x,n.y,n.radius);g.addColorStop(0,n.color2);g.addColorStop(1,'transparent');ctx.fillStyle=g;ctx.globalAlpha=n.alpha;ctx.fillRect(n.x-n.radius,n.y-n.radius,n.radius*2,n.radius*2);ctx.globalAlpha=1;});

    ambPartsRef.current.forEach(p=>{p.x+=p.vx;p.y+=p.vy;if(p.x<0)p.x=W;if(p.x>W)p.x=0;if(p.y<0)p.y=H;if(p.y>H)p.y=0;ctx.fillStyle=`rgba(100,180,255,${(Math.sin(t*0.02+p.x*0.01)*0.03+p.alpha)})`;ctx.beginPath();ctx.arc(p.x,p.y,p.size,0,Math.PI*2);ctx.fill();});

    starsRef.current.forEach(s=>{const tw=Math.sin(t*s.twinkleSpeed)*0.3+s.brightness;const px=(s.x+t*lvl.bgSpeed*s.z*0.05)%W;ctx.fillStyle=`rgba(255,255,255,${tw})`;ctx.fillRect(px,s.y,s.size,s.size);if(s.size>1.5){ctx.fillStyle=`rgba(180,200,255,${tw*0.10})`;ctx.fillRect(px-s.size*2,s.y-s.size*2,s.size*5,s.size*5);}});

    gzRef.current.forEach(z=>{const flash=Math.sin(t*0.07+z.phase)*0.3+0.4;ctx.save();ctx.strokeStyle=`rgba(255,0,255,${flash})`;ctx.shadowColor='#ff00ff';ctx.shadowBlur=15;ctx.lineWidth=1.5;ctx.setLineDash([5,5]);ctx.strokeRect(z.x,z.y,z.width,z.height);ctx.setLineDash([]);ctx.fillStyle=`rgba(255,0,255,${flash*0.04})`;ctx.fillRect(z.x,z.y,z.width,z.height);ctx.strokeStyle=`rgba(255,0,255,${flash*0.12})`;ctx.lineWidth=0.5;for(let gx=z.x;gx<z.x+z.width;gx+=15){ctx.beginPath();ctx.moveTo(gx,z.y);ctx.lineTo(gx,z.y+z.height);ctx.stroke();}for(let gy=z.y;gy<z.y+z.height;gy+=15){ctx.beginPath();ctx.moveTo(z.x,gy);ctx.lineTo(z.x+z.width,gy);ctx.stroke();}ctx.font='bold 9px monospace';ctx.fillStyle=`rgba(255,0,255,${flash})`;ctx.textAlign='center';ctx.shadowBlur=8;ctx.fillText('▲ GRAVITÉ INVERSÉE ▲',z.x+z.width/2,z.y-6);ctx.restore();});

    const terrain=terrainRef.current, pads=padsRef.current;
    if (terrain.length>1){
      ctx.save();
      ctx.beginPath();ctx.moveTo(terrain[0].x,terrain[0].y);for(let i=1;i<terrain.length;i++)ctx.lineTo(terrain[i].x,terrain[i].y);
      ctx.lineTo(terrain[terrain.length-1].x,H+50);ctx.lineTo(terrain[0].x,H+50);ctx.closePath();
      const minY=terrain.reduce((m,p)=>Math.min(m,p.y),H);
      const tg=ctx.createLinearGradient(0,minY,0,H);tg.addColorStop(0,'rgba(0,45,75,0.4)');tg.addColorStop(1,'rgba(0,12,35,0.7)');
      ctx.fillStyle=tg;ctx.fill();
      ctx.shadowColor='#00ccff';ctx.shadowBlur=8;ctx.strokeStyle='#22bbee';ctx.lineWidth=2.5;ctx.stroke();
      // Surface detail dots
      ctx.shadowBlur=0;
      for(let i=0;i<terrain.length;i+=4){ctx.fillStyle=`rgba(0,200,240,${0.1+Math.random()*0.1})`;ctx.fillRect(terrain[i].x-1,terrain[i].y-1,2,2);}
      // Craters
      ctx.shadowBlur=0;
      cratersRef.current.forEach(cr=>{let cy=H*0.78;for(let i=0;i<terrain.length-1;i++){if(cr.x>=terrain[i].x&&cr.x<=terrain[i+1].x){const f=(cr.x-terrain[i].x)/(terrain[i+1].x-terrain[i].x);cy=terrain[i].y*(1-f)+terrain[i+1].y*f;break;}}const grad=ctx.createRadialGradient(cr.x,cy+2,1,cr.x,cy+2,cr.r);grad.addColorStop(0,'rgba(0,0,0,0.55)');grad.addColorStop(1,'transparent');ctx.fillStyle=grad;ctx.beginPath();ctx.ellipse(cr.x,cy+cr.r*0.25,cr.r,cr.r*0.35,0,0,Math.PI*2);ctx.fill();ctx.strokeStyle='rgba(130,210,240,0.2)';ctx.lineWidth=0.8;ctx.beginPath();ctx.ellipse(cr.x,cy+cr.r*0.25,cr.r,cr.r*0.35,0,Math.PI,Math.PI*2);ctx.stroke();});
      // Debris
      debrisRef.current.forEach(d=>{ctx.fillStyle=`rgba(150,200,220,${d.alpha})`;ctx.beginPath();ctx.arc(d.x,d.y,d.r,0,Math.PI*2);ctx.fill();ctx.strokeStyle=`rgba(180,220,240,${d.alpha*0.5})`;ctx.lineWidth=0.4;ctx.stroke();});
      ctx.restore();

      // Pads
      pads.forEach(pad=>{const sx=terrain[pad.startIdx].x,ex=terrain[pad.endIdx].x,py=pad.y;
        const pulse=Math.sin(t*0.05+pad.startIdx)*0.3+0.7;const cols=['#00ff88','#00ddff','#ffaa00'];const col=cols[Math.min(pad.level-1,2)];
        ctx.save();ctx.shadowColor=col;ctx.shadowBlur=24*pulse;ctx.strokeStyle=col;ctx.lineWidth=4.5;
        ctx.beginPath();ctx.moveTo(sx,py);ctx.lineTo(ex,py);ctx.stroke();
        const rgb=col==='#00ff88'?'0,255,136':col==='#00ddff'?'0,221,255':'255,170,0';
        ctx.fillStyle=`rgba(${rgb},${0.10*pulse})`;ctx.fillRect(sx,py-3,ex-sx,9);
        ctx.shadowBlur=14;ctx.lineWidth=2.5;ctx.beginPath();ctx.moveTo(sx,py-10);ctx.lineTo(sx,py+10);ctx.moveTo(ex,py-10);ctx.lineTo(ex,py+10);ctx.stroke();
        const cx=(sx+ex)/2;ctx.font='bold 10px monospace';ctx.fillStyle=col;ctx.globalAlpha=pulse;ctx.textAlign='center';ctx.shadowBlur=10;
        ctx.fillText(`▼ PAD ${pad.level} ▼`,cx,py-16);
        ctx.setLineDash([2,5]);ctx.strokeStyle=`rgba(${rgb},0.2)`;ctx.lineWidth=1;ctx.strokeRect(sx,py+10,ex-sx,18);ctx.setLineDash([]);
        ctx.restore();
      });
    }

    const sw=swRef.current;
    if (Math.abs(sw.strength)>0.003&&gameState==='playing'){const alpha=Math.min(Math.abs(sw.strength)/0.04,0.7),dir=sw.direction;ctx.save();ctx.strokeStyle=`rgba(255,200,0,${alpha*0.45})`;ctx.shadowColor='#ffcc00';ctx.shadowBlur=5;ctx.lineWidth=1;const wy=24;for(let i=0;i<8;i++){const offset=((t*1.2+i*20)%(W-85));const px=dir>0?40+offset:W-40-offset;const len=15+Math.abs(sw.strength)*70;ctx.beginPath();ctx.moveTo(px,wy+i*5);ctx.lineTo(px+dir*len,wy+i*5);ctx.lineTo(px+dir*(len-3),wy+i*5-2.5);ctx.moveTo(px+dir*len,wy+i*5);ctx.lineTo(px+dir*(len-3),wy+i*5+2.5);ctx.stroke();}ctx.font='bold 10px monospace';ctx.fillStyle=`rgba(255,200,0,${alpha})`;ctx.textAlign='center';ctx.fillText(`⚡ VENT SOLAIRE ${(Math.abs(sw.strength)*100).toFixed(0)}% ${dir>0?'→':'←'}`,W/2,42);ctx.restore();}

    asteroidsRef.current.forEach(a=>{ctx.save();ctx.translate(a.x,a.y);ctx.rotate(a.rotation);ctx.shadowColor='#ff4444';ctx.shadowBlur=10;ctx.strokeStyle='#ff5555';ctx.lineWidth=1.6;ctx.beginPath();if(a.vertices.length){ctx.moveTo(a.vertices[0].x,a.vertices[0].y);for(let i=1;i<a.vertices.length;i++)ctx.lineTo(a.vertices[i].x,a.vertices[i].y);}ctx.closePath();ctx.fillStyle='rgba(255,68,68,0.05)';ctx.fill();ctx.stroke();ctx.strokeStyle='rgba(255,130,130,0.3)';ctx.lineWidth=0.5;ctx.beginPath();ctx.arc(0,0,a.radius*0.35,0,Math.PI*2);ctx.stroke();ctx.restore();});

    partsRef.current.forEach(p=>{ctx.save();ctx.globalAlpha=Math.max(0,p.life/p.maxLife);ctx.fillStyle=p.color;ctx.shadowColor=p.color;ctx.shadowBlur=5;ctx.beginPath();ctx.arc(p.x,p.y,Math.max(0.3,p.size*(p.life/p.maxLife)),0,Math.PI*2);ctx.fill();ctx.restore();});

    shockRingRef.current.forEach(r=>{ctx.save();ctx.globalAlpha=r.life*0.55;ctx.strokeStyle='#ffffff';ctx.shadowColor='#88ddff';ctx.shadowBlur=14;ctx.lineWidth=2.5*r.life;ctx.beginPath();ctx.arc(r.x,r.y,r.r,0,Math.PI*2);ctx.stroke();ctx.restore();});

    const trail=trailRef.current;
    if (trail.length>2){ctx.save();for(let i=1;i<trail.length;i++){const a=(i/trail.length)*0.30;ctx.strokeStyle=`rgba(0,255,255,${a})`;ctx.lineWidth=(i/trail.length)*2.2;ctx.beginPath();ctx.moveTo(trail[i-1].x,trail[i-1].y);ctx.lineTo(trail[i].x,trail[i].y);ctx.stroke();}ctx.restore();}

    const l=landerRef.current;
    if (l.alive) drawLander(ctx, l, t, keys, touch);

    // Landing celebration
    const lc=landingCelebrationRef.current;
    if (lc.active&&lc.time>0){ctx.save();ctx.fillStyle=`rgba(0,255,136,${0.06*Math.sin(lc.time*0.15)+0.06})`;ctx.beginPath();ctx.arc(lc.x,lc.y,30+(90-lc.time)*2,0,Math.PI*2);ctx.fill();ctx.strokeStyle=`rgba(0,255,136,${0.25})`;ctx.lineWidth=1;ctx.stroke();ctx.restore();}

    if (flashRef.current>0.02){ctx.fillStyle=`rgba(255,255,255,${flashRef.current*0.35})`;ctx.fillRect(0,0,W,H);}
    if (gameState==='playing') drawHUD(ctx, l, W, H, t, lvl, lvlRef.current, stats, modeRef.current);
    ctx.save();ctx.globalAlpha=0.018;for(let sy=0;sy<H;sy+=3){ctx.fillStyle='#000';ctx.fillRect(0,sy,W,1);}ctx.restore();
    const vg=ctx.createRadialGradient(W/2,H/2,W*0.3,W/2,H/2,W*0.78);vg.addColorStop(0,'transparent');vg.addColorStop(1,'rgba(0,0,0,0.45)');ctx.fillStyle=vg;ctx.fillRect(0,0,W,H);
    ctx.restore();
    animRef.current=requestAnimationFrame(loop);
  },[gameState,stats,onStateChange,onStatsUpdate,getAlt,inGZ,checkTerrain,checkAst]);

  function drawPlanet(ctx: CanvasRenderingContext2D, W: number, H: number, t: number) {
    const orbit=Math.sin(t*0.0003)*0.03; const px=W*0.84, py=H*0.20+orbit*H*0.08;
    const pr=Math.min(W,H)*0.085; ctx.save();
    // Atmosphere halo
    const glow=ctx.createRadialGradient(px,py,pr*0.5,px,py,pr*2);glow.addColorStop(0,'rgba(140,90,220,0.2)');glow.addColorStop(1,'transparent');
    ctx.fillStyle=glow;ctx.fillRect(px-pr*2,py-pr*2,pr*4,pr*4);
    // Body
    const g=ctx.createRadialGradient(px-pr*0.35,py-pr*0.35,pr*0.05,px,py,pr);
    g.addColorStop(0,'#7a5fc0');g.addColorStop(0.5,'#4a2a7a');g.addColorStop(1,'#1a0a33');
    ctx.fillStyle=g;ctx.beginPath();ctx.arc(px,py,pr,0,Math.PI*2);ctx.fill();
    // Surface bands
    ctx.strokeStyle='rgba(200,170,255,0.12)';ctx.lineWidth=1.2;
    ctx.beginPath();ctx.ellipse(px,py-pr*0.3,pr*0.6,pr*0.15,0,0,Math.PI*2);ctx.stroke();
    ctx.beginPath();ctx.ellipse(px,py+pr*0.2,pr*0.5,pr*0.1,0,0,Math.PI*2);ctx.stroke();
    // Ring
    ctx.strokeStyle='rgba(220,190,255,0.22)';ctx.lineWidth=2.5;
    ctx.beginPath();ctx.ellipse(px,py,pr*1.6,pr*0.35,-0.35,0,Math.PI*2);ctx.stroke();
    // Ring inner
    ctx.strokeStyle='rgba(200,170,255,0.10)';ctx.lineWidth=1;
    ctx.beginPath();ctx.ellipse(px,py,pr*1.3,pr*0.28,-0.35,0,Math.PI*2);ctx.stroke();
    ctx.restore();
  }

  function drawLander(ctx: CanvasRenderingContext2D, l: Lander, t: number, keys: Set<string>, touch: TouchControl) {
    const w=l.width,h=l.height; ctx.save();ctx.translate(l.x,l.y);ctx.rotate(l.rotation);
    ctx.shadowColor='#00ffff';ctx.shadowBlur=20;ctx.strokeStyle='#00ffff';ctx.lineWidth=2.2;
    // Legs
    ctx.beginPath();ctx.moveTo(-w/2+2,h/4);ctx.lineTo(-w/2-8,h/2+7);ctx.moveTo(w/2-2,h/4);ctx.lineTo(w/2+8,h/2+7);ctx.stroke();
    ctx.lineWidth=2.5;ctx.beginPath();ctx.moveTo(-w/2-12,h/2+7);ctx.lineTo(-w/2-4,h/2+7);ctx.moveTo(w/2+4,h/2+7);ctx.lineTo(w/2+12,h/2+7);ctx.stroke();
    // Body
    ctx.shadowBlur=18;ctx.lineWidth=2.2;
    ctx.beginPath();ctx.moveTo(0,-h/2);ctx.lineTo(w/2,-h/6);ctx.lineTo(w/2+3,h/4);ctx.lineTo(w/3,h/2);ctx.lineTo(-w/3,h/2);ctx.lineTo(-w/2-3,h/4);ctx.lineTo(-w/2,-h/6);ctx.closePath();
    ctx.fillStyle='rgba(0,255,255,0.06)';ctx.fill();ctx.stroke();
    // Panel lines
    ctx.strokeStyle='rgba(0,255,255,0.25)';ctx.lineWidth=0.7;ctx.shadowBlur=3;
    ctx.beginPath();ctx.moveTo(-w/3,-h/8);ctx.lineTo(w/3,-h/8);ctx.moveTo(-w/4,h/5);ctx.lineTo(w/4,h/5);ctx.stroke();
    // Window
    ctx.beginPath();ctx.arc(0,-h/7,5.5,0,Math.PI*2);ctx.strokeStyle='#ffffff';ctx.lineWidth=1.8;ctx.shadowColor='#ffffff';ctx.shadowBlur=10;ctx.stroke();
    ctx.fillStyle='rgba(200,240,255,0.22)';ctx.fill();
    ctx.beginPath();ctx.arc(-1.5,-h/7-1.5,1.8,0,Math.PI*2);ctx.fillStyle='rgba(255,255,255,0.7)';ctx.shadowBlur=5;ctx.fill();
    // Antenna
    ctx.strokeStyle='#00ffff';ctx.lineWidth=1.2;ctx.shadowBlur=5;
    ctx.beginPath();ctx.moveTo(0,-h/2);ctx.lineTo(0,-h/2-12);ctx.stroke();
    if (Math.sin(t*0.15)>=0){ctx.fillStyle='#ff0000';ctx.shadowColor='#ff0000';ctx.shadowBlur=10;ctx.beginPath();ctx.arc(0,-h/2-12,2.2,0,Math.PI*2);ctx.fill();}
    // Thruster flame
    const ta=keys.has('ArrowUp')||keys.has('w')||keys.has('W')||keys.has(' ')||touch.thrust;
    if (ta&&l.fuel>0){const fl=14+Math.random()*12;ctx.beginPath();ctx.moveTo(-8,h/2);ctx.quadraticCurveTo(0,h/2+fl+7,8,h/2);ctx.closePath();ctx.fillStyle='#ff6600';ctx.shadowColor='#ff3300';ctx.shadowBlur=28;ctx.fill();
      ctx.beginPath();ctx.moveTo(-4.5,h/2);ctx.quadraticCurveTo(0,h/2+fl*0.55,4.5,h/2);ctx.closePath();ctx.fillStyle='#ffee00';ctx.shadowBlur=18;ctx.fill();
      ctx.beginPath();ctx.moveTo(-2,h/2);ctx.lineTo(0,h/2+fl*0.3);ctx.lineTo(2,h/2);ctx.closePath();ctx.fillStyle='#ffffff';ctx.shadowColor='#ffffff';ctx.shadowBlur=12;ctx.fill();}
    ctx.restore();
  }

  function drawHUD(ctx: CanvasRenderingContext2D, l: Lander, W: number, H: number, t: number, lvl: LevelConfig, levelNum: number, stats: GameStats, m: GameMode) {
    const alt=Math.max(0,Math.floor(getAlt(l,terrainRef.current)));
    const fs=Math.max(9,Math.min(11,W*0.01)); const lh=fs+5;
    const padW=Math.max(140,Math.min(185,W*0.22)); const padLW=Math.max(120,Math.min(160,W*0.18));
    ctx.save();ctx.font=`${fs}px monospace`;

    // Panels
    ctx.fillStyle='rgba(0,0,0,0.45)'; ctx.strokeStyle='rgba(0,200,255,0.15)'; ctx.lineWidth=1;
    ctx.fillRect(4,H-lh*6-18,padW,lh*6+13); ctx.strokeRect(4,H-lh*6-18,padW,lh*6+13);
    ctx.fillRect(W-padLW-4,H-lh*5-18,padLW,lh*5+13); ctx.strokeRect(W-padLW-4,H-lh*5-18,padLW,lh*5+13);

    ctx.textAlign='left';let ly=H-lh*6-6;
    const altColor=alt<25?'#ff4444':alt<70?'#ffaa00':'#00ff88';
    ctx.fillStyle=altColor;ctx.fillText(`ALT: ${alt}m`,12,ly);ly+=lh;

    const barW=Math.floor(padW*0.82);
    const safeVYrat=lvl.safeVY/(lvl.safeVY*1.5);
    const vyColor=Math.abs(l.vy)<lvl.safeVY?'#00ff88':Math.abs(l.vy)<lvl.safeVY*1.2?'#ffaa00':'#ff3300';
    drawVelBar(ctx,12,ly,barW,Math.min(Math.abs(l.vy)/(lvl.safeVY*1.5),1),vyColor,safeVYrat);
    ctx.fillStyle=vyColor;ctx.font=`${fs-1}px monospace`;ctx.fillText(`V↓ ${l.vy.toFixed(2)} [<${lvl.safeVY.toFixed(1)}]`,12,ly+lh-1);ctx.font=`${fs}px monospace`;ly+=lh;

    const safeVXrat=lvl.safeVX/(lvl.safeVX*1.5);
    const vxColor=Math.abs(l.vx)<lvl.safeVX?'#00ff88':Math.abs(l.vx)<lvl.safeVX*1.2?'#ffaa00':'#ff3300';
    drawVelBar(ctx,12,ly,barW,Math.min(Math.abs(l.vx)/(lvl.safeVX*1.5),1),vxColor,safeVXrat);
    ctx.fillStyle=vxColor;ctx.font=`${fs-1}px monospace`;ctx.fillText(`V→ ${l.vx.toFixed(2)} [<${lvl.safeVX.toFixed(1)}]`,12,ly+lh-1);ctx.font=`${fs}px monospace`;ly+=lh;

    const rotDeg=Math.abs(l.rotation*180/Math.PI); const rotMax=lvl.safeRot*180/Math.PI;
    const rotColor=rotDeg<rotMax?'#00ff88':rotDeg<rotMax*1.5?'#ffaa00':'#ff3300';
    ctx.fillStyle=rotColor;ctx.fillText(`ANGLE: ${(l.rotation*180/Math.PI).toFixed(1)}° [<${rotMax.toFixed(0)}°]`,12,ly);ly+=lh;

    const fuelPct=l.fuel/l.maxFuel; const fc=fuelPct>0.3?'#00ff88':fuelPct>0.15?'#ffaa00':'#ff3300';
    ctx.fillStyle=fc;ctx.fillText(`CARBURANT: ${Math.floor(fuelPct*100)}%`,12,ly);
    ctx.fillStyle='rgba(255,255,255,0.07)';ctx.fillRect(12,ly+3,barW,10);
    ctx.fillStyle=fc;ctx.fillRect(12,ly+3,barW*fuelPct,10);
    ctx.strokeStyle=fc;ctx.lineWidth=1;ctx.strokeRect(12,ly+3,barW,10);
    if (fuelPct<0.15&&Math.sin(t*0.15)>0){ctx.fillStyle='rgba(255,50,0,0.4)';ctx.fillRect(12,ly+3,barW*fuelPct,10);}

    ctx.textAlign='right';ly=H-lh*4-6;
    ctx.fillStyle=m==='simple'?'#00ff88':'#ff88ff';ctx.fillText(`${m==='simple'?'MODE SIMPLE':'MODE COMPLET'}`,W-12,ly);ly+=lh;
    ctx.fillStyle='#00ccff';ctx.fillText(`NIVEAU ${levelNum}/7`,W-12,ly);ly+=lh;
    ctx.fillStyle='#ffaa00';ctx.fillText(`SCORE: ${stats.score}`,W-12,ly);ly+=lh;
    ctx.fillStyle='#888';ctx.fillText(`MEILLEUR: ${stats.highScore}`,W-12,ly);

    ctx.textAlign='center';ctx.font=`bold ${Math.max(11,Math.min(15,W*0.013))}px monospace`;
    ctx.fillStyle='rgba(0,210,255,0.7)';ctx.shadowColor='#00ccff';ctx.shadowBlur=10;
    ctx.fillText(`🌙 ${lvl.name}`,W/2,20);ctx.shadowBlur=0;
    ctx.font=`${Math.max(8,fs-2)}px monospace`;ctx.fillStyle='rgba(200,200,255,0.40)';
    ctx.fillText(lvl.description,W/2,36);

    if (l.alive&&!l.landed){
      const safe=Math.abs(l.vy)<lvl.safeVY&&Math.abs(l.vx)<lvl.safeVX&&Math.abs(l.rotation)<lvl.safeRot&&alt<100;
      if (safe){ctx.font=`bold ${fs+1}px monospace`;ctx.fillStyle='#00ff88';ctx.shadowColor='#00ff88';ctx.shadowBlur=15;ctx.fillText('◆ POSÉ SÛR : COUPEZ LES MOTEURS ◆',W/2,55);ctx.shadowBlur=0;}
      ctx.strokeStyle='rgba(0,255,136,0.10)';ctx.setLineDash([3,7]);ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(l.x,l.y+l.height/2);ctx.lineTo(l.x,H);ctx.stroke();ctx.setLineDash([]);
    }
    ctx.restore();
  }

  function drawVelBar(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, ratio: number, color: string, safeRatio: number) {
    ctx.fillStyle='#2a2a2a';ctx.fillRect(x,y,w,8);
    ctx.fillStyle=color;ctx.fillRect(x,y,w*ratio,8);
    ctx.strokeStyle='rgba(255,255,255,0.15)';ctx.lineWidth=0.5;ctx.strokeRect(x,y,w,8);
    ctx.strokeStyle='rgba(255,255,255,0.7)';ctx.lineWidth=1;
    ctx.beginPath();ctx.moveTo(x+w*safeRatio,y-1);ctx.lineTo(x+w*safeRatio,y+9);ctx.stroke();
  }

  useEffect(()=>{if(gameState==='playing')resetGame();animRef.current=requestAnimationFrame(loop);return()=>cancelAnimationFrame(animRef.current);},[gameState,loop]);
  useEffect(()=>{const kd=(e:KeyboardEvent)=>{keysRef.current.add(e.key);if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(e.key))e.preventDefault();};const ku=(e:KeyboardEvent)=>{keysRef.current.delete(e.key);};window.addEventListener('keydown',kd);window.addEventListener('keyup',ku);return()=>{window.removeEventListener('keydown',kd);window.removeEventListener('keyup',ku);};},[]);
  useEffect(()=>{resize();window.addEventListener('resize',resize);return()=>window.removeEventListener('resize',resize);},[]);
  useEffect(()=>{if(gameState==='menu')stopMusic();return()=>{if(gameState==='menu')stopMusic();};},[gameState]);
  const handleTouch=useCallback((a:boolean,side:keyof TouchControl)=>{touchRef.current[side]=a;},[]);
  const onToggleMute=()=>{setIsM(toggleMute());playSelect();};

  return (
    <div className="relative w-full h-full">
      <canvas ref={canvasRef} className="w-full h-full block" aria-label="Alunissage Extrême, jeu d'atterrissage spatial" />
      {gameState==='playing'&&(<>
        <button onClick={onToggleMute} title="Son" aria-label="Couper ou activer le son" className="absolute top-2 left-12 z-30 w-8 h-8 rounded-full border border-cyan-400/40 bg-black/50 text-sm flex items-center justify-center hover:bg-cyan-400/20 transition-colors">{isM?'🔇':'🔊'}</button>
        <button onClick={()=>{playSelect();setShowControls(!showControls);}} title="Aide" aria-label="Afficher les commandes" className="absolute top-2 right-2 z-30 w-8 h-8 rounded-full border border-cyan-400/40 bg-black/50 text-cyan-300 text-sm flex items-center justify-center hover:bg-cyan-400/20 transition-colors">?</button>
      </>)}
      {showControls&&gameState==='playing'&&(
        <div className="absolute top-11 right-2 z-30 bg-black/85 border border-cyan-400/30 rounded-lg p-3 text-xs text-cyan-200 space-y-1 max-w-[220px]" style={{backdropFilter:'blur(8px)'}}>
          <p className="font-bold text-cyan-100 mb-1">🎮 MODE {modeRef.current==='simple'?'SIMPLE':'COMPLET'}</p>
          <p>↑ / W / Espace → Propulsion</p>
          <p>← / A et → / D → Rotation</p>
          {modeRef.current==='simple'?<p className="text-green-300 mt-2">Auto-stabilisation activée.<br/>Poussée verticale garantie.</p>:<p className="text-purple-300 mt-2">Pilotage vectoriel.<br/>Maintenez l'angle à 0°.</p>}
          <p className="text-yellow-300 mt-1">⚡ Visez les PAD verts</p>
          <p className="text-red-300">☄ Évitez les astéroïdes</p>
          <p className="text-purple-300">▲ Gravité inversée</p>
        </div>
      )}
      {gameState==='playing'&&(
        <div className="absolute bottom-0 left-0 right-0 flex justify-between items-end p-4 md:hidden z-20 pointer-events-none">
          <div className="flex gap-3 pointer-events-auto">
            <button aria-label="Tourner à gauche" title="Tourner à gauche" className="w-[64px] h-[64px] rounded-full border-2 border-cyan-400/60 bg-cyan-400/15 text-cyan-300 text-2xl font-bold active:bg-cyan-400/35 flex items-center justify-center transition-colors"
              onTouchStart={e=>{e.preventDefault();handleTouch(true,'left');}} onTouchEnd={()=>handleTouch(false,'left')} onMouseDown={()=>handleTouch(true,'left')} onMouseUp={()=>handleTouch(false,'left')} onMouseLeave={()=>handleTouch(false,'left')}>◀</button>
            <button aria-label="Tourner à droite" title="Tourner à droite" className="w-[64px] h-[64px] rounded-full border-2 border-cyan-400/60 bg-cyan-400/15 text-cyan-300 text-2xl font-bold active:bg-cyan-400/35 flex items-center justify-center transition-colors"
              onTouchStart={e=>{e.preventDefault();handleTouch(true,'right');}} onTouchEnd={()=>handleTouch(false,'right')} onMouseDown={()=>handleTouch(true,'right')} onMouseUp={()=>handleTouch(false,'right')} onMouseLeave={()=>handleTouch(false,'right')}>▶</button>
          </div>
          <button aria-label="Propulser" title="Propulser" className="w-[80px] h-[80px] rounded-full border-2 border-orange-400/60 bg-orange-400/15 text-orange-300 text-xl font-bold active:bg-orange-400/35 flex items-center justify-center pointer-events-auto transition-colors"
            onTouchStart={e=>{e.preventDefault();handleTouch(true,'thrust');}} onTouchEnd={()=>handleTouch(false,'thrust')} onMouseDown={()=>handleTouch(true,'thrust')} onMouseUp={()=>handleTouch(false,'thrust')} onMouseLeave={()=>handleTouch(false,'thrust')}>▲</button>
        </div>
      )}
    </div>
  );
};

export default GameCanvas;
