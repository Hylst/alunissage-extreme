import React, { useState, useCallback } from 'react';
import GameCanvas from './game/GameCanvas';
import { GameState, GameStats, GameMode } from './game/types';
import { playSelect } from './game/audio';

const App: React.FC = () => {
  const [gameState, setGameState] = useState<GameState>('menu');
  const [mode, setMode] = useState<GameMode>('simple');
  const [stats, setStats] = useState<GameStats>({
    score: 0, level: 1,
    highScore: parseInt(localStorage.getItem('alunissage_hs') || '0', 10),
    lives: 3,
  });
  const [fullscreen, setFullscreen] = useState(false);

  const handleStatsUpdate = useCallback((s: GameStats) => {
    setStats(s);
    localStorage.setItem('alunissage_hs', String(s.highScore));
  }, []);

  const handleStart = useCallback((m: GameMode) => {
    playSelect();
    setMode(m);
    setStats(p => ({ score: 0, level: 1, highScore: p.highScore, lives: 3 }));
    setGameState('playing');
  }, []);

  const handleNext = useCallback(() => { playSelect(); setGameState('playing'); }, []);
  const handleRestart = useCallback(() => {
    playSelect();
    setStats(p => ({ score: 0, level: 1, highScore: p.highScore, lives: 3 }));
    setGameState('playing');
  }, []);
  const handleMenu = useCallback(() => { playSelect(); setGameState('menu'); }, []);

  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen().then(() => setFullscreen(true)).catch(()=>{});
    else document.exitFullscreen().then(() => setFullscreen(false)).catch(()=>{});
  }, []);

  return (
    <div className="w-screen h-screen overflow-hidden bg-black relative select-none">
      <GameCanvas gameState={gameState} onStateChange={setGameState} stats={stats} onStatsUpdate={handleStatsUpdate} mode={mode} />

      <button onClick={toggleFullscreen} title="Plein écran" aria-label={fullscreen ? 'Quitter le plein écran' : 'Plein écran'}
        className="absolute top-2 left-2 z-30 w-8 h-8 rounded-full border border-cyan-400/30 bg-black/50 text-cyan-300 text-xs flex items-center justify-center hover:bg-cyan-400/20 transition-colors">
        {fullscreen ? '⊡' : '⛶'}
      </button>

      {gameState === 'menu' && <MenuScreen onStart={handleStart} highScore={stats.highScore} />}
      {gameState === 'gameover' && <GameOverScreen stats={stats} onRestart={handleRestart} onMenu={handleMenu} />}
      {gameState === 'win' && <WinScreen stats={stats} onNext={handleNext} onMenu={handleMenu} />}
    </div>
  );
};

/* ─── MENU ─── */
const MenuScreen: React.FC<{ onStart: (m: GameMode) => void; highScore: number }> = ({ onStart, highScore }) => {
  const [hover, setHover] = useState<GameMode | null>(null);
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center z-10 bg-black/60 backdrop-blur-[2px] p-4 overflow-auto">
      <div className="relative border border-cyan-400/40 p-5 md:p-8 rounded-xl max-w-2xl w-full bg-black/40 my-auto"
        style={{ boxShadow: '0 0 40px rgba(0,255,255,0.08), inset 0 0 40px rgba(0,255,255,0.03)' }}>

        <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 w-16 h-1 bg-cyan-400 rounded-full" style={{ boxShadow: '0 0 20px #00ffff' }} />
        <div className="absolute bottom-0 left-1/2 -translate-x-1/2 translate-y-1/2 w-16 h-1 bg-cyan-400 rounded-full" style={{ boxShadow: '0 0 20px #00ffff' }} />

        <h1 className="text-4xl md:text-6xl font-bold text-center tracking-wider mb-1"
          style={{ color: '#00eeff', textShadow: '0 0 30px rgba(0,238,255,0.7), 0 0 60px rgba(0,238,255,0.3)' }}>ALUNISSAGE</h1>
        <h2 className="text-xl md:text-3xl font-bold text-center tracking-[0.4em] mb-2"
          style={{ color: '#ff8800', textShadow: '0 0 20px rgba(255,136,0,0.6)' }}>EXTRÊME</h2>

        <div className="flex justify-center mb-5">
          <svg width="48" height="66" viewBox="0 0 50 70" className="animate-bounce" style={{ animationDuration: '2s' }}>
            <polygon points="25,0 42,18 46,45 35,70 15,70 4,45 8,18" fill="none" stroke="#00ffff" strokeWidth="2" style={{ filter: 'drop-shadow(0 0 6px #00ffff)' }} />
            <circle cx="25" cy="24" r="5" fill="none" stroke="#fff" strokeWidth="1" />
            <line x1="25" y1="0" x2="25" y2="-8" stroke="#00ffff" strokeWidth="1" />
            <circle cx="25" cy="-8" r="1.5" fill="#ff0000" className="animate-pulse" />
            <polygon points="20,70 25,85 30,70" fill="#ff6600" style={{ filter: 'drop-shadow(0 0 8px #ff6600)' }}>
              <animate attributeName="points" values="20,70 25,85 30,70;20,70 25,78 30,70;20,70 25,85 30,70" dur="0.3s" repeatCount="indefinite" />
            </polygon>
          </svg>
        </div>

        <p className="text-center text-cyan-200/70 text-sm mb-1">Choisissez votre mode de pilotage</p>
        <p className="text-center text-cyan-300/70 text-[11px] mb-4">7 niveaux : difficulté très progressive</p>

        {/* Mode cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-5">
          {/* SIMPLE */}
          <button
            onMouseEnter={() => setHover('simple')} onMouseLeave={() => setHover(null)}
            onClick={() => onStart('simple')}
            className="text-left p-4 rounded-lg border-2 transition-all duration-300 group"
            style={{ borderColor: hover==='simple' ? '#00ff88' : 'rgba(0,255,136,0.3)', background: hover==='simple' ? 'rgba(0,255,136,0.08)' : 'rgba(0,255,136,0.02)', boxShadow: hover==='simple' ? '0 0 25px rgba(0,255,136,0.2)' : 'none' }}>
            <div className="flex items-center gap-2 mb-2">
              <span className="text-2xl">🎮</span>
              <span className="text-lg font-bold text-green-300 tracking-wide">MODE SIMPLE</span>
            </div>
            <p className="text-green-200/70 text-xs leading-relaxed mb-2">
              Pilotage <b className="text-green-300">assisté</b>. Le module se stabilise automatiquement et la poussée reste <b>verticale</b>.
            </p>
            <ul className="text-[11px] text-green-200/75 space-y-0.5">
              <li>✓ Auto-stabilisation de l'angle</li>
              <li>✓ Poussée anti-gravité simple</li>
              <li>✓ Idéal pour débuter</li>
            </ul>
          </button>

          {/* COMPLET */}
          <button
            onMouseEnter={() => setHover('complet')} onMouseLeave={() => setHover(null)}
            onClick={() => onStart('complet')}
            className="text-left p-4 rounded-lg border-2 transition-all duration-300 group"
            style={{ borderColor: hover==='complet' ? '#ff88ff' : 'rgba(255,136,255,0.3)', background: hover==='complet' ? 'rgba(255,136,255,0.08)' : 'rgba(255,136,255,0.02)', boxShadow: hover==='complet' ? '0 0 25px rgba(255,136,255,0.2)' : 'none' }}>
            <div className="flex items-center gap-2 mb-2">
              <span className="text-2xl">🛰️</span>
              <span className="text-lg font-bold text-purple-300 tracking-wide">MODE COMPLET</span>
            </div>
            <p className="text-purple-200/70 text-xs leading-relaxed mb-2">
              Simulation <b className="text-purple-300">vectorielle</b>. La poussée suit le nez du module : gère toi-même l'inclinaison.
            </p>
            <ul className="text-[11px] text-purple-200/75 space-y-0.5">
              <li>✦ Physique de poussée vectorielle</li>
              <li>✦ Rotation à inertie totale</li>
              <li>✦ Bonus de score +200/niveau</li>
            </ul>
          </button>
        </div>

        {/* Controls summary */}
        <div className="text-xs text-center text-cyan-300/60 mb-4 px-4">
          <p className="font-bold text-cyan-200 mb-1">⌨ Contrôles (identiques dans les 2 modes)</p>
          <p><span className="text-orange-300 font-mono bg-orange-400/10 px-1.5 rounded">↑/W</span> Propulsion &nbsp;·&nbsp; <span className="text-orange-300 font-mono bg-orange-400/10 px-1.5 rounded">←→/A D</span> Rotation</p>
        </div>

        <div className="text-xs text-center space-y-0.5 mb-4">
          <p className="text-yellow-400/80">🏆 Meilleur score : {highScore || 'aucun'}</p>
        </div>

        {/* Quick start */}
        <button onClick={() => onStart('simple')}
          className="w-full px-8 py-3 bg-transparent border-2 border-cyan-400 text-cyan-300 text-lg font-bold rounded-lg hover:bg-cyan-400/20 transition-all duration-300 tracking-[0.3em]"
          style={{ textShadow: '0 0 10px rgba(0,255,255,0.5)', boxShadow: '0 0 20px rgba(0,255,255,0.15), inset 0 0 20px rgba(0,255,255,0.05)' }}>
          🚀 DÉMARRAGE RAPIDE (SIMPLE)
        </button>

        <p className="mt-4 text-center text-[11px] text-cyan-300/70 tracking-wider">
          CRÉÉ PAR HYLST : GEOFFROY AVEC L'AIDE D'UNE IA
        </p>
      </div>
    </div>
  );
};

/* ─── GAME OVER ─── */
const GameOverScreen: React.FC<{ stats: GameStats; onRestart: () => void; onMenu: () => void }> = ({ stats, onRestart, onMenu }) => (
  <div className="absolute inset-0 flex flex-col items-center justify-center z-10 bg-black/60 backdrop-blur-[2px] p-4">
    <div className="relative border border-red-500/40 p-6 md:p-10 rounded-xl max-w-md w-full bg-black/40 text-center"
      style={{ boxShadow: '0 0 40px rgba(255,0,0,0.08), inset 0 0 40px rgba(255,0,0,0.03)' }}>
      <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 w-16 h-1 bg-red-500 rounded-full animate-pulse" style={{ boxShadow: '0 0 20px #ff0000' }} />
      <h2 className="text-3xl md:text-5xl font-bold text-red-400 mb-2 tracking-wider" style={{ textShadow: '0 0 25px rgba(255,0,0,0.6)' }}>💥 ÉCRASEMENT</h2>
      <p className="text-red-300/60 text-sm mb-6">Le module a été détruit...</p>
      <div className="space-y-2 mb-6 text-sm">
        <div className="flex justify-between px-4 py-1.5 bg-red-500/5 rounded"><span className="text-red-300/70">Score final</span><span className="text-white font-bold">{stats.score}</span></div>
        <div className="flex justify-between px-4 py-1.5 bg-cyan-500/5 rounded"><span className="text-cyan-300/70">Niveau atteint</span><span className="text-white font-bold">{stats.level} / 7</span></div>
        <div className="flex justify-between px-4 py-1.5 bg-yellow-500/5 rounded"><span className="text-yellow-300/70">Meilleur score</span><span className="text-yellow-300 font-bold">{stats.highScore}</span></div>
      </div>
      <div className="text-[11px] text-red-300/75 mb-6 space-y-0.5 px-2">
        <p className="text-red-200/70 font-bold mb-1">Conseils :</p>
        <p>Ralentissez avant le contact : visez le vert</p>
        <p>Gardez l'angle le plus droit possible</p>
      </div>
      <div className="flex flex-col sm:flex-row gap-3">
        <button onClick={onRestart} className="flex-1 px-5 py-3 border-2 border-red-400 text-red-300 font-bold rounded-lg hover:bg-red-400/20 transition-all tracking-wider" style={{ boxShadow: '0 0 10px rgba(255,0,0,0.15)' }}>🔄 RÉESSAYER</button>
        <button onClick={onMenu} className="flex-1 px-5 py-3 border-2 border-cyan-400 text-cyan-300 font-bold rounded-lg hover:bg-cyan-400/20 transition-all tracking-wider" style={{ boxShadow: '0 0 10px rgba(0,255,255,0.15)' }}>🏠 MENU</button>
      </div>
    </div>
  </div>
);

/* ─── WIN ─── */
const LEVEL_NAMES = ['Mer de la Tranquillité','Sinus Medii','Océan des Tempêtes','Mare Imbrium','Cratère Tycho','Face Cachée','Pôle Sud Lunaire'];

const WinScreen: React.FC<{ stats: GameStats; onNext: () => void; onMenu: () => void }> = ({ stats, onNext, onMenu }) => {
  const currentLevel = Math.min(stats.level - 1, LEVEL_NAMES.length - 1);
  const nextLevel = Math.min(stats.level, LEVEL_NAMES.length - 1);
  const isLastLevel = stats.level > LEVEL_NAMES.length;
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center z-10 bg-black/60 backdrop-blur-[2px] p-4">
      <div className="relative border border-green-400/40 p-6 md:p-10 rounded-xl max-w-md w-full bg-black/40 text-center"
        style={{ boxShadow: '0 0 40px rgba(0,255,0,0.08), inset 0 0 40px rgba(0,255,0,0.03)' }}>
        <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 w-16 h-1 bg-green-400 rounded-full animate-pulse" style={{ boxShadow: '0 0 20px #00ff00' }} />
        <h2 className="text-3xl md:text-4xl font-bold text-green-400 mb-2 tracking-wider" style={{ textShadow: '0 0 25px rgba(0,255,0,0.6)' }}>🌙 ALUNISSAGE RÉUSSI !</h2>
        <p className="text-green-300/60 text-sm mb-2">{isLastLevel ? '🏆 Tous les niveaux sont terminés !' : `Mission accomplie : ${LEVEL_NAMES[currentLevel]}`}</p>
        <div className="space-y-2 mb-6 text-sm">
          <div className="flex justify-between px-4 py-1.5 bg-green-500/5 rounded"><span className="text-green-300/70">Score total</span><span className="text-white font-bold">{stats.score}</span></div>
          {!isLastLevel && <div className="flex justify-between px-4 py-1.5 bg-cyan-500/5 rounded"><span className="text-cyan-300/70">Prochain niveau</span><span className="text-cyan-300 font-bold">{LEVEL_NAMES[nextLevel]}</span></div>}
          <div className="flex justify-between px-4 py-1.5 bg-yellow-500/5 rounded"><span className="text-yellow-300/70">Meilleur score</span><span className="text-yellow-300 font-bold">{stats.highScore}</span></div>
        </div>
        {isLastLevel && (
          <div className="mb-4 p-3 border border-yellow-400/30 rounded bg-yellow-400/5">
            <p className="text-yellow-300 text-sm font-bold">🏆 FÉLICITATIONS, COMMANDANT !</p>
            <p className="text-yellow-200/60 text-xs mt-1">Vous maîtrisez tous les niveaux d'Alunissage Extrême !</p>
          </div>
        )}
        <div className="flex flex-col sm:flex-row gap-3">
          {!isLastLevel && <button onClick={onNext} className="flex-1 px-5 py-3 border-2 border-green-400 text-green-300 font-bold rounded-lg hover:bg-green-400/20 transition-all tracking-wider" style={{ boxShadow: '0 0 10px rgba(0,255,0,0.15)' }}>▶ NIVEAU SUIVANT</button>}
          <button onClick={onMenu} className="flex-1 px-5 py-3 border-2 border-cyan-400 text-cyan-300 font-bold rounded-lg hover:bg-cyan-400/20 transition-all tracking-wider" style={{ boxShadow: '0 0 10px rgba(0,255,255,0.15)' }}>🏠 MENU</button>
        </div>
      </div>
    </div>
  );
};

export default App;
