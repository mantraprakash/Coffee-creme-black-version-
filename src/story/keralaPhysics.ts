export type LayerKey =
  | 'sky-dawn'
  | 'hills-far'
  | 'hills-mid'
  | 'coffee-rows'
  | 'branch-foreground'
  | 'picking-hand'
  | 'wooden-basket'
  | 'roastery-interior'
  | 'copper-roaster';

const LAYER_KEYS: LayerKey[] = [
  'sky-dawn',
  'hills-far',
  'hills-mid',
  'coffee-rows',
  'branch-foreground',
  'picking-hand',
  'wooden-basket',
  'roastery-interior',
  'copper-roaster',
];

export type LayerMap = Partial<Record<LayerKey, HTMLImageElement>>;

// Lazy-loads custom .webp (or .png fallback) artwork from /assets/kerala/ if supplied.
// Missing assets gracefully fall back to the built-in painterly Canvas 2D renderer.
export function lazyLoadKeralaLayers(onUpdate: (layers: LayerMap) => void): () => void {
  let cancelled = false;
  const loaded: LayerMap = {};

  LAYER_KEYS.forEach((key) => {
    const img = new Image();
    img.decoding = 'async';
    img.loading = 'lazy';
    img.onload = () => {
      if (cancelled) return;
      loaded[key] = img;
      onUpdate({ ...loaded });
    };
    img.onerror = () => {
      // Try .png fallback once if .webp is absent
      if (img.src.endsWith('.webp')) {
        img.src = `/assets/kerala/${key}.png`;
      }
    };
    img.src = `/assets/kerala/${key}.webp`;
  });

  return () => {
    cancelled = true;
  };
}

export interface BranchCherry {
  id: number;
  // Normalized anchor on branch
  anchorX: number;
  anchorY: number;
  ripeness: 'green' | 'yellow' | 'red';
  pickThreshold: number; // 0..1 within picking phase
  stemLen: number;
  radius: number;
  picked: boolean;
  tugAmount: number;
}

export interface PhysicsCherry {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  angle: number;
  omega: number;
  settled: boolean;
  thudPlayed: boolean;
}

export interface PhysicsBean {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  angle: number;
  omega: number;
  seed: number;
}

export interface AmbientParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  phase: number;
  kind: 'pollen' | 'leaf' | 'smoke' | 'ember';
  rot: number;
  vRot: number;
}

export function createInitialBranchCherries(): BranchCherry[] {
  const layout: Array<{ x: number; y: number; r: 'green' | 'yellow' | 'red' }> = [
    { x: 0.14, y: 0.25, r: 'red' },
    { x: 0.20, y: 0.29, r: 'green' },
    { x: 0.25, y: 0.22, r: 'red' },
    { x: 0.31, y: 0.27, r: 'yellow' },
    { x: 0.36, y: 0.20, r: 'red' },
    { x: 0.42, y: 0.28, r: 'red' },
    { x: 0.47, y: 0.21, r: 'green' },
    { x: 0.53, y: 0.26, r: 'red' },
    { x: 0.59, y: 0.22, r: 'yellow' },
    { x: 0.64, y: 0.29, r: 'red' },
    { x: 0.70, y: 0.23, r: 'red' },
    { x: 0.75, y: 0.28, r: 'green' },
    { x: 0.80, y: 0.21, r: 'red' },
    { x: 0.28, y: 0.34, r: 'red' },
    { x: 0.49, y: 0.33, r: 'red' },
    { x: 0.67, y: 0.34, r: 'red' },
  ];

  const redIndices = layout.filter((c) => c.r === 'red').length;
  let redSeen = 0;

  return layout.map((item, idx) => {
    const threshold =
      item.r === 'red' ? 0.06 + (redSeen++ / Math.max(redIndices, 1)) * 0.84 : 99;
    return {
      id: idx,
      anchorX: item.x,
      anchorY: item.y,
      ripeness: item.r,
      pickThreshold: threshold,
      stemLen: 18 + (idx % 3) * 5,
      radius: 9.5 + (idx % 3) * 1.1,
      picked: false,
      tugAmount: 0,
    };
  });
}

// Steps falling cherries inside a tapered wooden basket bounding region with realistic bounce & stacking
export function stepCherryPhysics(
  cherries: PhysicsCherry[],
  basketRect: { cx: number; topY: number; bottomY: number; topHalfW: number; botHalfW: number },
  dt: number,
  onFirstBounce?: () => void
): void {
  const gravity = 980;
  const substeps = 2;
  const subDt = dt / substeps;

  for (let s = 0; s < substeps; s++) {
    for (const c of cherries) {
      c.vy += gravity * subDt;
      c.x += c.vx * subDt;
      c.y += c.vy * subDt;
      c.angle += c.omega * subDt;

      // Floor collision
      const floorY = basketRect.bottomY - c.r;
      if (c.y > floorY) {
        c.y = floorY;
        if (!c.thudPlayed && Math.abs(c.vy) > 90) {
          c.thudPlayed = true;
          onFirstBounce?.();
        }
        c.vy = -c.vy * 0.26;
        c.vx *= 0.82;
        c.omega *= 0.72;
        if (Math.abs(c.vy) < 18) c.vy = 0;
      }

      // Tapered basket side walls when cherry is vertically inside basket
      if (c.y > basketRect.topY) {
        const depthRatio = Math.min(
          1,
          Math.max(0, (c.y - basketRect.topY) / Math.max(1, basketRect.bottomY - basketRect.topY))
        );
        const halfW =
          basketRect.topHalfW + (basketRect.botHalfW - basketRect.topHalfW) * depthRatio - c.r;
        const leftWall = basketRect.cx - halfW;
        const rightWall = basketRect.cx + halfW;

        if (c.x < leftWall) {
          c.x = leftWall;
          c.vx = Math.abs(c.vx) * 0.35;
        } else if (c.x > rightWall) {
          c.x = rightWall;
          c.vx = -Math.abs(c.vx) * 0.35;
        }
      }
    }

    // Pairwise circle collisions so cherries pile naturally inside basket
    for (let i = 0; i < cherries.length; i++) {
      for (let j = i + 1; j < cherries.length; j++) {
        const a = cherries[i];
        const b = cherries[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const minDist = a.r + b.r;
        const distSq = dx * dx + dy * dy;
        if (distSq > 0.001 && distSq < minDist * minDist) {
          const dist = Math.sqrt(distSq);
          const nx = dx / dist;
          const ny = dy / dist;
          const overlap = (minDist - dist) * 0.52;

          a.x -= nx * overlap;
          a.y -= ny * overlap;
          b.x += nx * overlap;
          b.y += ny * overlap;

          // Velocity impulse along normal
          const rvx = b.vx - a.vx;
          const rvy = b.vy - a.vy;
          const velAlongNormal = rvx * nx + rvy * ny;
          if (velAlongNormal < 0) {
            const restitution = 0.24;
            const impulse = -(1 + restitution) * velAlongNormal * 0.5;
            a.vx -= impulse * nx;
            a.vy -= impulse * ny;
            b.vx += impulse * nx;
            b.vy += impulse * ny;

            if (!a.thudPlayed && Math.abs(velAlongNormal) > 120) {
              a.thudPlayed = true;
              onFirstBounce?.();
            }
          }
          a.vx *= 0.96;
          b.vx *= 0.96;
        }
      }
    }
  }
}

// Steps roasted beans pouring and piling in the copper cooling tray
export function stepTrayBeanPhysics(
  beans: PhysicsBean[],
  trayRect: { cx: number; topY: number; bottomY: number; halfW: number },
  dt: number
): void {
  const gravity = 920;
  for (const b of beans) {
    b.vy += gravity * dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.angle += b.omega * dt;

    const floorY = trayRect.bottomY - b.r;
    if (b.y > floorY) {
      b.y = floorY;
      b.vy = -b.vy * 0.28;
      b.vx *= 0.8;
      b.omega *= 0.65;
    }

    const left = trayRect.cx - trayRect.halfW + b.r;
    const right = trayRect.cx + trayRect.halfW - b.r;
    if (b.x < left) {
      b.x = left;
      b.vx = Math.abs(b.vx) * 0.35;
    } else if (b.x > right) {
      b.x = right;
      b.vx = -Math.abs(b.vx) * 0.35;
    }
  }

  for (let i = 0; i < beans.length; i++) {
    for (let j = i + 1; j < beans.length; j++) {
      const a = beans[i];
      const b = beans[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const minD = a.r + b.r;
      const d2 = dx * dx + dy * dy;
      if (d2 > 0.001 && d2 < minD * minD) {
        const d = Math.sqrt(d2);
        const nx = dx / d;
        const ny = dy / d;
        const push = (minD - d) * 0.5;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
        a.vx *= 0.94;
        b.vx *= 0.94;
      }
    }
  }
}
