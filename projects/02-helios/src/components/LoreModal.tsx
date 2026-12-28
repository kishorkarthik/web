import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { BOSS_LORE, CRAFT_LORE, HELIOS_STORY, SECTOR_LORE } from '../game/lore';
import { ShipPreview } from './ShipPreview';

type LoreTab = 'story' | 'sectors' | 'hostiles';

interface LoreModalProps {
  open: boolean;
  onClose: () => void;
}

export function LoreModal({ open, onClose }: LoreModalProps) {
  const [tab, setTab] = useState<LoreTab>('story');

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#04070b]/82 px-4 py-6 backdrop-blur-[3px]"
      role="dialog"
      aria-modal="true"
      aria-label="Helios lore archive"
      onClick={onClose}
    >
      <div
        className="relative flex max-h-[88vh] w-full max-w-[540px] flex-col overflow-hidden rounded-xl border border-[#67a9a0]/35 bg-[#0b1218] text-[#dce7e5] shadow-[0_28px_80px_rgba(0,0,0,0.82)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar */}
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div>
            <div className="font-mono text-[10px] tracking-[0.2em] text-[#67a9a0]">
              ARCHIVE · {HELIOS_STORY.year}
            </div>
            <h2
              className="mt-0.5 text-lg font-bold tracking-[0.1em] text-[#f2faf8]"
              style={{ fontFamily: 'var(--font-pixel)' }}
            >
              HELIOS
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close lore archive"
            className="flex h-9 w-9 items-center justify-center rounded-md border border-white/12 bg-[#121c24] text-[#9fb5b8] transition-colors hover:border-[#f09b45]/60 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Segmented tabs */}
        <div className="flex items-center gap-1 border-b border-white/8 bg-[#080d12] px-4 py-2">
          {(
            [
              { id: 'story', label: 'BRIEFING' },
              { id: 'sectors', label: 'CRAFT & SECTORS' },
              { id: 'hostiles', label: 'DREADNOUGHTS' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`rounded-md px-3 py-1.5 font-mono text-[10px] font-bold tracking-[0.14em] transition-colors cursor-pointer whitespace-nowrap ${
                tab === item.id
                  ? 'bg-[#d52b2f] text-white'
                  : 'text-[#879ea2] hover:text-[#e6f0ef]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Scrollable dossier content */}
        <div className="flex-1 overflow-y-auto px-5 py-5 text-sm leading-relaxed">
          {tab === 'story' && (
            <div className="flex flex-col gap-4">
              <div>
                <div className="font-mono text-[10px] font-semibold tracking-[0.18em] text-[#f09b45]">
                  {HELIOS_STORY.headline}
                </div>
                <p className="mt-1 text-base font-semibold text-[#f3faf8]">
                  {HELIOS_STORY.tagline}
                </p>
              </div>
              <div className="flex flex-col gap-3 text-[13.5px] leading-[1.65] text-[#bdd0d1]">
                {HELIOS_STORY.paragraphs.map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
              </div>
              <div className="border-t border-white/10 pt-3.5 font-mono text-[11px] leading-relaxed text-[#7ef2e2]">
                {HELIOS_STORY.mechanicNote}
              </div>
            </div>
          )}

          {tab === 'sectors' && (
            <div className="flex flex-col gap-6">
              <div>
                <h3 className="border-b border-white/10 pb-2 font-mono text-[10px] font-bold tracking-[0.18em] text-[#f09b45]">
                  HELIOS-CLASS STARFIGHTERS
                </h3>
                <div className="mt-3 flex flex-col divide-y divide-white/8">
                  {CRAFT_LORE.map((c) => (
                    <div key={c.id} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                      <div className="mt-0.5 rounded-md border border-white/10 bg-[#070b10] p-1">
                        <ShipPreview shipId={c.id} active />
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-baseline gap-2">
                          <span className="font-mono text-xs font-bold tracking-wider text-[#f0f8f7]">
                            {c.callsign}
                          </span>
                          <span className="font-mono text-[10px] text-[#67a9a0]">{c.role}</span>
                        </div>
                        <p className="mt-1 text-[12.5px] leading-relaxed text-[#b2c7c8]">
                          {c.entry}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h3 className="border-b border-white/10 pb-2 font-mono text-[10px] font-bold tracking-[0.18em] text-[#67a9a0]">
                  TRANSIT SECTORS
                </h3>
                <div className="mt-3 flex flex-col divide-y divide-white/8">
                  {SECTOR_LORE.map((s) => (
                    <div key={s.id} className="py-2.5 first:pt-0 last:pb-0">
                      <div className="flex flex-wrap items-baseline gap-2 font-mono">
                        <span className="text-[10px] font-bold" style={{ color: s.accent }}>
                          SEC {s.sector}
                        </span>
                        <span className="text-xs font-bold tracking-wider text-[#f0f8f7]">
                          {s.name}
                        </span>
                        <span className="text-[10px] text-[#7c9498]">· {s.tagline}</span>
                      </div>
                      <p className="mt-1 text-[12.5px] leading-relaxed text-[#b2c7c8]">
                        {s.entry}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'hostiles' && (
            <div className="flex flex-col divide-y divide-white/10">
              {BOSS_LORE.map((b) => (
                <div key={b.id} className="py-3.5 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div className="flex items-baseline gap-2">
                      <span className="font-mono text-xs font-bold tracking-[0.12em] text-[#ffe4a3]">
                        {b.name}
                      </span>
                      <span className="font-mono text-[10px] text-[#e06753]">{b.title}</span>
                    </div>
                    <span className="font-mono text-[10px] text-[#67a9a0]">
                      Weakness: {b.weakness}
                    </span>
                  </div>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-[#b4c8ca]">
                    {b.entry}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer action */}
        <div className="flex items-center justify-between border-t border-white/10 bg-[#080d12] px-5 py-3">
          <span className="font-mono text-[10px] text-[#728a8e]">ESC TO CLOSE</span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md bg-[#f09b45] px-4 py-1.5 font-mono text-[11px] font-bold tracking-[0.14em] text-[#1a1006] cursor-pointer whitespace-nowrap"
          >
            DONE
          </button>
        </div>
      </div>
    </div>
  );
}
