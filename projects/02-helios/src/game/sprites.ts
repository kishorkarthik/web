import {
  BiomePalette,
  Boss,
  Bullet,
  Enemy,
  EnemyBullet,
  Pickup,
  SHIP_SPECS,
  ShipId,
  SidePanel,
  Star,
  WreckProp,
} from './types';

export function drawBackdrop(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  biome: BiomePalette,
  stars: Star[],
  wrecks: WreckProp[],
  panels: SidePanel[],
  gameTime: number,
  overdrive: boolean
): void {
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, biome.bgTop);
  grad.addColorStop(1, biome.bgBot);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle nebula sweep
  const neb = ctx.createLinearGradient(0, 0, w, h);
  neb.addColorStop(0, biome.nebulaA);
  neb.addColorStop(0.5, 'rgba(6, 12, 22, 0)');
  neb.addColorStop(1, biome.nebulaB);
  ctx.fillStyle = neb;
  ctx.fillRect(0, 0, w, h);

  if (overdrive) {
    ctx.fillStyle = 'rgba(240, 155, 69, 0.08)';
    ctx.fillRect(0, 0, w, h);
  }

  // Far parallax drifting industrial wrecks / asteroids
  for (const wr of wrecks) {
    const x = Math.round(wr.x);
    const y = Math.round(wr.y);
    ctx.save();
    ctx.globalAlpha = wr.shade;
    if (wr.kind === 'asteroid') {
      ctx.fillStyle = biome.panelBg;
      ctx.fillRect(x - wr.w / 2, y - wr.h / 2 + 2, wr.w, wr.h - 4);
      ctx.fillRect(x - wr.w / 2 + 2, y - wr.h / 2, wr.w - 4, wr.h);
      ctx.fillStyle = biome.panelTop;
      ctx.fillRect(x - wr.w / 2 + 2, y - wr.h / 2 + 1, Math.max(2, wr.w - 6), 2);
      ctx.fillStyle = biome.bgTop;
      ctx.fillRect(x - 1, y, 3, 3);
    } else if (wr.kind === 'solar') {
      ctx.fillStyle = biome.panelBg;
      ctx.fillRect(x - wr.w / 2, y - 3, wr.w, 6);
      ctx.fillStyle = biome.panelBody;
      for (let sx = -wr.w / 2 + 2; sx < wr.w / 2 - 2; sx += 5) {
        ctx.fillRect(x + sx, y - 2, 3, 4);
      }
      ctx.fillStyle = biome.wallTrim;
      ctx.fillRect(x - 1, y - 4, 2, 8);
    } else {
      ctx.fillStyle = biome.panelBg;
      ctx.fillRect(x - wr.w / 2, y - wr.h / 2, wr.w, wr.h);
      ctx.fillStyle = biome.panelTop;
      ctx.fillRect(x - wr.w / 2, y - wr.h / 2, wr.w, 1);
      ctx.fillRect(x - wr.w / 2, y + wr.h / 2 - 1, wr.w, 1);
    }
    ctx.restore();
  }

  // Stars with multi-layer twinkle
  for (const s of stars) {
    const twinkle = Math.sin(gameTime * (2.2 + s.layer) + s.x * 0.4) > 0.72;
    ctx.fillStyle = biome.starPalette[s.shade % biome.starPalette.length];
    const x = Math.round(s.x);
    const y = Math.round(s.y);
    ctx.fillRect(x, y, s.size, s.size);
    if (twinkle && s.size > 1) {
      ctx.fillStyle = 'rgba(220, 240, 242, 0.42)';
      ctx.fillRect(x - 2, y, s.size + 4, 1);
      ctx.fillRect(x, y - 2, 1, s.size + 4);
    }
  }

  // Speed streaks during overdrive
  if (overdrive) {
    ctx.fillStyle = 'rgba(255, 228, 163, 0.18)';
    for (let i = 0; i < 8; i++) {
      const sx = 24 + ((i * 53 + Math.floor(gameTime * 30)) % (w - 48));
      const sy = ((gameTime * 320 + i * 71) % (h + 40)) - 20;
      ctx.fillRect(sx, sy, 1, 18);
    }
  }

  // Corridor side machinery panels (tribute to original SHIP MK-I!)
  for (const panel of panels) {
    const y = Math.floor(panel.y);
    const left = panel.side === 'left' ? 12 : w - 31;
    ctx.fillStyle = biome.panelBg;
    ctx.fillRect(left, y, 19, 28);
    ctx.fillStyle = biome.panelTop;
    ctx.fillRect(left, y, 19, 2);
    ctx.fillStyle = biome.panelBody;
    ctx.fillRect(left + 2, y + 3, 15, 21);
    ctx.fillStyle = biome.bgTop;
    ctx.fillRect(left + 4, y + 5, 11, 10);
    const blink = (Math.floor(gameTime * 2 + panel.variant) % 3) === 0;
    ctx.fillStyle = panel.side === 'left'
      ? (blink ? '#ffe4a3' : biome.panelLightA)
      : (blink ? '#d9ffff' : biome.panelLightB);
    ctx.fillRect(left + 4, y + 18, 4, 2);
    ctx.fillRect(left + 11, y + 18, 4, 2);
    ctx.fillStyle = biome.panelTop;
    ctx.fillRect(left + 2, y + 26, 15, 1);
  }

  // Industrial trench walls
  ctx.fillStyle = biome.wallDark;
  ctx.fillRect(0, 0, 11, h);
  ctx.fillRect(w - 11, 0, 11, h);
  ctx.fillStyle = biome.wallMid;
  ctx.fillRect(8, 0, 4, h);
  ctx.fillRect(w - 12, 0, 4, h);
  ctx.fillStyle = overdrive ? '#ffe4a3' : biome.wallTrim;
  ctx.fillRect(11, 0, 1, h);
  ctx.fillRect(w - 12, 0, 1, h);

  // Flowing conduit ribs
  const ribSpacing = 128;
  const ribOffset = Math.floor((gameTime * (overdrive ? 72 : 34)) % ribSpacing);
  for (let y = ribOffset - ribSpacing; y < h + 16; y += ribSpacing) {
    ctx.fillStyle = biome.wallDark;
    ctx.fillRect(0, y, 22, 8);
    ctx.fillRect(w - 22, y, 22, 8);
    ctx.fillStyle = biome.panelTop;
    ctx.fillRect(0, y, 22, 2);
    ctx.fillRect(w - 22, y, 22, 2);
    ctx.fillStyle = overdrive ? '#ffe4a3' : biome.panelLightA;
    ctx.fillRect(14, y + 3, 5, 2);
    ctx.fillRect(w - 19, y + 3, 5, 2);
  }
}

export function drawPlayerShip(
  ctx: CanvasRenderingContext2D,
  shipId: ShipId,
  x: number,
  y: number,
  bank: number, // -1 left, 0 center, 1 right
  gameTime: number,
  options: {
    hitCooldown: number;
    shield: boolean;
    overdrive: boolean;
    weaponLevel: number;
    drones: number;
    muzzleFlash: number;
    dashActive: boolean;
    ghost?: boolean;
    alpha?: number;
  }
): void {
  if (!options.ghost && options.hitCooldown > 0 && Math.floor(gameTime * 18) % 2 === 0 && !options.dashActive) {
    return;
  }

  const spec = SHIP_SPECS[shipId];
  const rx = Math.round(x);
  const ry = Math.round(y);
  const tilt = Math.round(bank * 3);
  const wingSpan = bank !== 0 ? 0.8 : 1;

  ctx.save();
  if (options.alpha !== undefined) ctx.globalAlpha = options.alpha;

  const hullLight = options.ghost ? spec.accent : options.overdrive ? '#fff0c2' : spec.hullLight;
  const hullMid = options.ghost ? spec.accent : spec.hullMid;
  const hullDark = options.ghost ? spec.hullDark : spec.hullDark;
  const flameColor = options.overdrive ? '#ffe878' : spec.engineColor;

  if (!options.ghost) {
    const flameLen = (options.dashActive ? 14 : options.overdrive ? 10 : 6) + Math.floor((Math.sin(gameTime * 34) + 1) * 2);
    // Exhaust plumes
    if (shipId === 'interceptor') {
      ctx.fillStyle = flameColor;
      ctx.fillRect(rx - 2, ry + 11, 4, flameLen + 2);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(rx - 1, ry + 12, 2, Math.max(3, flameLen - 2));
    } else if (shipId === 'ironclad') {
      ctx.fillStyle = flameColor;
      ctx.fillRect(rx - 9, ry + 10, 4, flameLen);
      ctx.fillRect(rx - 2, ry + 11, 4, flameLen + 1);
      ctx.fillRect(rx + 5, ry + 10, 4, flameLen);
      ctx.fillStyle = '#fff5cc';
      ctx.fillRect(rx - 8, ry + 11, 2, Math.max(2, flameLen - 3));
      ctx.fillRect(rx - 1, ry + 12, 2, Math.max(2, flameLen - 2));
      ctx.fillRect(rx + 6, ry + 11, 2, Math.max(2, flameLen - 3));
    } else {
      ctx.fillStyle = flameColor;
      ctx.fillRect(rx - 6, ry + 10, 4, flameLen);
      ctx.fillRect(rx + 2, ry + 10, 4, flameLen);
      ctx.fillStyle = '#fff1c4';
      ctx.fillRect(rx - 5, ry + 11, 2, Math.max(2, flameLen - 3));
      ctx.fillRect(rx + 3, ry + 11, 2, Math.max(2, flameLen - 3));
    }
  }

  // Draw Ship Body by Archetype
  if (shipId === 'interceptor') {
    const sw = Math.round(14 * wingSpan);
    // Swept forward delta wings
    ctx.fillStyle = hullDark;
    ctx.fillRect(rx - sw - 1, ry + 1, sw * 2 + 2, 5);
    ctx.fillRect(rx - sw + 2, ry - 4, sw * 2 - 4, 5);
    ctx.fillStyle = hullMid;
    ctx.fillRect(rx - sw, ry, sw * 2, 4);
    ctx.fillRect(rx - 7 + tilt * 0.3, ry - 7, 14, 14);
    // Sleek lance nose
    ctx.fillStyle = hullLight;
    ctx.fillRect(rx - 3, ry - 15, 6, 24);
    ctx.fillRect(rx - 1, ry - 18, 2, 4);
    ctx.fillRect(rx - 6, ry - 3, 12, 6);
    // Wing tip accent cannons
    ctx.fillStyle = spec.accent;
    ctx.fillRect(rx - sw, ry - 2, 2, 5);
    ctx.fillRect(rx + sw - 2, ry - 2, 2, 5);
    // Canopy
    ctx.fillStyle = '#142329';
    ctx.fillRect(rx - 2, ry - 8, 4, 8);
    ctx.fillStyle = '#8ef0e4';
    ctx.fillRect(rx - 1, ry - 7, 2, 5);
  } else if (shipId === 'ironclad') {
    const sw = Math.round(16 * wingSpan);
    // Heavy broad armor
    ctx.fillStyle = hullDark;
    ctx.fillRect(rx - sw, ry - 3, sw * 2, 11);
    ctx.fillRect(rx - 11, ry - 9, 22, 18);
    ctx.fillStyle = hullMid;
    ctx.fillRect(rx - sw + 2, ry - 2, sw * 2 - 4, 8);
    ctx.fillRect(rx - 9, ry - 11, 18, 19);
    // Armored plating highlight
    ctx.fillStyle = hullLight;
    ctx.fillRect(rx - 5, ry - 13, 10, 20);
    ctx.fillRect(rx - 12, ry + 1, 24, 4);
    // Twin shoulder sponsons
    ctx.fillStyle = spec.accent;
    ctx.fillRect(rx - sw + 1, ry - 5, 4, 8);
    ctx.fillRect(rx + sw - 5, ry - 5, 4, 8);
    // Reinforced visor
    ctx.fillStyle = '#171c20';
    ctx.fillRect(rx - 4, ry - 7, 8, 6);
    ctx.fillStyle = '#ff9878';
    ctx.fillRect(rx - 3, ry - 6, 6, 3);
    // Exhaust cowls
    ctx.fillStyle = '#2d2829';
    ctx.fillRect(rx - 10, ry + 7, 6, 4);
    ctx.fillRect(rx + 4, ry + 7, 6, 4);
  } else {
    // Vanguard (classic iconic SHIP silhouette, upgraded!)
    const sw = Math.round(16 * wingSpan);
    ctx.fillStyle = hullDark;
    ctx.fillRect(rx - 8, ry + 7, 5, 5);
    ctx.fillRect(rx + 3, ry + 7, 5, 5);
    ctx.fillRect(rx - sw + 2, ry - 2, (sw - 2) * 2, 8);
    ctx.fillRect(rx - sw, ry + 1, sw * 2, 5);
    ctx.fillStyle = hullMid;
    ctx.fillRect(rx - sw + 2, ry, (sw - 2) * 2, 4);
    ctx.fillRect(rx - 10, ry - 4, 20, 5);
    ctx.fillStyle = hullLight;
    ctx.fillRect(rx - 4, ry - 13, 8, 21);
    ctx.fillRect(rx - 7, ry - 7, 14, 8);
    ctx.fillRect(rx - 10, ry + 3, 20, 3);
    // Cockpit glass
    ctx.fillStyle = '#15272e';
    ctx.fillRect(rx - 3, ry - 8, 6, 8);
    ctx.fillStyle = '#67a9a0';
    ctx.fillRect(rx - 2, ry - 7, 4, 5);
    ctx.fillStyle = '#d9ffff';
    ctx.fillRect(rx - 1, ry - 12, 2, 2);
    // Wing nav beacons
    ctx.fillStyle = '#f09b45';
    ctx.fillRect(rx - sw + 2, ry + 1, 2, 2);
    ctx.fillRect(rx + sw - 4, ry + 1, 2, 2);
    // Level 3+ wing railguns
    if (options.weaponLevel >= 3) {
      ctx.fillStyle = '#dce7e5';
      ctx.fillRect(rx - sw + 1, ry - 5, 2, 7);
      ctx.fillRect(rx + sw - 3, ry - 5, 2, 7);
    }
  }

  // Muzzle flash
  if (!options.ghost && options.muzzleFlash > 0) {
    ctx.fillStyle = '#fff5cf';
    ctx.fillRect(rx - 2, ry - 16, 4, 4);
    ctx.fillStyle = spec.accent;
    ctx.fillRect(rx - 5, ry - 14, 10, 2);
  }

  // Orbiting Wing Drones
  if (!options.ghost && options.drones > 0) {
    for (let i = 0; i < options.drones; i++) {
      const side = i === 0 ? -1 : 1;
      const dx = rx + side * 22;
      const dy = ry + 3 + Math.round(Math.sin(gameTime * 6 + i * Math.PI) * 3);
      ctx.fillStyle = '#193536';
      ctx.fillRect(dx - 4, dy - 4, 8, 8);
      ctx.fillStyle = '#67a9a0';
      ctx.fillRect(dx - 3, dy - 2, 6, 5);
      ctx.fillStyle = '#e8fffa';
      ctx.fillRect(dx - 1, dy - 4, 2, 3);
      ctx.fillStyle = '#f09b45';
      ctx.fillRect(dx - 1, dy + 3, 2, 2);
    }
  }

  // Aegis Shield Bubble
  if (!options.ghost && options.shield) {
    const pulse = 0.45 + Math.sin(gameTime * 8) * 0.14;
    ctx.strokeStyle = `rgba(120, 224, 212, ${pulse})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i + gameTime * 1.4;
      const px = rx + Math.cos(a) * 20;
      const py = ry + Math.sin(a) * 18;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.fillStyle = 'rgba(103, 169, 160, 0.1)';
    ctx.fill();
  }

  ctx.restore();
}

export function drawEnemy(
  ctx: CanvasRenderingContext2D,
  enemy: Enemy,
  gameTime: number,
  playfieldH: number
): void {
  const x = Math.round(enemy.x);
  const y = Math.round(enemy.y);
  const flash = enemy.hitFlash > 0;

  if (enemy.kind === 'vault') {
    // Golden Supply Vault Courier!
    const bob = Math.sin(gameTime * 10 + enemy.phase) > 0;
    ctx.fillStyle = '#2d1c0c';
    ctx.fillRect(x - 15, y - 9, 30, 18);
    ctx.fillStyle = flash ? '#ffffff' : '#d69738';
    ctx.fillRect(x - 13, y - 7, 26, 14);
    ctx.fillStyle = flash ? '#fff6d0' : '#ffe082';
    ctx.fillRect(x - 10, y - 5, 20, 10);
    ctx.fillStyle = '#5c3410';
    ctx.fillRect(x - 10, y - 1, 20, 2);
    ctx.fillStyle = bob ? '#ffffff' : '#67a9a0';
    ctx.fillRect(x - 3, y - 3, 6, 6);
    ctx.fillStyle = '#f09b45';
    ctx.fillRect(x - 16, y - 4, 3, 8);
    ctx.fillRect(x + 13, y - 4, 3, 8);
  } else if (enemy.kind === 'seeker') {
    // Lock-on Kamikaze Seeker
    if (enemy.state === 'lock') {
      // Crisp targeting crosshair warning line
      ctx.save();
      ctx.strokeStyle = Math.floor(gameTime * 20) % 2 === 0 ? 'rgba(255, 81, 73, 0.78)' : 'rgba(255, 228, 163, 0.48)';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(x, y + 8);
      ctx.lineTo(enemy.targetX ?? x, enemy.targetY ?? playfieldH);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }
    ctx.fillStyle = '#1d1216';
    ctx.fillRect(x - 9, y - 9, 18, 18);
    ctx.fillStyle = flash ? '#fff0cc' : '#8f2d2c';
    ctx.fillRect(x - 7, y - 7, 14, 14);
    ctx.fillStyle = '#ff6b4a';
    ctx.fillRect(x - 4, y - 4, 8, 8);
    ctx.fillStyle = Math.floor(gameTime * 16) % 2 === 0 ? '#ffe8af' : '#ff4036';
    ctx.fillRect(x - 2, y - 2, 4, 4);
    // Spikes
    ctx.fillStyle = '#d94e39';
    ctx.fillRect(x - 11, y - 1, 3, 2);
    ctx.fillRect(x + 8, y - 1, 3, 2);
    ctx.fillRect(x - 1, y + 8, 2, 4);
  } else if (enemy.kind === 'beamship') {
    // Laser Carrier with sightline warning + beam!
    if (enemy.state === 'charge') {
      const flick = Math.floor(gameTime * 24) % 2 === 0;
      ctx.fillStyle = flick ? 'rgba(255, 81, 73, 0.65)' : 'rgba(255, 224, 148, 0.4)';
      ctx.fillRect(x - 1, y + 12, 2, playfieldH - y);
      // Charge orb at emitter
      ctx.fillStyle = '#ff5149';
      ctx.fillRect(x - 5, y + 9, 10, 8);
      ctx.fillStyle = '#fff5cf';
      ctx.fillRect(x - 2, y + 11, 4, 4);
    } else if (enemy.state === 'fire') {
      // Blazing vertical plasma beam
      ctx.fillStyle = 'rgba(217, 78, 57, 0.42)';
      ctx.fillRect(x - 10, y + 10, 20, playfieldH - y);
      ctx.fillStyle = '#f09b45';
      ctx.fillRect(x - 6, y + 10, 12, playfieldH - y);
      ctx.fillStyle = '#fff6d6';
      ctx.fillRect(x - 3, y + 10, 6, playfieldH - y);
    }

    ctx.fillStyle = '#171d22';
    ctx.fillRect(x - 19, y - 9, 38, 19);
    ctx.fillStyle = flash ? '#f5c58b' : '#3a4a52';
    ctx.fillRect(x - 16, y - 7, 32, 15);
    ctx.fillStyle = '#5c727a';
    ctx.fillRect(x - 12, y - 5, 24, 9);
    ctx.fillStyle = '#d94e39';
    ctx.fillRect(x - 15, y - 2, 4, 8);
    ctx.fillRect(x + 11, y - 2, 4, 8);
    // Emitter lens
    ctx.fillStyle = '#1a1114';
    ctx.fillRect(x - 6, y + 4, 12, 7);
    ctx.fillStyle = enemy.state === 'fire' ? '#fff6d6' : enemy.state === 'charge' ? '#ff5149' : '#f09b45';
    ctx.fillRect(x - 4, y + 6, 8, 4);
  } else if (enemy.kind === 'gunship') {
    ctx.fillStyle = '#171d20';
    ctx.fillRect(x - 18, y - 5, 36, 12);
    ctx.fillRect(x - 13, y - 10, 26, 19);
    ctx.fillRect(x - 21, y - 1, 6, 9);
    ctx.fillRect(x + 15, y - 1, 6, 9);
    ctx.fillStyle = flash ? '#ffe8bd' : '#586568';
    ctx.fillRect(x - 15, y - 6, 30, 12);
    ctx.fillRect(x - 10, y - 10, 20, 19);
    ctx.fillStyle = '#344246';
    ctx.fillRect(x - 19, y + 1, 6, 7);
    ctx.fillRect(x + 13, y + 1, 6, 7);
    ctx.fillStyle = '#f09b45';
    ctx.fillRect(x - 18, y + 3, 3, 3);
    ctx.fillRect(x + 15, y + 3, 3, 3);
    ctx.fillStyle = '#182326';
    ctx.fillRect(x - 4, y - 5, 8, 5);
    ctx.fillStyle = '#d94e39';
    ctx.fillRect(x - 2, y + 4, 4, 5);
    ctx.fillStyle = '#ffe4a3';
    ctx.fillRect(x - 1, y + 5, 2, 3);
  } else if (enemy.kind === 'striker') {
    ctx.fillStyle = '#171d20';
    ctx.fillRect(x - 17, y - 2, 34, 9);
    ctx.fillRect(x - 9, y - 8, 18, 18);
    ctx.fillStyle = flash ? '#ffe8bd' : '#5c332f';
    ctx.fillRect(x - 7, y - 5, 14, 11);
    ctx.fillRect(x - 4, y - 9, 8, 17);
    ctx.fillStyle = '#8b3e30';
    ctx.fillRect(x - 16, y - 2, 9, 8);
    ctx.fillRect(x + 7, y - 2, 9, 8);
    ctx.fillRect(x - 11, y + 4, 8, 4);
    ctx.fillRect(x + 3, y + 4, 8, 4);
    ctx.fillStyle = '#d94e39';
    ctx.fillRect(x - 15, y, 4, 3);
    ctx.fillRect(x + 11, y, 4, 3);
    ctx.fillStyle = '#f09b45';
    ctx.fillRect(x - 1, y + 5, 2, 3);
  } else {
    // Interceptor
    ctx.fillStyle = '#171d20';
    ctx.fillRect(x - 5, y - 8, 10, 16);
    ctx.fillRect(x - 10, y - 4, 20, 10);
    ctx.fillStyle = flash ? '#ffe8bd' : '#51302d';
    ctx.fillRect(x - 7, y - 5, 14, 10);
    ctx.fillRect(x - 4, y - 9, 8, 16);
    ctx.fillStyle = '#7c3a2f';
    ctx.fillRect(x - 13, y - 2, 6, 7);
    ctx.fillRect(x + 7, y - 2, 6, 7);
    ctx.fillStyle = '#d94e39';
    ctx.fillRect(x - 2, y + 3, 4, 5);
    ctx.fillStyle = '#f09b45';
    ctx.fillRect(x - 1, y + 5, 2, 3);
    ctx.fillStyle = '#182326';
    ctx.fillRect(x - 3, y - 5, 6, 4);
    ctx.fillStyle = '#a85745';
    ctx.fillRect(x - 2, y - 4, 4, 2);
  }

  // Subtle mini HP pip bar for damaged multi-HP enemies
  if (enemy.maxHp > 2 && enemy.hp < enemy.maxHp) {
    const bw = Math.min(28, enemy.w - 4);
    const ratio = Math.max(0, enemy.hp / enemy.maxHp);
    ctx.fillStyle = 'rgba(8, 12, 16, 0.8)';
    ctx.fillRect(x - bw / 2, y - enemy.h / 2 - 5, bw, 3);
    ctx.fillStyle = enemy.kind === 'vault' ? '#ffe082' : '#f09b45';
    ctx.fillRect(x - bw / 2 + 1, y - enemy.h / 2 - 4, Math.max(0, (bw - 2) * ratio), 1);
  }
}

export function drawBoss(
  ctx: CanvasRenderingContext2D,
  boss: Boss,
  w: number,
  h: number,
  gameTime: number
): void {
  const x = Math.round(boss.x);
  const y = Math.round(boss.y);
  const flash = boss.hitFlash > 0;
  const enraged = boss.phase >= 2;

  // Boss Thermal Beam telegraphs & fire
  if (boss.beamState === 'warn' || boss.beamState === 'fire') {
    for (const off of boss.beamOffsets) {
      const bx = x + off;
      if (boss.beamState === 'warn') {
        const flick = Math.floor(gameTime * 28) % 2 === 0;
        ctx.fillStyle = flick ? 'rgba(255, 81, 73, 0.72)' : 'rgba(255, 224, 148, 0.42)';
        ctx.fillRect(bx - 1, y + 18, 2, h - y);
        ctx.fillStyle = '#ff5149';
        ctx.fillRect(bx - 6, y + 14, 12, 10);
      } else {
        ctx.fillStyle = 'rgba(217, 78, 57, 0.45)';
        ctx.fillRect(bx - 13, y + 18, 26, h - y);
        ctx.fillStyle = '#f09b45';
        ctx.fillRect(bx - 8, y + 18, 16, h - y);
        ctx.fillStyle = '#fff8dc';
        ctx.fillRect(bx - 4, y + 18, 8, h - y);
      }
    }
  }

  if (boss.kind === 'valkyrie') {
    // VALKYRIE CORE — Rotating Hexagonal Carrier
    ctx.fillStyle = enraged ? 'rgba(240, 155, 69, 0.18)' : 'rgba(103, 169, 160, 0.14)';
    ctx.fillRect(x - 42, y - 32, 84, 64);

    // Outer armor shell
    ctx.fillStyle = '#182028';
    ctx.fillRect(x - 50, y - 16, 100, 32);
    ctx.fillRect(x - 36, y - 28, 72, 56);
    ctx.fillStyle = flash ? '#fff0cc' : '#354856';
    ctx.fillRect(x - 46, y - 12, 92, 24);
    ctx.fillRect(x - 30, y - 24, 60, 48);

    // Rotating inner diamond ring
    const spin = gameTime * (enraged ? 2.4 : 1.1);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(spin);
    ctx.fillStyle = '#67a9a0';
    ctx.fillRect(-16, -16, 32, 32);
    ctx.fillStyle = '#1b2830';
    ctx.fillRect(-12, -12, 24, 24);
    ctx.fillStyle = enraged ? '#ff5149' : '#f09b45';
    ctx.fillRect(-7, -7, 14, 14);
    ctx.fillStyle = '#fff6d6';
    ctx.fillRect(-3, -3, 6, 6);
    ctx.restore();
  } else if (boss.kind === 'leviathan') {
    // SOLAR LEVIATHAN — Massive Dual-Hull Dreadnought
    ctx.fillStyle = 'rgba(240, 155, 69, 0.16)';
    ctx.fillRect(x - 74, y - 22, 148, 46);
    ctx.fillStyle = '#181414';
    ctx.fillRect(x - 76, y - 14, 152, 34);
    ctx.fillRect(x - 56, y - 26, 112, 52);
    ctx.fillStyle = flash ? '#fff0cc' : '#574337';
    ctx.fillRect(x - 70, y - 10, 140, 26);
    ctx.fillRect(x - 50, y - 22, 100, 44);
    ctx.fillStyle = '#332824';
    ctx.fillRect(x - 38, y - 18, 76, 36);
    // Thermal reactor slit
    ctx.fillStyle = '#180f0e';
    ctx.fillRect(x - 28, y - 6, 56, 14);
    ctx.fillStyle = enraged ? '#ff5149' : '#f09b45';
    ctx.fillRect(x - 24, y - 3, 48, 8);
    ctx.fillStyle = '#fff5cf';
    ctx.fillRect(x - 12, y - 1, 24, 4);
    // Twin lance barrels
    ctx.fillStyle = '#2d2522';
    ctx.fillRect(x - 42, y + 12, 10, 14);
    ctx.fillRect(x + 32, y + 12, 10, 14);
    ctx.fillStyle = '#f09b45';
    ctx.fillRect(x - 40, y + 21, 6, 4);
    ctx.fillRect(x + 34, y + 21, 6, 4);
  } else {
    // IRON MAW — Upgraded Iconic Classic Boss!
    const armor = flash ? '#ffe6b8' : '#536368';
    ctx.fillStyle = 'rgba(217, 78, 57, 0.16)';
    ctx.fillRect(x - 54, y - 12, 108, 36);
    ctx.fillStyle = '#1a2023';
    ctx.fillRect(x - 48, y - 22, 96, 43);
    ctx.fillRect(x - 62, y - 14, 124, 34);
    ctx.fillRect(x - 68, y - 6, 136, 20);
    ctx.fillStyle = '#26363a';
    ctx.fillRect(x - 65, y - 4, 17, 15);
    ctx.fillRect(x + 48, y - 4, 17, 15);
    ctx.fillStyle = armor;
    ctx.fillRect(x - 38, y - 19, 76, 30);
    ctx.fillRect(x - 50, y - 10, 100, 19);
    ctx.fillStyle = flash ? '#fff4d4' : '#756354';
    ctx.fillRect(x - 29, y - 16, 58, 24);
    ctx.fillRect(x - 42, y - 8, 84, 15);
    // Iron Maw Jaw Core
    ctx.fillStyle = '#1c282b';
    ctx.fillRect(x - 30, y - 10, 60, enraged ? 16 : 12);
    ctx.fillStyle = '#9b5140';
    ctx.fillRect(x - 26, y - 6, 52, 4);
    ctx.fillStyle = enraged ? '#ff5149' : '#d94e39';
    ctx.fillRect(x - 20, y - 5, 40, enraged ? 6 : 2);
    ctx.fillStyle = '#f09b45';
    ctx.fillRect(x - 9, y + 1, 18, 6);
    ctx.fillStyle = '#fff5cf';
    ctx.fillRect(x - 4, y + 2, 8, 3);
    // Eyes / bridge
    ctx.fillStyle = '#101719';
    ctx.fillRect(x - 8, y - 20, 16, 14);
    ctx.fillStyle = '#d94e39';
    ctx.fillRect(x - 5, y - 17, 10, 3);
    ctx.fillStyle = '#ffe4a3';
    ctx.fillRect(x - 2, y - 13, 4, 3);
    // Lower mandible thruster
    ctx.fillStyle = '#171d20';
    ctx.fillRect(x - 4, y + 20, 8, 10);
    ctx.fillStyle = '#f09b45';
    ctx.fillRect(x - 2, y + 24, 4, 6);
  }

  // Destructible Side Turrets
  for (const t of boss.turrets) {
    const tx = Math.round(x + t.ox);
    const ty = Math.round(y + t.oy);
    if (!t.alive) {
      // Charred crater
      ctx.fillStyle = '#111618';
      ctx.fillRect(tx - 6, ty - 6, 12, 12);
      ctx.fillStyle = '#2d2424';
      ctx.fillRect(tx - 3, ty - 3, 6, 6);
      continue;
    }
    const tf = t.hitFlash > 0;
    ctx.fillStyle = '#12171a';
    ctx.fillRect(tx - t.w / 2, ty - t.h / 2, t.w, t.h);
    ctx.fillStyle = tf ? '#fff0cc' : '#6d7b78';
    ctx.fillRect(tx - t.w / 2 + 2, ty - t.h / 2 + 2, t.w - 4, t.h - 4);
    ctx.fillStyle = '#d94e39';
    ctx.fillRect(tx - 3, ty + 2, 6, 5);
    ctx.fillStyle = '#ffe4a3';
    ctx.fillRect(tx - 1, ty + 3, 2, 3);
    // Turret mini HP bar
    if (t.hp < t.maxHp) {
      ctx.fillStyle = '#090d10';
      ctx.fillRect(tx - 7, ty - t.h / 2 - 4, 14, 2);
      ctx.fillStyle = '#f09b45';
      ctx.fillRect(tx - 7, ty - t.h / 2 - 4, Math.max(0, 14 * (t.hp / t.maxHp)), 2);
    }
  }

  // Boss Top HUD Bar (sleek, segmented by phase!)
  const barW = Math.min(180, w - 76);
  const barX = Math.round((w - barW) / 2);
  const barY = 18;
  ctx.fillStyle = 'rgba(8, 12, 16, 0.9)';
  ctx.fillRect(barX - 2, barY - 2, barW + 4, 9);
  ctx.fillStyle = '#4e5c5c';
  ctx.fillRect(barX - 2, barY - 2, barW + 4, 1);
  const hpFrac = Math.max(0, boss.hp / boss.maxHp);
  ctx.fillStyle = boss.phase === 3 ? '#ff5149' : boss.phase === 2 ? '#f09b45' : '#d94e39';
  ctx.fillRect(barX, barY, Math.round(barW * hpFrac), 5);
  // Highlight edge
  ctx.fillStyle = 'rgba(255, 240, 200, 0.45)';
  ctx.fillRect(barX, barY, Math.round(barW * hpFrac), 1);
  // Phase tick markers (66% and 33%)
  ctx.fillStyle = '#0a0f14';
  ctx.fillRect(barX + Math.round(barW * 0.33), barY, 1, 5);
  ctx.fillRect(barX + Math.round(barW * 0.66), barY, 1, 5);

  ctx.fillStyle = '#ffe4a3';
  ctx.font = 'bold 7px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`${boss.name}${boss.phase > 1 ? ` · P${boss.phase}` : ''}`, w / 2, barY - 5);
  ctx.textAlign = 'start';
}

export function drawPlayerBullet(ctx: CanvasRenderingContext2D, b: Bullet): void {
  const bx = Math.round(b.x);
  const by = Math.round(b.y - b.h / 2);
  if (b.kind === 'missile') {
    ctx.fillStyle = '#293036';
    ctx.fillRect(bx - 2, by, 4, b.h);
    ctx.fillStyle = '#f09b45';
    ctx.fillRect(bx - 1, by + b.h - 2, 2, 4);
    ctx.fillStyle = '#ffe8af';
    ctx.fillRect(bx - 1, by, 2, 3);
  } else if (b.kind === 'needle') {
    ctx.fillStyle = b.color;
    ctx.fillRect(bx - 1, by, 2, b.h + 2);
    ctx.fillStyle = b.coreColor;
    ctx.fillRect(bx, by, 1, b.h - 2);
  } else if (b.kind === 'flak') {
    ctx.fillStyle = '#692a1f';
    ctx.fillRect(bx - 3, by - 1, 6, b.h + 2);
    ctx.fillStyle = b.color;
    ctx.fillRect(bx - 2, by, 4, b.h);
    ctx.fillStyle = b.coreColor;
    ctx.fillRect(bx - 1, by + 1, 2, b.h - 3);
  } else {
    ctx.fillStyle = b.color;
    ctx.fillRect(bx - 2, by - 1, 4, b.h + 2);
    ctx.fillStyle = b.coreColor;
    ctx.fillRect(bx - 1, by, 2, b.h - 2);
  }
}

export function drawEnemyBullet(ctx: CanvasRenderingContext2D, b: EnemyBullet): void {
  const x = Math.round(b.x);
  const y = Math.round(b.y);
  if (b.kind === 'dart') {
    ctx.fillStyle = '#5c1f24';
    ctx.fillRect(x - 3, y - 4, 6, 8);
    ctx.fillStyle = b.color;
    ctx.fillRect(x - 2, y - 3, 4, 6);
    ctx.fillStyle = b.core;
    ctx.fillRect(x - 1, y - 1, 2, 2);
  } else {
    ctx.fillStyle = 'rgba(217, 78, 57, 0.35)';
    ctx.fillRect(x - 5, y - 5, 10, 10);
    ctx.fillStyle = b.color;
    ctx.fillRect(x - 3, y - 3, 6, 6);
    ctx.fillStyle = b.core;
    ctx.fillRect(x - 1, y - 1, 2, 2);
  }
}

export function drawPickup(ctx: CanvasRenderingContext2D, p: Pickup): void {
  const x = Math.round(p.x);
  const y = Math.round(p.y + Math.sin(p.phase) * 2.2);
  const blink = p.life < 2 && Math.floor(p.phase * 3) % 2 === 0;
  if (blink) return;

  const styles: Record<Pickup['kind'], { bg: string; border: string; letter: string; text: string }> = {
    weapon: { bg: '#3e2912', border: '#f09b45', letter: 'W', text: '#fff2cf' },
    drone: { bg: '#153436', border: '#67a9a0', letter: 'D', text: '#e2fffb' },
    hull: { bg: '#3b181b', border: '#e0584a', letter: 'H', text: '#fff0ed' },
    shield: { bg: '#162f3e', border: '#7bd8f0', letter: 'S', text: '#ecfbff' },
    bomb: { bg: '#2f1f3d', border: '#c48eff', letter: 'B', text: '#f6edff' },
    missile: { bg: '#3a2216', border: '#ff8a52', letter: 'M', text: '#fff3e8' },
  };

  const st = styles[p.kind];
  ctx.fillStyle = '#090e12';
  ctx.fillRect(x - 8, y - 8, 16, 16);
  ctx.fillStyle = st.border;
  ctx.fillRect(x - 7, y - 7, 14, 14);
  ctx.fillStyle = st.bg;
  ctx.fillRect(x - 5, y - 5, 10, 10);

  ctx.fillStyle = st.text;
  ctx.font = 'bold 8px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(st.letter, x + 0.5, y + 0.5);
  ctx.textAlign = 'start';
  ctx.textBaseline = 'alphabetic';
}
