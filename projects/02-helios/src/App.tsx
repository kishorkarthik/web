import { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Download,
  Flame,
  Music,
  Pause,
  Play,
  RotateCcw,
  Shield,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { LoreModal } from './components/LoreModal';
import { ShipPreview } from './components/ShipPreview';
import { InputState, ShipGameEngine } from './game/engine';
import { HELIOS_STORY } from './game/lore';
import {
  DIFFICULTY_CONFIGS,
  DifficultyId,
  GameSnapshot,
  SHIP_SPECS,
  ShipId,
} from './game/types';

const SHIP_ORDER: ShipId[] = ['vanguard', 'interceptor', 'ironclad'];
const DIFF_ORDER: DifficultyId[] = ['cadet', 'pilot', 'ace'];

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<ShipGameEngine | null>(null);
  const [snap, setSnap] = useState<GameSnapshot | null>(null);
  const [loreOpen, setLoreOpen] = useState(false);
  const loreOpenRef = useRef(false);
  const [activeKeys, setActiveKeys] = useState<Record<keyof InputState, boolean>>({
    up: false,
    down: false,
    left: false,
    right: false,
    fire: false,
  });

  useEffect(() => {
    loreOpenRef.current = loreOpen;
  }, [loreOpen]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new ShipGameEngine(canvas, (nextSnap) => {
      setSnap(nextSnap);
    });
    engineRef.current = engine;

    const codeToAction: Record<string, keyof InputState> = {
      ArrowUp: 'up',
      KeyW: 'up',
      ArrowDown: 'down',
      KeyS: 'down',
      ArrowLeft: 'left',
      KeyA: 'left',
      ArrowRight: 'right',
      KeyD: 'right',
      Space: 'fire',
      KeyZ: 'fire',
    };

    const setAction = (action: keyof InputState, pressed: boolean) => {
      engine.setKey(action, pressed);
      setActiveKeys((prev) => (prev[action] === pressed ? prev : { ...prev, [action]: pressed }));
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (loreOpenRef.current) return;
      const action = codeToAction[e.code];
      if (action) {
        e.preventDefault();
        setAction(action, true);
        return;
      }
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyC') {
        e.preventDefault();
        engine.triggerDash();
      } else if (e.code === 'KeyX' || e.code === 'KeyE') {
        e.preventDefault();
        engine.triggerEmp();
      } else if (e.code === 'KeyP' || e.code === 'Escape') {
        e.preventDefault();
        engine.togglePause();
      } else if (e.code === 'KeyM') {
        engine.toggleSound();
      } else if (e.code === 'Enter') {
        e.preventDefault();
        engine.handleConfirmKey();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const action = codeToAction[e.code];
      if (action) {
        setAction(action, false);
      }
    };

    const onBlur = () => {
      engine.releaseAllKeys();
      setActiveKeys({ up: false, down: false, left: false, right: false, fire: false });
    };

    window.addEventListener('keydown', onKeyDown, { passive: false });
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const bindPadButton = (action: keyof InputState) => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if unsupported
      }
      engineRef.current?.setKey(action, true);
      setActiveKeys((prev) => ({ ...prev, [action]: true }));
      if (action === 'fire' && snap && (snap.phase === 'start' || snap.phase === 'over')) {
        engineRef.current?.startGame();
      }
    },
    onPointerUp: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      engineRef.current?.setKey(action, false);
      setActiveKeys((prev) => ({ ...prev, [action]: false }));
    },
    onPointerCancel: () => {
      engineRef.current?.setKey(action, false);
      setActiveKeys((prev) => ({ ...prev, [action]: false }));
    },
    onLostPointerCapture: () => {
      engineRef.current?.setKey(action, false);
      setActiveKeys((prev) => ({ ...prev, [action]: false }));
    },
  });

  const phase = snap?.phase ?? 'start';
  const shipId = snap?.shipId ?? 'vanguard';
  const difficulty = snap?.difficulty ?? 'pilot';
  const statusLabel =
    phase === 'playing'
      ? snap?.bossWarning
        ? 'BOSS INCOMING'
        : snap?.bossActive
          ? snap.bossName
          : snap?.overdrive
            ? 'OVERDRIVE'
            : snap?.sectorName ?? 'ACTIVE'
      : phase === 'paused'
        ? 'PAUSED'
        : phase === 'over'
          ? 'CRAFT LOST'
          : 'READY';

  const statusHot = phase === 'playing' && (snap?.bossActive || snap?.bossWarning);
  const canDownload = typeof window !== 'undefined' && window.location.protocol !== 'file:';

  const openLore = () => {
    if (snap?.phase === 'playing') {
      engineRef.current?.togglePause();
    }
    setLoreOpen(true);
  };

  return (
    <div className="studio-bg relative flex h-full w-full items-center justify-center overflow-hidden px-0 py-0 sm:px-4 sm:py-3 lg:px-8">
      <div className="flex h-full w-full max-w-[1220px] items-center justify-center gap-8 lg:gap-12">
        {/* LEFT DESKTOP PANEL — Hangar & Settings */}
        <aside className="hidden lg:flex w-[264px] shrink-0 flex-col gap-6 rounded-xl panel-surface p-5">
          <div>
            <div className="flex items-baseline justify-between border-b border-white/10 pb-2.5">
              <h2 className="text-xs font-bold tracking-[0.18em] text-[#dce7e5]">HANGAR</h2>
              <span className="font-mono text-[11px] text-[#67a9a0]">3 CRAFT</span>
            </div>

            <div className="mt-3 flex flex-col gap-2">
              {SHIP_ORDER.map((id) => {
                const spec = SHIP_SPECS[id];
                const selected = shipId === id;
                return (
                  <button
                    key={id}
                    type="button"
                    disabled={phase === 'playing'}
                    onClick={() => engineRef.current?.selectShip(id)}
                    className={`group flex w-full items-center gap-3 rounded-lg border px-3 py-2 text-left transition-all ${
                      selected
                        ? 'border-[#67a9a0]/70 bg-[#17262c]/90 text-[#f1f7f6]'
                        : 'border-white/8 bg-[#0b1116]/60 text-[#9db0b2] hover:border-white/20 hover:text-[#e1eceb]'
                    } ${phase === 'playing' ? 'cursor-not-allowed opacity-70' : 'cursor-pointer'}`}
                  >
                    <ShipPreview shipId={id} active={selected} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] font-bold tracking-wider">{spec.name}</span>
                        <span className="text-[10px] text-[#7e9598]">{spec.role}</span>
                      </div>
                      <div className="mt-1.5 grid grid-cols-3 gap-1.5 font-mono text-[9px] text-[#7b9296]">
                        <StatMini label="SPD" value={spec.stats.speed} color={spec.accent} />
                        <StatMini label="FIR" value={spec.stats.fire} color="#f09b45" />
                        <StatMini label="ARM" value={spec.stats.armor} color="#e06753" />
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="flex items-baseline justify-between border-b border-white/10 pb-2">
              <h2 className="text-xs font-bold tracking-[0.18em] text-[#dce7e5]">DIFFICULTY</h2>
              <span className="font-mono text-[10px] text-[#f09b45]">
                ×{DIFFICULTY_CONFIGS[difficulty].scoreMul.toFixed(2)} PTS
              </span>
            </div>
            <div className="mt-2.5 grid grid-cols-3 gap-1 rounded-lg bg-[#090e13] p-1 border border-white/8">
              {DIFF_ORDER.map((id) => (
                <button
                  key={id}
                  type="button"
                  disabled={phase === 'playing'}
                  onClick={() => engineRef.current?.setDifficulty(id)}
                  className={`rounded-md py-1.5 font-mono text-[10px] font-bold tracking-wider transition-colors whitespace-nowrap ${
                    difficulty === id
                      ? 'bg-[#d52b2f] text-white'
                      : 'text-[#8ba0a4] hover:text-[#e6f0ef]'
                  } ${phase === 'playing' ? 'cursor-not-allowed opacity-70' : 'cursor-pointer'}`}
                >
                  {DIFFICULTY_CONFIGS[id].label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="border-b border-white/10 pb-2">
              <h2 className="text-xs font-bold tracking-[0.18em] text-[#dce7e5]">OPTIONS</h2>
            </div>
            <div className="mt-2.5 grid grid-cols-2 gap-2">
              <ToggleButton
                label={snap?.soundOn ? 'SFX On' : 'SFX Off'}
                active={!!snap?.soundOn}
                onClick={() => engineRef.current?.toggleSound()}
              />
              <ToggleButton
                label={snap?.musicOn ? 'Music On' : 'Music Off'}
                active={!!snap?.musicOn}
                onClick={() => engineRef.current?.toggleMusic()}
              />
              <ToggleButton
                label={snap?.autoFire ? 'Auto Fire' : 'Manual'}
                active={!!snap?.autoFire}
                onClick={() => engineRef.current?.toggleAutoFire()}
              />
              <ToggleButton
                label={snap?.scanlines ? 'CRT Lines' : 'Clean'}
                active={!!snap?.scanlines}
                onClick={() => engineRef.current?.toggleScanlines()}
              />
            </div>
            <button
              type="button"
              onClick={openLore}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-md border border-[#f09b45]/35 bg-[#1b1510]/80 px-3 py-2 font-mono text-[10px] font-bold tracking-[0.16em] text-[#ffe0a8] transition-colors hover:border-[#f09b45]/70 hover:text-white cursor-pointer whitespace-nowrap"
            >
              <BookOpen className="h-3.5 w-3.5" />
              HELIOS ARCHIVE
            </button>
            {canDownload && (
              <a
                href="/helios.html"
                download="helios.html"
                className="mt-2 flex w-full items-center justify-center gap-2 rounded-md border border-[#67a9a0]/35 bg-[#0f1c22]/85 px-3 py-2 font-mono text-[10px] font-bold tracking-[0.16em] text-[#bfeae4] transition-colors hover:border-[#67a9a0]/75 hover:text-white whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" />
                DOWNLOAD HTML
              </a>
            )}
          </div>
        </aside>

        {/* CENTER HERO — TACTILE HANDHELD CONSOLE */}
        <main
          aria-label="HELIOS handheld game console"
          className="console-shell relative flex h-full w-full max-w-[446px] flex-col justify-between px-3 py-3 sm:h-[min(96vh,860px)] sm:rounded-[24px] sm:px-4 sm:py-3.5 rounded-none border-x-0 sm:border-x-2 border-y-0 sm:border-y-2"
        >
          {/* Decorative molded grip ribs */}
          <div className="grip-ribs pointer-events-none absolute left-[3px] top-[110px] bottom-[196px] w-[3px] opacity-80" aria-hidden="true" />
          <div className="grip-ribs pointer-events-none absolute right-[3px] top-[110px] bottom-[196px] w-[3px] opacity-80" aria-hidden="true" />

          {/* Console Top Header */}
          <header className="relative z-10 flex h-9 shrink-0 items-center justify-between px-2">
            <div className="flex items-center gap-2">
              <span className="brand-mark-clip relative inline-block h-[14px] w-[11px] bg-[#fff2e6]">
                <span className="absolute left-[4.5px] top-[4.5px] h-[3px] w-[2px] bg-[#c7242c]" />
              </span>
              <span className="text-[15px] font-bold tracking-[0.16em] text-[#fff4ec] whitespace-nowrap">
                HELIOS
              </span>
              <span className="font-mono text-[9px] font-semibold tracking-[0.14em] text-[#ffc9b0] whitespace-nowrap">
                MK-X
              </span>
            </div>

            <div className="flex items-center gap-2.5">
              <span className="font-mono text-[10px] font-semibold tracking-[0.12em] text-[#fff0e7] truncate max-w-[140px]">
                {statusLabel}
              </span>
              <span
                className={`h-2.5 w-2.5 rounded-full border border-[#4a0f17] transition-colors ${
                  statusHot
                    ? 'bg-[#ffe47a] shadow-[0_0_8px_#ffe47a]'
                    : phase === 'playing'
                      ? 'bg-[#86f2d8] shadow-[0_0_6px_#86f2d8]'
                      : 'bg-[#5c1820]'
                }`}
                aria-hidden="true"
              />
            </div>
          </header>

          {/* Console Recessed Screen Bezel */}
          <section className="console-bezel relative z-10 flex min-h-0 flex-1 items-center justify-center overflow-hidden">
            <canvas
              ref={canvasRef}
              width={288}
              height={384}
              aria-label="Vertical space shooter playfield"
              className="pixel-canvas block h-full w-full touch-none"
              onPointerDown={(e) => {
                if (e.currentTarget.setPointerCapture) {
                  try {
                    e.currentTarget.setPointerCapture(e.pointerId);
                  } catch {
                    // Ignore
                  }
                }
                engineRef.current?.handlePointerDown(e.clientX, e.clientY);
              }}
              onPointerMove={(e) => engineRef.current?.handlePointerMove(e.clientX, e.clientY)}
              onPointerUp={() => engineRef.current?.handlePointerUp()}
              onPointerCancel={() => engineRef.current?.handlePointerUp()}
            />

            {/* Subtle glass glare */}
            <div className="screen-glare absolute inset-0" aria-hidden="true" />

            {/* Subtle corner crosshair framing ticks */}
            <div className="pointer-events-none absolute inset-1.5 opacity-50" aria-hidden="true">
              <span className="absolute left-0 top-0 h-2.5 w-px bg-[#ff5149]" />
              <span className="absolute left-0 top-0 h-px w-2.5 bg-[#ff5149]" />
              <span className="absolute right-0 top-0 h-2.5 w-px bg-[#f3c28d]" />
              <span className="absolute right-0 top-0 h-px w-2.5 bg-[#f3c28d]" />
              <span className="absolute bottom-0 left-0 h-2.5 w-px bg-[#f3c28d]" />
              <span className="absolute bottom-0 left-0 h-px w-2.5 bg-[#f3c28d]" />
              <span className="absolute bottom-0 right-0 h-2.5 w-px bg-[#ff5149]" />
              <span className="absolute bottom-0 right-0 h-px w-2.5 bg-[#ff5149]" />
            </div>

            {/* START OVERLAY */}
            {phase === 'start' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#05090e]/68 px-5 text-center backdrop-blur-[1px]">
                <div className="font-mono text-[10px] tracking-[0.22em] text-[#67a9a0]">
                  {HELIOS_STORY.year} · {HELIOS_STORY.headline}
                </div>
                <h1
                  className="mt-1.5 text-[30px] font-bold leading-none tracking-[0.08em] text-[#f2faf8]"
                  style={{ fontFamily: 'var(--font-pixel)' }}
                >
                  HELIOS
                </h1>
                <div className="mt-1.5 font-mono text-[9.5px] tracking-[0.14em] text-[#b4c8c7]">
                  {HELIOS_STORY.tagline}
                </div>
                <div className="mt-1 font-mono text-[10px] tracking-[0.18em] text-[#f09b45]">
                  BEST {String(snap?.bestScore ?? 0).padStart(7, '0')}
                </div>

                {/* Compact Ship selector visible on mobile/tablet inside start screen */}
                <div className="mt-5 flex items-center justify-center gap-2 lg:hidden">
                  {SHIP_ORDER.map((id) => {
                    const selected = shipId === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          engineRef.current?.selectShip(id);
                        }}
                        className={`flex flex-col items-center rounded-md border px-2 py-1.5 transition-colors ${
                          selected
                            ? 'border-[#f09b45] bg-[#1e2d32]/90 text-[#fff3e2]'
                            : 'border-white/15 bg-[#0a1116]/80 text-[#8da3a6]'
                        }`}
                      >
                        <ShipPreview shipId={id} active={selected} />
                        <span className="font-mono text-[9px] font-bold tracking-wider">
                          {SHIP_SPECS[id].name.slice(0, 5)}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Difficulty quick pills on mobile */}
                <div className="mt-2.5 flex items-center gap-1 rounded-md border border-white/10 bg-[#080d12]/80 p-0.5 lg:hidden">
                  {DIFF_ORDER.map((id) => (
                    <button
                      key={id}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        engineRef.current?.setDifficulty(id);
                      }}
                      className={`rounded px-2.5 py-1 font-mono text-[9px] font-bold tracking-wider whitespace-nowrap ${
                        difficulty === id ? 'bg-[#d52b2f] text-white' : 'text-[#8ba0a4]'
                      }`}
                    >
                      {DIFFICULTY_CONFIGS[id].label}
                    </button>
                  ))}
                </div>

                <div className="mt-5 flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      engineRef.current?.startGame();
                    }}
                    className="inline-flex items-center gap-2 rounded-md border border-[#ffd79e]/60 bg-[#f09b45] px-7 py-2.5 font-mono text-xs font-bold tracking-[0.2em] text-[#1a1006] shadow-[0_4px_0_#7d3e15] transition-transform active:translate-y-0.5 cursor-pointer whitespace-nowrap"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    PLAY
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setLoreOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[#67a9a0]/50 bg-[#0f1c22]/90 px-4 py-2.5 font-mono text-xs font-bold tracking-[0.14em] text-[#cfeae6] shadow-[0_4px_0_#0b1418] transition-colors hover:border-[#f09b45]/70 hover:text-white active:translate-y-0.5 cursor-pointer whitespace-nowrap"
                  >
                    <BookOpen className="h-3.5 w-3.5" />
                    LORE
                  </button>
                </div>

                <div className="mt-4 font-mono text-[9px] leading-relaxed tracking-[0.12em] text-[#9bb8b3]">
                  WASD / DRAG · SPACE FIRE · SHIFT DASH · X EMP
                </div>
                {canDownload && (
                  <a
                    href="/helios.html"
                    download="helios.html"
                    onClick={(e) => e.stopPropagation()}
                    className="mt-2.5 inline-flex items-center gap-1.5 font-mono text-[9px] font-semibold tracking-[0.14em] text-[#ffe0a8] underline underline-offset-4 lg:hidden"
                  >
                    <Download className="h-3 w-3" />
                    SAVE STANDALONE HTML
                  </a>
                )}
              </div>
            )}

            {/* PAUSED OVERLAY */}
            {phase === 'paused' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#05090e]/80 px-6 text-center backdrop-blur-[2px]">
                <h2
                  className="text-2xl font-bold tracking-[0.14em] text-[#f2faf8]"
                  style={{ fontFamily: 'var(--font-pixel)' }}
                >
                  PAUSED
                </h2>
                <div className="mt-5 flex w-full max-w-[180px] flex-col gap-2.5">
                  <button
                    type="button"
                    onClick={() => engineRef.current?.togglePause()}
                    className="inline-flex items-center justify-center gap-2 rounded-md bg-[#67a9a0] px-4 py-2 font-mono text-xs font-bold tracking-[0.16em] text-[#081515] cursor-pointer whitespace-nowrap"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    RESUME
                  </button>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.startGame()}
                    className="inline-flex items-center justify-center gap-2 rounded-md border border-white/20 bg-[#141f25] px-4 py-2 font-mono text-xs font-bold tracking-[0.16em] text-[#e1eceb] cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    RESTART
                  </button>
                  <button
                    type="button"
                    onClick={() => setLoreOpen(true)}
                    className="inline-flex items-center justify-center gap-2 rounded-md border border-[#67a9a0]/35 bg-[#101c22] px-4 py-2 font-mono text-[11px] font-bold tracking-[0.16em] text-[#b9e6e0] hover:text-white cursor-pointer whitespace-nowrap"
                  >
                    <BookOpen className="h-3.5 w-3.5" />
                    LORE
                  </button>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.returnToTitle()}
                    className="rounded-md border border-white/12 px-4 py-2 font-mono text-[11px] font-bold tracking-[0.16em] text-[#99adb0] hover:text-white cursor-pointer whitespace-nowrap"
                  >
                    HANGAR
                  </button>
                  {canDownload && (
                    <a
                      href="/helios.html"
                      download="helios.html"
                      className="inline-flex items-center justify-center gap-2 rounded-md border border-[#f09b45]/35 bg-[#1b1510]/90 px-4 py-2 font-mono text-[10px] font-bold tracking-[0.14em] text-[#ffe0a8] hover:text-white whitespace-nowrap"
                    >
                      <Download className="h-3.5 w-3.5" />
                      DOWNLOAD HTML
                    </a>
                  )}
                </div>
              </div>
            )}

            {/* GAME OVER OVERLAY */}
            {phase === 'over' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#06090e]/88 px-5 text-center backdrop-blur-[2px]">
                <div className="h-0.5 w-24 bg-[#d94e39]" />
                <h2
                  className="mt-3 text-xl font-bold tracking-[0.12em] text-[#f09b45]"
                  style={{ fontFamily: 'var(--font-pixel)' }}
                >
                  GAME OVER
                </h2>
                {snap?.isNewBest && (
                  <div className="mt-1 font-mono text-[10px] font-bold tracking-[0.2em] text-[#ffe878]">
                    NEW HIGH SCORE
                  </div>
                )}

                <div className="mt-3 font-mono text-[30px] font-bold tabular-nums leading-none text-[#f2faf8]">
                  {String(snap?.score ?? 0).padStart(7, '0')}
                </div>

                <div className="mt-4 grid w-full max-w-[230px] grid-cols-2 gap-x-4 gap-y-2 border-y border-white/10 py-3 font-mono text-[10px]">
                  <div className="flex justify-between text-[#8da5a8]">
                    <span>SECTOR</span>
                    <span className="font-bold text-[#e6f0ef] tabular-nums">{String(snap?.sector ?? 1).padStart(2, '0')}</span>
                  </div>
                  <div className="flex justify-between text-[#8da5a8]">
                    <span>KILLS</span>
                    <span className="font-bold text-[#e6f0ef] tabular-nums">{snap?.kills ?? 0}</span>
                  </div>
                  <div className="flex justify-between text-[#8da5a8]">
                    <span>COMBO</span>
                    <span className="font-bold text-[#ffe4a3] tabular-nums">{snap?.maxCombo ?? 0}</span>
                  </div>
                  <div className="flex justify-between text-[#8da5a8]">
                    <span>GRAZES</span>
                    <span className="font-bold text-[#7ef2e2] tabular-nums">{snap?.grazes ?? 0}</span>
                  </div>
                </div>

                <div className="mt-5 flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => engineRef.current?.startGame()}
                    className="inline-flex items-center gap-2 rounded-md border border-[#ffd79e]/60 bg-[#f09b45] px-6 py-2.5 font-mono text-xs font-bold tracking-[0.18em] text-[#1a1006] shadow-[0_3px_0_#7d3e15] cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    RETRY
                  </button>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.returnToTitle()}
                    className="rounded-md border border-white/18 bg-[#121c22] px-4 py-2.5 font-mono text-[11px] font-bold tracking-[0.14em] text-[#cfe0df] cursor-pointer whitespace-nowrap"
                  >
                    HANGAR
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* Compact Live Sub-Screen Strip (weapon/drones/missiles/shield) */}
          <div className="relative z-10 mt-2 flex h-5 shrink-0 items-center justify-between px-2 font-mono text-[9px] font-bold tracking-[0.12em] text-[#ffe2d0]/90">
            <div className="flex items-center gap-2.5">
              <span>WPN {snap?.weaponLevel ?? 1}/4</span>
              {(snap?.drones ?? 0) > 0 && <span className="text-[#9ff7eb]">DRN {snap?.drones}</span>}
              {snap?.missiles && <span className="text-[#ffd299]">MSL</span>}
            </div>
            <div className="flex items-center gap-2.5">
              <span>EMP {snap?.bombs ?? 0}/{snap?.maxBombs ?? 3}</span>
              {snap?.shield && <Shield className="h-3 w-3 text-[#a6f4ff]" aria-label="Shield active" />}
              {snap?.overdrive && <Flame className="h-3 w-3 text-[#ffe878]" aria-label="Overdrive active" />}
            </div>
          </div>

          {/* Hardware Controls Deck */}
          <section
            aria-label="Console controls"
            className="relative z-10 mt-1 flex h-[172px] shrink-0 items-center justify-between border-t border-[#6e1520]/80 px-2 pt-2 sm:h-[182px]"
          >
            {/* D-Pad */}
            <div className="grid h-[108px] w-[108px] grid-cols-3 grid-rows-3 shrink-0">
              <button
                type="button"
                aria-label="Move up"
                className={`hw-dpad-btn col-start-2 row-start-1 rounded-t-[4px] font-mono text-sm font-black ${activeKeys.up ? 'is-active' : ''}`}
                {...bindPadButton('up')}
              >
                ▲
              </button>
              <button
                type="button"
                aria-label="Move left"
                className={`hw-dpad-btn col-start-1 row-start-2 rounded-l-[4px] font-mono text-sm font-black ${activeKeys.left ? 'is-active' : ''}`}
                {...bindPadButton('left')}
              >
                ◀
              </button>
              <div className="col-start-2 row-start-2 border border-[#0e0c0f] bg-[#181418]" aria-hidden="true" />
              <button
                type="button"
                aria-label="Move right"
                className={`hw-dpad-btn col-start-3 row-start-2 rounded-r-[4px] font-mono text-sm font-black ${activeKeys.right ? 'is-active' : ''}`}
                {...bindPadButton('right')}
              >
                ▶
              </button>
              <button
                type="button"
                aria-label="Move down"
                className={`hw-dpad-btn col-start-2 row-start-3 rounded-b-[4px] font-mono text-sm font-black ${activeKeys.down ? 'is-active' : ''}`}
                {...bindPadButton('down')}
              >
                ▼
              </button>
            </div>

            {/* Center Speaker + Micro System Buttons (Dash, Pause, Sound) */}
            <div className="flex flex-col items-center gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => engineRef.current?.togglePause()}
                  disabled={phase === 'start' || phase === 'over'}
                  aria-label={phase === 'paused' ? 'Resume game' : 'Pause game'}
                  className="hw-btn-pill flex h-8 w-8 items-center justify-center rounded-full text-[#e8dcd6] disabled:opacity-45 cursor-pointer"
                >
                  {phase === 'paused' ? <Play className="h-3.5 w-3.5 fill-current" /> : <Pause className="h-3.5 w-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={() => engineRef.current?.toggleSound()}
                  aria-label={snap?.soundOn ? 'Mute sound' : 'Unmute sound'}
                  className="hw-btn-pill flex h-8 w-8 items-center justify-center rounded-full text-[#e8dcd6] cursor-pointer"
                >
                  {snap?.soundOn ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5 opacity-60" />}
                </button>
              </div>

              {/* Quick Dash trigger */}
              <button
                type="button"
                onClick={() => engineRef.current?.triggerDash()}
                disabled={phase !== 'playing'}
                className={`hw-btn-pill flex h-6 items-center gap-1 rounded-full px-3 font-mono text-[9px] font-bold tracking-[0.14em] cursor-pointer disabled:opacity-45 whitespace-nowrap ${
                  (snap?.dashCharge ?? 1) >= 1 && phase === 'playing'
                    ? 'text-[#ffe8c2]'
                    : 'text-[#b5a39e]'
                }`}
              >
                <Zap className="h-2.5 w-2.5" />
                DASH
              </button>

              {/* Speaker Grille */}
              <div className="grid grid-cols-4 gap-1.5 pt-0.5" aria-hidden="true">
                {Array.from({ length: 12 }).map((_, i) => (
                  <span key={i} className="speaker-hole" />
                ))}
              </div>
            </div>

            {/* Action Pad: B (EMP) + A (FIRE) */}
            <div className="relative h-[112px] w-[116px] shrink-0">
              <button
                type="button"
                aria-label="Trigger EMP Nova bomb"
                onClick={() => engineRef.current?.triggerEmp()}
                disabled={phase !== 'playing' || (snap?.bombs ?? 0) <= 0}
                className={`hw-btn-emp absolute right-0 top-1 flex h-[50px] w-[50px] flex-col items-center justify-center rounded-full text-[#f0f7f6] disabled:opacity-55 cursor-pointer ${
                  (snap?.bombs ?? 0) > 0 && phase === 'playing' ? 'is-ready' : ''
                }`}
              >
                <span className="font-mono text-sm font-black leading-none">B</span>
                <span className="font-mono text-[7px] font-bold tracking-wider opacity-90">EMP</span>
              </button>

              <button
                type="button"
                aria-label="Fire primary weapon"
                className={`hw-btn-fire absolute bottom-1 left-0 flex h-[66px] w-[66px] flex-col items-center justify-center rounded-full text-[#fff5f2] cursor-pointer ${
                  activeKeys.fire ? 'is-active' : ''
                }`}
                {...bindPadButton('fire')}
              >
                <span className="font-mono text-lg font-black leading-none">A</span>
                <span className="font-mono text-[7px] font-bold tracking-wider opacity-90">FIRE</span>
              </button>
            </div>
          </section>
        </main>

        {/* RIGHT DESKTOP PANEL — High Scores & Controls */}
        <aside className="hidden lg:flex w-[264px] shrink-0 flex-col gap-6 rounded-xl panel-surface p-5">
          <div>
            <div className="flex items-baseline justify-between border-b border-white/10 pb-2.5">
              <h2 className="text-xs font-bold tracking-[0.18em] text-[#dce7e5]">HIGH SCORES</h2>
              <span className="font-mono text-[11px] text-[#f09b45]">TOP 5</span>
            </div>

            {snap && snap.highScores.length > 0 ? (
              <div className="mt-3 flex flex-col divide-y divide-white/6">
                {snap.highScores.map((entry, idx) => (
                  <div key={`${entry.score}-${idx}`} className="flex items-center justify-between py-2 font-mono text-[11px]">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-4 text-[#67a9a0]">{idx + 1}.</span>
                      <div className="min-w-0">
                        <div className="font-bold text-[#eef6f5] tabular-nums">
                          {String(entry.score).padStart(7, '0')}
                        </div>
                        <div className="text-[9px] text-[#7c9498] truncate">
                          S{String(entry.sector).padStart(2, '0')} · {SHIP_SPECS[entry.ship].name}
                        </div>
                      </div>
                    </div>
                    <span className="text-[9px] text-[#6d8286] shrink-0">{entry.date}</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="mt-4 py-4 font-mono text-[11px] leading-relaxed text-[#7c9498]">
                No sorties logged yet. Launch a run to record your best score.
              </div>
            )}
          </div>

          <div>
            <div className="border-b border-white/10 pb-2">
              <h2 className="text-xs font-bold tracking-[0.18em] text-[#dce7e5]">CONTROLS</h2>
            </div>
            <div className="mt-3 flex flex-col gap-2 font-mono text-[10px]">
              <KeyRow label="Move / Bank" keys="WASD / Arrows" />
              <KeyRow label="Primary Fire" keys="Space / Z" />
              <KeyRow label="Phase Dash" keys="Shift / C" />
              <KeyRow label="EMP Nova" keys="X / E" />
              <KeyRow label="Pause" keys="P / Esc" />
              <KeyRow label="Mute SFX" keys="M" />
            </div>
          </div>

          <div className="border-t border-white/10 pt-3 font-mono text-[10px] leading-relaxed text-[#859ca0]">
            <div className="flex items-center gap-1.5 text-[#7ef2e2]">
              <Music className="h-3 w-3" />
              <span>Skim bullets to graze &amp; charge EMP.</span>
            </div>
            <p className="mt-1.5 text-[#768c90]">
              Hit ×5 combo to trigger Overdrive speed and auto-magnet gems.
            </p>
          </div>
        </aside>
      </div>

      <LoreModal open={loreOpen} onClose={() => setLoreOpen(false)} />
    </div>
  );
}

function StatMini({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div>
      <div className="flex justify-between">
        <span>{label}</span>
      </div>
      <div className="mt-0.5 flex gap-0.5">
        {Array.from({ length: 5 }).map((_, i) => (
          <span
            key={i}
            className="h-1 flex-1 rounded-[1px]"
            style={{ backgroundColor: i < value ? color : 'rgba(255,255,255,0.1)' }}
          />
        ))}
      </div>
    </div>
  );
}

function ToggleButton({
  label,
  active,
  onClick,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-md border px-2 py-1.5 font-mono text-[10px] font-bold tracking-wider transition-colors cursor-pointer whitespace-nowrap ${
        active
          ? 'border-[#67a9a0]/50 bg-[#17282c] text-[#dff5f2]'
          : 'border-white/10 bg-[#0a1015] text-[#7a8f93] hover:text-[#c7d7d8]'
      }`}
    >
      {label}
    </button>
  );
}

function KeyRow({ label, keys }: { label: string; keys: string }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-[#8ba2a6]">{label}</span>
      <span className="rounded border border-white/12 bg-[#090f14] px-1.5 py-0.5 text-[9px] font-semibold text-[#dce7e5] whitespace-nowrap">
        {keys}
      </span>
    </div>
  );
}
