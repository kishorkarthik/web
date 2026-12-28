import { useEffect, useRef } from 'react';
import { drawPlayerShip } from '../game/sprites';
import { ShipId } from '../game/types';

interface ShipPreviewProps {
  shipId: ShipId;
  active?: boolean;
}

export function ShipPreview({ shipId, active = false }: ShipPreviewProps) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    drawPlayerShip(ctx, shipId, canvas.width / 2, canvas.height / 2 + 2, active ? 0.3 : 0, 1.2, {
      hitCooldown: 0,
      shield: active,
      overdrive: false,
      weaponLevel: 2,
      drones: 0,
      muzzleFlash: 0,
      dashActive: false,
    });
  }, [shipId, active]);

  return (
    <canvas
      ref={ref}
      width={48}
      height={44}
      className="pixel-canvas shrink-0"
      aria-hidden="true"
    />
  );
}
