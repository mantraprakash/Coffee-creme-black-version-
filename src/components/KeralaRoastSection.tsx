import { useEffect, useRef, useState } from 'react';
import { Flame, Hand, MapPin, RotateCcw, Sparkles } from 'lucide-react';
import { coffeeAudio } from '../audio/CoffeeAudio';
import type { CoffeeEstate } from '../data/coffeeData';
import { IndiaCoffeeBelt } from './IndiaCoffeeBelt';

type StageMode = 'harvest' | 'roast' | 'map';

interface FallingCherry {
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetX: number;
  targetY: number;
  progress: number;
  size: number;
}

interface RoasterBean {
  angle: number;
  radius: number;
  speed: number;
  rot: number;
  rotSpeed: number;
  scale: number;
}

function lerpColor(a: [number, number, number], b: [number, number, number], t: number): string {
  const clamp = Math.max(0, Math.min(1, t));
  const r = Math.round(a[0] + (b[0] - a[0]) * clamp);
  const g = Math.round(a[1] + (b[1] - a[1]) * clamp);
  const bl = Math.round(a[2] + (b[2] - a[2]) * clamp);
  return `rgb(${r}, ${g}, ${bl})`;
}

interface KeralaRoastSectionProps {
  selectedEstateId: CoffeeEstate['id'];
  onSelectEstate: (estate: CoffeeEstate) => void;
  onOpenStory: () => void;
}

export function KeralaRoastSection({
  selectedEstateId,
  onSelectEstate,
  onOpenStory,
}: KeralaRoastSectionProps) {
  const [mode, setMode] = useState<StageMode>('harvest');
  const [pickedCount, setPickedCount] = useState(24);
  const [roastProgress, setRoastProgress] = useState(0.58);
  const [autoRoasting, setAutoRoasting] = useState(true);

  const harvestCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const roastCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const cherriesRef = useRef<FallingCherry[]>([]);
  const pickImpulseRef = useRef(0);
  const lastCrackRef = useRef(0);

  const triggerPickBurst = () => {
    pickImpulseRef.current += 6;
    setPickedCount((c) => c + 6);
    coffeeAudio.playCherryPick();
  };

  useEffect(() => {
    if (!autoRoasting || mode !== 'roast') return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      setRoastProgress((prev) => {
        const next = prev + dt * 0.085;
        // Trigger subtle first-crack audio pops between 190°C and 212°C
        if (next > 0.72 && next < 0.9 && now - lastCrackRef.current > 420) {
          lastCrackRef.current = now;
          coffeeAudio.playRoastCrack();
        }
        return next > 1 ? 0.08 : next;
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [autoRoasting, mode]);

  useEffect(() => {
    const canvas = harvestCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    let time = 0;
    let spawnTimer = 0;

    const bushPositions = [
      { x: 0.16, y: 0.72, s: 1.0 },
      { x: 0.34, y: 0.67, s: 0.92 },
      { x: 0.52, y: 0.74, s: 1.08 },
      { x: 0.25, y: 0.83, s: 1.15 },
      { x: 0.64, y: 0.82, s: 1.05 },
    ];

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(300, Math.floor(rect.width * dpr));
      canvas.height = Math.max(240, Math.floor(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const spawnCherry = (w: number, h: number) => {
      const bush = bushPositions[Math.floor(Math.random() * bushPositions.length)];
      const bx = bush.x * w + (Math.random() - 0.5) * 46;
      const by = bush.y * h - 18 + (Math.random() - 0.5) * 26;
      cherriesRef.current.push({
        x: bx,
        y: by,
        vx: (w * 0.82 - bx) * 0.02,
        vy: -2.2 - Math.random() * 1.4,
        targetX: w * 0.82 + (Math.random() - 0.5) * 26,
        targetY: h * 0.81,
        progress: 0,
        size: 4.5 + Math.random() * 2.2,
      });
    };

    const draw = () => {
      raf = requestAnimationFrame(draw);
      time += 0.018;
      spawnTimer += 0.018;

      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (!w || !h) return;

      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#1c0f08');
      sky.addColorStop(0.5, '#3b2112');
      sky.addColorStop(1, '#f2e5d3');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      const sunGrad = ctx.createRadialGradient(w * 0.72, h * 0.25, 8, w * 0.72, h * 0.25, 135);
      sunGrad.addColorStop(0, 'rgba(250, 244, 232, 0.92)');
      sunGrad.addColorStop(0.35, 'rgba(232, 193, 140, 0.35)');
      sunGrad.addColorStop(1, 'rgba(232, 193, 140, 0)');
      ctx.fillStyle = sunGrad;
      ctx.beginPath();
      ctx.arc(w * 0.72, h * 0.25, 135, 0, Math.PI * 2);
      ctx.fill();

      const hills = [
        { base: 0.44, amp: 24, freq: 0.008, color: '#2b180d', speed: 0.2 },
        { base: 0.56, amp: 28, freq: 0.011, color: '#3e2313', speed: 0.35 },
        { base: 0.68, amp: 20, freq: 0.014, color: '#54321d', speed: 0.5 },
      ];

      hills.forEach((hill, idx) => {
        ctx.fillStyle = hill.color;
        ctx.beginPath();
        ctx.moveTo(0, h);
        for (let x = 0; x <= w; x += 12) {
          const y =
            h * hill.base +
            Math.sin(x * hill.freq + idx * 1.9 + time * 0.08 * hill.speed) * hill.amp +
            Math.cos(x * hill.freq * 0.5 - idx) * 12;
          ctx.lineTo(x, y);
        }
        ctx.lineTo(w, h);
        ctx.closePath();
        ctx.fill();

        const mistGrad = ctx.createLinearGradient(0, h * hill.base - 15, 0, h * hill.base + 38);
        mistGrad.addColorStop(0, 'rgba(242, 229, 211, 0)');
        mistGrad.addColorStop(0.5, 'rgba(242, 229, 211, 0.16)');
        mistGrad.addColorStop(1, 'rgba(242, 229, 211, 0)');
        ctx.fillStyle = mistGrad;
        ctx.fillRect(0, h * hill.base - 15, w, 53);
      });

      ctx.fillStyle = '#24140a';
      ctx.beginPath();
      ctx.moveTo(0, h * 0.72);
      ctx.quadraticCurveTo(w * 0.45, h * 0.66, w, h * 0.75);
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(242, 229, 211, 0.14)';
      ctx.lineWidth = 1.2;
      for (let tLine = 0; tLine < 3; tLine++) {
        ctx.beginPath();
        const yOff = h * (0.76 + tLine * 0.075);
        ctx.moveTo(0, yOff);
        ctx.quadraticCurveTo(w * 0.5, yOff - 14, w, yOff + 10);
        ctx.stroke();
      }

      bushPositions.forEach((b, idx) => {
        const bx = b.x * w;
        const by = b.y * h;
        const sway = Math.sin(time * 1.8 + idx * 1.3) * 3.5;

        const clusters = [
          { dx: -16, dy: -8, r: 18 * b.s, col: '#2f3e24' },
          { dx: 14, dy: -6, r: 17 * b.s, col: '#3a4b2c' },
          { dx: 0, dy: -20, r: 21 * b.s, col: '#455935' },
        ];
        clusters.forEach((c) => {
          ctx.fillStyle = c.col;
          ctx.beginPath();
          ctx.arc(bx + c.dx + sway, by + c.dy, c.r, 0, Math.PI * 2);
          ctx.fill();
        });

        for (let k = 0; k < 5; k++) {
          const cx = bx + (k - 2) * 10 + sway * 1.1;
          const cy = by - 14 + Math.sin(k * 2.1 + idx) * 9;
          ctx.fillStyle = k % 3 === 0 ? '#d89f5c' : '#b83b28';
          ctx.beginPath();
          ctx.arc(cx, cy, 3.6, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.45)';
          ctx.beginPath();
          ctx.arc(cx - 1, cy - 1, 1.1, 0, Math.PI * 2);
          ctx.fill();
        }
      });

      if (spawnTimer > 0.75) {
        spawnTimer = 0;
        spawnCherry(w, h);
        setPickedCount((c) => c + 1);
      }
      if (pickImpulseRef.current > 0) {
        pickImpulseRef.current -= 1;
        spawnCherry(w, h);
      }

      const basketX = w * 0.82;
      const basketY = h * 0.83;
      ctx.fillStyle = '#c89b62';
      ctx.beginPath();
      ctx.moveTo(basketX - 34, basketY - 12);
      ctx.lineTo(basketX + 34, basketY - 12);
      ctx.lineTo(basketX + 24, basketY + 26);
      ctx.lineTo(basketX - 24, basketY + 26);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#6b4223';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#e7cfab';
      ctx.beginPath();
      ctx.ellipse(basketX, basketY - 12, 35, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      for (let m = -22; m <= 22; m += 7) {
        ctx.fillStyle = m % 2 === 0 ? '#a83322' : '#d68f49';
        ctx.beginPath();
        ctx.arc(basketX + m, basketY - 13 - Math.cos(m * 0.08) * 5, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }

      cherriesRef.current = cherriesRef.current.filter((ch) => {
        ch.progress += 0.022;
        const p = ch.progress;
        if (p >= 1) return false;

        const startX = ch.x;
        const startY = ch.y;
        const curX = startX + (ch.targetX - startX) * p;
        const arc = Math.sin(p * Math.PI) * 72;
        const curY = startY + (ch.targetY - startY) * p - arc;

        ctx.strokeStyle = 'rgba(242, 229, 211, 0.35)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(curX - 6, curY + 4);
        ctx.lineTo(curX, curY);
        ctx.stroke();

        ctx.fillStyle = '#c73e29';
        ctx.beginPath();
        ctx.arc(curX, curY, ch.size, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = 'rgba(255, 248, 236, 0.6)';
        ctx.beginPath();
        ctx.arc(curX - 1.3, curY - 1.3, 1.4, 0, Math.PI * 2);
        ctx.fill();
        return true;
      });
    };

    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, []);

  useEffect(() => {
    const canvas = roastCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const beans: RoasterBean[] = Array.from({ length: 42 }, (_, i) => ({
      angle: (i / 42) * Math.PI * 2,
      radius: 22 + (i % 5) * 15,
      speed: 1.4 + (i % 4) * 0.35,
      rot: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() - 0.5) * 0.08,
      scale: 0.8 + (i % 3) * 0.16,
    }));

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(300, Math.floor(rect.width * dpr));
      canvas.height = Math.max(240, Math.floor(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    let raf = 0;
    let time = 0;

    const draw = () => {
      raf = requestAnimationFrame(draw);
      time += 0.016;

      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (!w || !h) return;

      ctx.fillStyle = '#150a05';
      ctx.fillRect(0, 0, w, h);

      const cx = w * 0.5;
      const cy = h * 0.48;
      const drumR = Math.min(w, h) * 0.33;

      const heatGlow = ctx.createRadialGradient(cx, cy + drumR * 0.7, 10, cx, cy, drumR * 1.45);
      heatGlow.addColorStop(0, `rgba(216, 132, 56, ${0.18 + roastProgress * 0.32})`);
      heatGlow.addColorStop(0.6, 'rgba(130, 62, 22, 0.12)');
      heatGlow.addColorStop(1, 'rgba(21, 10, 5, 0)');
      ctx.fillStyle = heatGlow;
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = '#d89f5c';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(cx, cy, drumR + 8, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#211109';
      ctx.beginPath();
      ctx.arc(cx, cy, drumR, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(time * 1.4);
      ctx.strokeStyle = 'rgba(242, 229, 211, 0.18)';
      ctx.lineWidth = 3;
      for (let p = 0; p < 3; p++) {
        ctx.rotate((Math.PI * 2) / 3);
        ctx.beginPath();
        ctx.moveTo(drumR * 0.25, 0);
        ctx.lineTo(drumR * 0.94, 0);
        ctx.stroke();
      }
      ctx.restore();

      const beanColor =
        roastProgress < 0.35
          ? lerpColor([164, 178, 134], [222, 186, 132], roastProgress / 0.35)
          : roastProgress < 0.7
          ? lerpColor([222, 186, 132], [148, 82, 36], (roastProgress - 0.35) / 0.35)
          : lerpColor([148, 82, 36], [42, 18, 8], (roastProgress - 0.7) / 0.3);

      beans.forEach((b, idx) => {
        b.angle += b.speed * 0.018 * (0.8 + roastProgress * 0.5);
        b.rot += b.rotSpeed;

        const bx = cx + Math.cos(b.angle) * (b.radius * (drumR / 100));
        const by =
          cy +
          Math.sin(b.angle) * (b.radius * 0.85 * (drumR / 100)) +
          Math.abs(Math.sin(time * 3 + idx)) * 6 +
          drumR * 0.12;

        const dx = bx - cx;
        const dy = by - cy;
        const dist = Math.hypot(dx, dy);
        const maxD = drumR - 14;
        const fx = dist > maxD ? cx + (dx / dist) * maxD : bx;
        const fy = dist > maxD ? cy + (dy / dist) * maxD : by;

        ctx.save();
        ctx.translate(fx, fy);
        ctx.rotate(b.rot);
        ctx.scale(b.scale, b.scale);

        ctx.fillStyle = beanColor;
        ctx.beginPath();
        ctx.ellipse(0, 0, 10, 6.5, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = 'rgba(15, 7, 4, 0.55)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(-7, 0);
        ctx.bezierCurveTo(-2, -2, 2, 2, 7, 0);
        ctx.stroke();

        ctx.restore();
      });

      if (roastProgress > 0.45) {
        for (let s = 0; s < 8; s++) {
          const sp = (time * 0.45 + s / 8) % 1;
          const sx = cx + Math.sin(time * 2 + s * 2.1) * (drumR * 0.5);
          const sy = cy - drumR * 0.9 - sp * 46;
          ctx.fillStyle = `rgba(242, 229, 211, ${(1 - sp) * 0.35})`;
          ctx.beginPath();
          ctx.arc(sx, sy, 2 + sp * 4, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      const flameY = cy + drumR + 22;
      for (let f = -3; f <= 3; f++) {
        const fx = cx + f * 16;
        const fh = (10 + Math.sin(time * 12 + f) * 4) * (0.4 + roastProgress * 0.8);
        ctx.fillStyle = 'rgba(216, 159, 92, 0.85)';
        ctx.beginPath();
        ctx.moveTo(fx - 4, flameY);
        ctx.quadraticCurveTo(fx, flameY - fh, fx + 4, flameY);
        ctx.fill();
      }
    };

    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, [roastProgress]);

  const tempC = Math.round(28 + roastProgress * 192);
  const roastStageName =
    roastProgress < 0.25
      ? 'Green Drying Phase'
      : roastProgress < 0.55
      ? 'Maillard · Warm Cream'
      : roastProgress < 0.8
      ? 'First Crack · Cinnamon'
      : 'Dark Espresso Development';

  return (
    <section id="kerala" className="section section-kerala">
      <div className="container">
        <div className="kerala-cream-shell">
          <div className="kerala-header-row">
            <div>
              <div className="eyebrow-row">
                <span className="mono-tag dark-accent">02 / KERALA HARVEST · ROAST · BELT MAP</span>
                <span className="mono-tag dark-muted">WESTERN GHATS · 1,180–1,480M</span>
              </div>
              <h2 className="kerala-title">
                From Misty <span className="serif-italic-dark">Kerala Estates</span> to Glowing Drum.
              </h2>
              <p className="kerala-lead">
                Hand-picked ripe crimson cherries from shade-grown Western Ghats slopes, roasted in small batches and mapped across South India&apos;s iconic coffee belt.
              </p>
            </div>

            <div className="kerala-header-actions">
              <button
                type="button"
                className="btn-story-launch"
                onClick={onOpenStory}
              >
                <Sparkles size={15} />
                Open Interactive Kerala Story
              </button>

              <div className="kerala-mode-switch" role="tablist" aria-label="Estate or Roast view">
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'harvest'}
                className={`kerala-mode-btn ${mode === 'harvest' ? 'is-active' : ''}`}
                onClick={() => {
                  setMode('harvest');
                  coffeeAudio.playCeramicClink();
                }}
              >
                <Hand size={15} />
                Kerala Harvest
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'roast'}
                className={`kerala-mode-btn ${mode === 'roast' ? 'is-active' : ''}`}
                onClick={() => {
                  setMode('roast');
                  coffeeAudio.playCeramicClink();
                }}
              >
                <Flame size={15} />
                Bean Roaster
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'map'}
                className={`kerala-mode-btn ${mode === 'map' ? 'is-active' : ''}`}
                onClick={() => {
                  setMode('map');
                  coffeeAudio.playCeramicClink();
                }}
              >
                <MapPin size={15} />
                India Belt Map
              </button>
            </div>
            </div>
          </div>

          {mode === 'map' ? (
            <IndiaCoffeeBelt
              selectedEstateId={selectedEstateId}
              onSelectEstate={(estate) => {
                onSelectEstate(estate);
                coffeeAudio.playCeramicClink();
              }}
            />
          ) : (
            <div className="kerala-grid">
              <div className="kerala-stage-card">
                <div className={mode === 'harvest' ? 'stage-pane is-visible' : 'stage-pane is-hidden'}>
                  <canvas ref={harvestCanvasRef} className="kerala-canvas" />
                  <div className="stage-overlay-bar">
                    <div>
                      <span className="mono-label light">KERALA ESTATE TELEMETRY</span>
                      <strong>{pickedCount} Ripe Cherries Hand-Picked</strong>
                    </div>
                    <button type="button" className="btn-cream-mini" onClick={triggerPickBurst}>
                      <Sparkles size={14} />
                      Pick Fresh Batch
                    </button>
                  </div>
                </div>

                <div className={mode === 'roast' ? 'stage-pane is-visible' : 'stage-pane is-hidden'}>
                  <canvas ref={roastCanvasRef} className="kerala-canvas" />
                  <div className="stage-overlay-bar">
                    <div>
                      <span className="mono-label light">DRUM CORE TEMPERATURE</span>
                      <strong>{tempC} °C · {roastStageName}</strong>
                    </div>
                    <button
                      type="button"
                      className="btn-cream-mini"
                      onClick={() => setAutoRoasting((v) => !v)}
                    >
                      <RotateCcw size={14} />
                      {autoRoasting ? 'Pause Drum' : 'Auto Roast'}
                    </button>
                  </div>
                </div>
              </div>

              <div className="kerala-info-col">
                <div className="kerala-step-card">
                  <span className="mono-label dark">STAGE 01 · WESTERN GHATS, KERALA</span>
                  <h3>Shade-Grown Arabica &amp; Monsoon Robusta</h3>
                  <p>
                    Grown beneath pepper vines and cardamom canopy across Wayanad and Munnar hills. Only deep-ruby cherries are selectively hand-picked into woven bamboo baskets.
                  </p>
                  <div className="kerala-mini-stats">
                    <div>
                      <span>ELEVATION</span>
                      <strong>1,250–1,480 m</strong>
                    </div>
                    <div>
                      <span>HARVEST</span>
                      <strong>100% Hand-Picked</strong>
                    </div>
                  </div>
                </div>

                <div className="kerala-step-card">
                  <div className="roast-slider-head">
                    <span className="mono-label dark">STAGE 02 · ROAST CURVE CONTROL</span>
                    <span className="mono-tag dark-accent">{tempC}°C</span>
                  </div>
                  <h3>{roastStageName}</h3>
                  <input
                    type="range"
                    min={0.05}
                    max={1}
                    step={0.01}
                    value={roastProgress}
                    aria-label="Roast level progress"
                    className="roast-range-slider"
                    onChange={(e) => {
                      setAutoRoasting(false);
                      setMode('roast');
                      setRoastProgress(parseFloat(e.target.value));
                    }}
                  />
                  <div className="roast-scale-labels">
                    <span>Raw Cream</span>
                    <span>Golden</span>
                    <span>1st Crack</span>
                    <span>Dark Roast</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
