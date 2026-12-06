import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { ArrowLeft, ArrowRight, Volume2, VolumeX } from 'lucide-react';
import { keralaStoryAudio } from '../audio/KeralaStoryAudio';
import {
  createInitialBranchCherries,
  lazyLoadKeralaLayers,
  stepCherryPhysics,
  stepTrayBeanPhysics,
  type AmbientParticle,
  type BranchCherry,
  type LayerMap,
  type PhysicsBean,
  type PhysicsCherry,
} from '../story/keralaPhysics';

gsap.registerPlugin(ScrollTrigger);

interface KeralaStoryPageProps {
  onExitToAtelier: (targetSection?: 'hero' | 'taste') => void;
}

function rgbMix(a: [number, number, number], b: [number, number, number], t: number): string {
  const c = Math.max(0, Math.min(1, t));
  return `rgb(${Math.round(a[0] + (b[0] - a[0]) * c)}, ${Math.round(
    a[1] + (b[1] - a[1]) * c
  )}, ${Math.round(a[2] + (b[2] - a[2]) * c)})`;
}

// Smooth roast stage color ramp: Green -> Yellow -> Light Brown -> 1st Crack -> Medium -> Dark
function getRoastBeanColor(roastT: number): string {
  const t = Math.max(0, Math.min(1, roastT));
  if (t < 0.22) return rgbMix([136, 162, 108], [218, 190, 114], t / 0.22); // Green -> Yellow
  if (t < 0.45) return rgbMix([218, 190, 114], [178, 116, 62], (t - 0.22) / 0.23); // Yellow -> Light Brown
  if (t < 0.68) return rgbMix([178, 116, 62], [116, 64, 30], (t - 0.45) / 0.23); // 1st Crack -> Medium
  return rgbMix([116, 64, 30], [40, 19, 9], (t - 0.68) / 0.32); // Medium -> Dark
}

export function KeralaStoryPage({ onExitToAtelier }: KeralaStoryPageProps) {
  const scrollTrackRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const layersRef = useRef<LayerMap>({});

  const progressRef = useRef(0);
  const [storyProgress, setStoryProgress] = useState(0);
  const [cherriesPicked, setCherriesPicked] = useState(0);
  const [counterVisible, setCounterVisible] = useState(false);
  const [audioOn, setAudioOn] = useState(false);

  const idleCounterTimerRef = useRef<number | null>(null);
  const branchCherriesRef = useRef<BranchCherry[]>(createInitialBranchCherries());
  const basketCherriesRef = useRef<PhysicsCherry[]>([]);
  const trayBeansRef = useRef<PhysicsBean[]>([]);
  const particlesRef = useRef<AmbientParticle[]>([]);
  const branchRecoilRef = useRef(0);
  const leafShiverRef = useRef(0);
  const lastPickTimeRef = useRef(0);
  const handTargetRef = useRef({ x: 0.78, y: 0.08, pinch: 0 });
  const crackFlagsRef = useRef({ first: false, second: false });
  const traySpawnedRef = useRef(false);

  // Lazy-load optional user-painted WebP/PNG parallax layers
  useEffect(() => {
    const cancel = lazyLoadKeralaLayers((loaded) => {
      layersRef.current = loaded;
    });
    return () => {
      cancel();
      keralaStoryAudio.stopAmbient();
    };
  }, []);

  // GSAP ScrollTrigger + Lenis Smooth Scroll driving storyProgress (0..1)
  useEffect(() => {
    const track = scrollTrackRef.current;
    if (!track) return;

    window.scrollTo(0, 0);
    const lenis = new Lenis({
      duration: 1.2,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
    });

    lenis.on('scroll', ScrollTrigger.update);

    const tickerFn = (time: number) => {
      lenis.raf(time * 1000);
    };
    gsap.ticker.add(tickerFn);
    gsap.ticker.lagSmoothing(0);

    const trigger = ScrollTrigger.create({
      trigger: track,
      start: 'top top',
      end: 'bottom bottom',
      scrub: 0.65,
      onUpdate: (self) => {
        progressRef.current = self.progress;
        setStoryProgress(self.progress);
      },
    });

    return () => {
      trigger.kill();
      gsap.ticker.remove(tickerFn);
      lenis.destroy();
    };
  }, []);

  // Show fading cherry counter softly and hide after 2.4s idle
  const bumpCherryCounter = (count: number) => {
    setCherriesPicked(count);
    setCounterVisible(true);
    if (idleCounterTimerRef.current) window.clearTimeout(idleCounterTimerRef.current);
    idleCounterTimerRef.current = window.setTimeout(() => {
      setCounterVisible(false);
    }, 2400);
  };

  // Manual click on canvas to pluck nearest ripe cherry during Picking chapter
  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const p = progressRef.current;
    if (p > 0.54) return;

    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const w = rect.width;
    const h = rect.height;

    const target = branchCherriesRef.current.find((c) => {
      if (c.picked || c.ripeness !== 'red') return false;
      const cx = c.anchorX * w;
      const cy = c.anchorY * h + c.stemLen;
      return Math.hypot(mx - cx, my - cy) < 34;
    });

    if (target) {
      target.picked = true;
      target.tugAmount = 1;
      branchRecoilRef.current = 1;
      leafShiverRef.current = 1;
      handTargetRef.current = { x: target.anchorX, y: target.anchorY, pinch: 1 };
      keralaStoryAudio.playPluck();

      basketCherriesRef.current.push({
        id: target.id,
        x: target.anchorX * w,
        y: target.anchorY * h + target.stemLen,
        vx: (w * 0.5 - target.anchorX * w) * 0.25 + (Math.random() - 0.5) * 35,
        vy: 30,
        r: target.radius,
        angle: Math.random() * Math.PI * 2,
        omega: (Math.random() - 0.5) * 6,
        settled: false,
        thudPlayed: false,
      });
      bumpCherryCounter(basketCherriesRef.current.length);
    }
  };

  // Main 60 FPS Ghibli Canvas 2D Parallax + Physics + Roastery Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Seed ambient pollen, falling leaf & roastery smoke pools
    particlesRef.current = Array.from({ length: 34 }, (_, i) => ({
      x: Math.random(),
      y: Math.random(),
      vx: 0.012 + Math.random() * 0.02,
      vy: (Math.random() - 0.5) * 0.01,
      size: 1.8 + Math.random() * 2.8,
      alpha: 0.25 + Math.random() * 0.5,
      phase: i * 0.7,
      kind: i === 0 ? 'leaf' : 'pollen',
      rot: Math.random() * Math.PI * 2,
      vRot: 0.8 + Math.random() * 0.8,
    }));

    const drumBeans = Array.from({ length: 44 }, (_, i) => ({
      angle: (i / 44) * Math.PI * 2,
      radius: 0.22 + (i % 5) * 0.14,
      speed: 1.2 + (i % 4) * 0.3,
      rot: Math.random() * Math.PI * 2,
      scale: 0.85 + (i % 3) * 0.14,
    }));

    const smokePuffs: Array<{ x: number; y: number; r: number; alpha: number; vx: number; vy: number }> = [];

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = window.innerWidth;
      const h = window.innerHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    let raf = 0;
    let lastTime = performance.now();
    let elapsed = 0;

    const drawLayerOrFallback = (
      key: keyof LayerMap,
      offsetX: number,
      offsetY: number,
      w: number,
      h: number,
      fallback: () => void
    ) => {
      const img = layersRef.current[key];
      if (img && img.complete && img.naturalWidth > 0) {
        ctx.save();
        ctx.translate(offsetX, offsetY);
        ctx.drawImage(img, 0, 0, w, h);
        ctx.restore();
      } else {
        fallback();
      }
    };

    const render = (now: number) => {
      raf = requestAnimationFrame(render);
      const dt = Math.min((now - lastTime) / 1000, 0.04);
      lastTime = now;
      elapsed += dt;

      const w = window.innerWidth;
      const h = window.innerHeight;
      const p = progressRef.current;

      // Chapter ratios
      const pickingT = Math.max(0, Math.min(1, (p - 0.12) / 0.36)); // 0.12 -> 0.48
      const transitionT = Math.max(0, Math.min(1, (p - 0.48) / 0.18)); // 0.48 -> 0.66
      const roasteryMix = Math.max(0, Math.min(1, (p - 0.54) / 0.12)); // cross-fade outdoor -> indoor
      const roastT = Math.max(0, Math.min(1, (p - 0.66) / 0.24)); // 0.66 -> 0.90
      const trayOpenT = Math.max(0, Math.min(1, (p - 0.88) / 0.10)); // 0.88 -> 0.98

      keralaStoryAudio.setEnvironmentTone(roasteryMix);

      // Sync cherries picked with scroll position (supports scrolling forward & subtle reset if scrolled back to start)
      if (p < 0.08 && basketCherriesRef.current.length > 0) {
        branchCherriesRef.current.forEach((c) => {
          c.picked = false;
          c.tugAmount = 0;
        });
        basketCherriesRef.current = [];
        setCherriesPicked(0);
      }

      branchCherriesRef.current.forEach((ch) => {
        if (!ch.picked && ch.ripeness === 'red' && pickingT >= ch.pickThreshold) {
          ch.picked = true;
          ch.tugAmount = 1;
          branchRecoilRef.current = 1;
          leafShiverRef.current = 1;
          lastPickTimeRef.current = elapsed;
          handTargetRef.current = { x: ch.anchorX, y: ch.anchorY, pinch: 1 };
          keralaStoryAudio.playPluck();

          // Multiply each branch pluck into 4–5 rich cherries dropping so basket fills generously!
          const batchCount = 5;
          for (let b = 0; b < batchCount; b++) {
            basketCherriesRef.current.push({
              id: ch.id * 10 + b,
              x: ch.anchorX * w + (b - 2) * 7,
              y: ch.anchorY * h + ch.stemLen + b * 4,
              vx: (w * 0.5 - ch.anchorX * w) * 0.22 + (Math.random() - 0.5) * 45,
              vy: 25 + b * 12,
              r: ch.radius * (0.88 + (b % 2) * 0.14),
              angle: Math.random() * Math.PI * 2,
              omega: (Math.random() - 0.5) * 6,
              settled: false,
              thudPlayed: b > 0,
            });
          }
          bumpCherryCounter(basketCherriesRef.current.length);
        }
        ch.tugAmount *= Math.exp(-8 * dt);
      });

      branchRecoilRef.current *= Math.exp(-6.5 * dt);
      leafShiverRef.current *= Math.exp(-5.0 * dt);

      // First & second crack triggers during roasting
      if (roastT > 0.45 && !crackFlagsRef.current.first) {
        crackFlagsRef.current.first = true;
        keralaStoryAudio.playCrackPop(false);
        for (let i = 0; i < 10; i++) {
          smokePuffs.push({
            x: w * 0.5 + (Math.random() - 0.5) * 60,
            y: h * 0.44,
            r: 12 + Math.random() * 14,
            alpha: 0.55,
            vx: (Math.random() - 0.5) * 24,
            vy: -36 - Math.random() * 30,
          });
        }
      } else if (roastT < 0.35) {
        crackFlagsRef.current.first = false;
      }

      if (roastT > 0.85 && !crackFlagsRef.current.second) {
        crackFlagsRef.current.second = true;
        keralaStoryAudio.playCrackPop(true);
      } else if (roastT < 0.75) {
        crackFlagsRef.current.second = false;
      }

      // Spawn roasted beans tumbling into cooling tray when drum opens
      if (trayOpenT > 0.12 && !traySpawnedRef.current) {
        traySpawnedRef.current = true;
        trayBeansRef.current = Array.from({ length: 68 }, (_, i) => ({
          x: w * 0.5 + (Math.random() - 0.5) * 70,
          y: h * 0.54 - (i % 8) * 10,
          vx: (Math.random() - 0.5) * 140,
          vy: 40 + (i % 5) * 28,
          r: 7.5 + (i % 3) * 1.1,
          angle: Math.random() * Math.PI * 2,
          omega: (Math.random() - 0.5) * 7,
          seed: i,
        }));
      } else if (trayOpenT < 0.05) {
        traySpawnedRef.current = false;
        trayBeansRef.current = [];
      }

      // Clear frame
      ctx.clearRect(0, 0, w, h);

      // ==========================================================
      // PART A: OUTDOOR KERALA WATERCOLOUR HILLS & PICKING SCENE
      // ==========================================================
      if (roasteryMix < 0.99) {
        ctx.save();
        ctx.globalAlpha = 1 - roasteryMix;

        const hillDrift = p * w * 0.42 + transitionT * w * 0.32;

        // 1. Sky Dawn Layer
        drawLayerOrFallback('sky-dawn', 0, 0, w, h, () => {
          const sky = ctx.createLinearGradient(0, 0, 0, h);
          sky.addColorStop(0, '#e8cfa6');
          sky.addColorStop(0.35, '#f6e7cb');
          sky.addColorStop(0.7, '#d5d9ba');
          sky.addColorStop(1, '#85986d');
          ctx.fillStyle = sky;
          ctx.fillRect(0, 0, w, h);

          // Watercolour golden sun halo
          const sunX = w * 0.76 - hillDrift * 0.08;
          const sunY = h * 0.24;
          const sun = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, Math.min(w, h) * 0.42);
          sun.addColorStop(0, 'rgba(255, 251, 236, 0.95)');
          sun.addColorStop(0.28, 'rgba(247, 213, 149, 0.48)');
          sun.addColorStop(1, 'rgba(247, 213, 149, 0)');
          ctx.fillStyle = sun;
          ctx.beginPath();
          ctx.arc(sunX, sunY, Math.min(w, h) * 0.42, 0, Math.PI * 2);
          ctx.fill();

          // Soft drifting watercolour clouds
          for (let c = 0; c < 4; c++) {
            const cx = ((w * (0.15 + c * 0.28) + elapsed * (6 + c * 2)) % (w + 260)) - 130;
            const cy = h * (0.14 + (c % 2) * 0.08);
            ctx.fillStyle = 'rgba(255, 250, 240, 0.45)';
            ctx.beginPath();
            ctx.ellipse(cx, cy, 90, 24, 0, 0, Math.PI * 2);
            ctx.ellipse(cx + 42, cy - 10, 56, 20, 0, 0, Math.PI * 2);
            ctx.fill();
          }

          // Distant silhouette birds gliding gently
          ctx.strokeStyle = 'rgba(72, 54, 42, 0.55)';
          ctx.lineWidth = 1.6;
          for (let b = 0; b < 4; b++) {
            const bx = ((w * (0.18 + b * 0.14) + elapsed * 18) % (w + 100)) - 50;
            const by = h * (0.19 + Math.sin(elapsed * 2 + b) * 0.015 + b * 0.02);
            const wing = Math.sin(elapsed * 5 + b * 1.4) * 4;
            ctx.beginPath();
            ctx.moveTo(bx - 8, by + wing);
            ctx.quadraticCurveTo(bx - 3, by - 4, bx, by);
            ctx.quadraticCurveTo(bx + 3, by - 4, bx + 8, by + wing);
            ctx.stroke();
          }
        });

        // 2. Far Western Ghats Hills
        drawLayerOrFallback('hills-far', -hillDrift * 0.18, 0, w * 1.25, h, () => {
          ctx.fillStyle = '#768d76';
          ctx.beginPath();
          ctx.moveTo(0, h);
          for (let x = 0; x <= w; x += 24) {
            const y =
              h * 0.44 +
              Math.sin((x + hillDrift * 0.18) * 0.0045) * 46 +
              Math.cos((x + hillDrift * 0.18) * 0.002) * 24;
            ctx.lineTo(x, y);
          }
          ctx.lineTo(w, h);
          ctx.closePath();
          ctx.fill();

          // Soft cream valley mist
          const mist = ctx.createLinearGradient(0, h * 0.4, 0, h * 0.62);
          mist.addColorStop(0, 'rgba(248, 240, 224, 0)');
          mist.addColorStop(0.5, 'rgba(248, 240, 224, 0.36)');
          mist.addColorStop(1, 'rgba(248, 240, 224, 0)');
          ctx.fillStyle = mist;
          ctx.fillRect(0, h * 0.4, w, h * 0.24);
        });

        // 3. Mid Lush Terraced Coffee Hills
        drawLayerOrFallback('hills-mid', -hillDrift * 0.38, 0, w * 1.35, h, () => {
          ctx.fillStyle = '#4e6b40';
          ctx.beginPath();
          ctx.moveTo(0, h);
          for (let x = 0; x <= w; x += 20) {
            const y =
              h * 0.56 +
              Math.sin((x + hillDrift * 0.38) * 0.0065 + 1.2) * 38 +
              Math.cos((x + hillDrift * 0.38) * 0.003) * 18;
            ctx.lineTo(x, y);
          }
          ctx.lineTo(w, h);
          ctx.closePath();
          ctx.fill();

          // Painterly shade trees dotted along ridge
          for (let t = 0; t < 7; t++) {
            const tx = ((t * 240 - hillDrift * 0.38) % (w + 240) + w + 240) % (w + 240) - 120;
            const ty = h * 0.58 + Math.sin(t * 1.6) * 20;
            ctx.fillStyle = '#38522d';
            ctx.beginPath();
            ctx.arc(tx, ty, 32, 0, Math.PI * 2);
            ctx.arc(tx + 22, ty + 8, 24, 0, Math.PI * 2);
            ctx.fill();
          }
        });

        // 4. Coffee Rows Hillside
        drawLayerOrFallback('coffee-rows', -hillDrift * 0.68, 0, w * 1.45, h, () => {
          ctx.fillStyle = '#324926';
          ctx.beginPath();
          ctx.moveTo(0, h * 0.7);
          ctx.quadraticCurveTo(w * 0.5, h * 0.62, w, h * 0.72);
          ctx.lineTo(w, h);
          ctx.lineTo(0, h);
          ctx.closePath();
          ctx.fill();

          // Earthy Kerala terrace trail
          ctx.strokeStyle = 'rgba(138, 96, 58, 0.5)';
          ctx.lineWidth = 18;
          ctx.beginPath();
          ctx.moveTo(0, h * 0.85);
          ctx.quadraticCurveTo(w * 0.45, h * 0.77, w, h * 0.86);
          ctx.stroke();
        });

        // Dappled Golden-Hour Sunbeams
        const rayFlicker = 0.85 + Math.sin(elapsed * 2.4) * 0.15;
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        for (let r = 0; r < 3; r++) {
          const rx = w * (0.28 + r * 0.22);
          const grad = ctx.createLinearGradient(rx + 120, 0, rx - 80, h);
          grad.addColorStop(0, `rgba(255, 232, 178, ${0.14 * rayFlicker})`);
          grad.addColorStop(1, 'rgba(255, 232, 178, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.moveTo(rx + 60, 0);
          ctx.lineTo(rx + 160, 0);
          ctx.lineTo(rx - 40, h);
          ctx.lineTo(rx - 170, h);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();

        // Ambient Pollen & Drifting Leaf
        particlesRef.current.forEach((pt) => {
          pt.x = (pt.x + pt.vx * dt + 1) % 1;
          pt.y = (pt.y + (pt.kind === 'leaf' ? 0.035 : pt.vy) * dt + Math.sin(elapsed + pt.phase) * 0.0005 + 1) % 1;
          pt.rot += pt.vRot * dt;

          const px = pt.x * w;
          const py = pt.y * h;
          if (pt.kind === 'leaf') {
            ctx.save();
            ctx.translate(px, py);
            ctx.rotate(pt.rot);
            ctx.fillStyle = '#5e7d3b';
            ctx.beginPath();
            ctx.ellipse(0, 0, 10, 4.5, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          } else {
            ctx.fillStyle = `rgba(255, 245, 210, ${pt.alpha})`;
            ctx.beginPath();
            ctx.arc(px, py, pt.size, 0, Math.PI * 2);
            ctx.fill();
          }
        });

        // Passing golden-striped Bee
        const beeCycle = (elapsed * 0.14) % 1;
        const beeX = beeCycle * (w + 140) - 70;
        const beeY = h * 0.34 + Math.sin(elapsed * 7) * 18;
        ctx.save();
        ctx.translate(beeX, beeY);
        // Translucent wings
        ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
        ctx.beginPath();
        ctx.ellipse(-2, -6 + Math.sin(elapsed * 45) * 2, 5, 3, -0.4, 0, Math.PI * 2);
        ctx.fill();
        // Body
        ctx.fillStyle = '#e5a93c';
        ctx.beginPath();
        ctx.ellipse(0, 0, 6, 4, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#24140b';
        ctx.fillRect(-1, -3.5, 2, 7);
        ctx.restore();

        // 5. FOREGROUND COFFEE BRANCH + CHERRIES + HAND (slides up gently as basket is carried away)
        const branchOffsetY = -transitionT * h * 0.45 + Math.sin(elapsed * 1.4) * 3 + branchRecoilRef.current * -12;
        const branchAlpha = Math.max(0, 1 - transitionT * 1.35);

        if (branchAlpha > 0.02) {
          ctx.save();
          ctx.globalAlpha = (1 - roasteryMix) * branchAlpha;
          ctx.translate(0, branchOffsetY);

          drawLayerOrFallback('branch-foreground', 0, 0, w, h * 0.52, () => {
            // Painterly gnarled coffee branch sweeping across upper frame
            ctx.strokeStyle = '#4e311d';
            ctx.lineWidth = 14;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(-20, h * 0.14);
            ctx.bezierCurveTo(w * 0.28, h * 0.24, w * 0.62, h * 0.18, w * 0.92, h * 0.26);
            ctx.stroke();

            // Shivering painted coffee leaves along the branch
            const leafSway = Math.sin(elapsed * 2.2) * 0.05 + Math.sin(elapsed * 28) * 0.09 * leafShiverRef.current;
            for (let l = 0; l < 13; l++) {
              const lx = w * (0.08 + l * 0.072);
              const ly = h * (0.17 + Math.sin(l * 1.1) * 0.04);
              const dir = l % 2 === 0 ? -1 : 1;
              ctx.save();
              ctx.translate(lx, ly);
              ctx.rotate(dir * 0.6 + leafSway);
              ctx.fillStyle = l % 3 === 0 ? '#3b5c2b' : '#4f7638';
              ctx.beginPath();
              ctx.moveTo(0, 0);
              ctx.quadraticCurveTo(22, -16 * dir, 48, 0);
              ctx.quadraticCurveTo(22, 16 * dir, 0, 0);
              ctx.fill();
              ctx.strokeStyle = 'rgba(242, 229, 211, 0.25)';
              ctx.lineWidth = 1;
              ctx.beginPath();
              ctx.moveTo(4, 0);
              ctx.lineTo(42, 0);
              ctx.stroke();
              ctx.restore();
            }
          });

          // Draw Cherries remaining on branch (unripe green/yellow stay untouched!)
          branchCherriesRef.current.forEach((ch) => {
            if (ch.picked) return;
            const cx = ch.anchorX * w;
            const cy = ch.anchorY * h;
            const tug = ch.tugAmount * 10;

            // Stem
            ctx.strokeStyle = '#5c4026';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(cx, cy - 10);
            ctx.lineTo(cx, cy + ch.stemLen + tug);
            ctx.stroke();

            // Cherry orb
            const col =
              ch.ripeness === 'red' ? '#bd2d24' : ch.ripeness === 'yellow' ? '#dfb046' : '#6f9c46';
            ctx.fillStyle = col;
            ctx.beginPath();
            ctx.arc(cx, cy + ch.stemLen + tug, ch.radius, 0, Math.PI * 2);
            ctx.fill();

            // Gloss highlight
            ctx.fillStyle = 'rgba(255, 248, 232, 0.55)';
            ctx.beginPath();
            ctx.arc(cx - ch.radius * 0.3, cy + ch.stemLen + tug - ch.radius * 0.3, ch.radius * 0.28, 0, Math.PI * 2);
            ctx.fill();
          });

          // Gentle painted Hand reaching in during Picking chapter
          if (pickingT > 0.02 && transitionT < 0.4) {
            const hx = handTargetRef.current.x * w;
            const hy = handTargetRef.current.y * h + 18;
            const handImg = layersRef.current['picking-hand'];
            ctx.save();
            ctx.translate(hx, hy);
            if (handImg && handImg.complete && handImg.naturalWidth > 0) {
              ctx.drawImage(handImg, -20, -24, 150, 150);
            } else {
              // Painterly warm sunlit arm + gentle fingers
              ctx.fillStyle = '#d79f78';
              ctx.strokeStyle = '#8b5a3c';
              ctx.lineWidth = 1.6;
              ctx.beginPath();
              ctx.moveTo(16, -4);
              ctx.quadraticCurveTo(64, -36, 150, -90);
              ctx.lineTo(176, -64);
              ctx.quadraticCurveTo(84, -8, 28, 18);
              ctx.closePath();
              ctx.fill();
              ctx.stroke();
              // Thumb & index finger poised delicately
              ctx.beginPath();
              ctx.ellipse(8, 2, 12, 5.5, -0.3, 0, Math.PI * 2);
              ctx.ellipse(12, 12, 11, 5, 0.25, 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();
            }
            ctx.restore();
          }

          ctx.restore();
        }

        // 6. WOVEN WOODEN HARVEST BASKET + FALLING/STACKING CHERRIES
        const basketCx = w * 0.5 + Math.sin(transitionT * Math.PI) * 16;
        const basketTopY = h * 0.67 + transitionT * 24;
        const basketBotY = h * 0.87 + transitionT * 24;
        const basketTopHalfW = Math.min(138, w * 0.19);
        const basketBotHalfW = basketTopHalfW * 0.72;

        // Step physics for falling & piling cherries inside the basket
        stepCherryPhysics(
          basketCherriesRef.current,
          {
            cx: basketCx,
            topY: basketTopY,
            bottomY: basketBotY - 12,
            topHalfW: basketTopHalfW - 10,
            botHalfW: basketBotHalfW - 10,
          },
          dt,
          () => keralaStoryAudio.playBasketThud()
        );

        // If transitioning into roastery hopper, lift & tilt basket cleanly
        ctx.save();
        if (transitionT > 0.45) {
          ctx.globalAlpha = Math.max(0, 1 - (transitionT - 0.45) * 2.2);
        }

        // Back rim of wooden basket
        ctx.fillStyle = '#5c371c';
        ctx.beginPath();
        ctx.ellipse(basketCx, basketTopY, basketTopHalfW, 18, 0, 0, Math.PI * 2);
        ctx.fill();

        // Draw physics cherries inside basket (clipped visually above back rim & inside basket body)
        basketCherriesRef.current.forEach((c) => {
          ctx.save();
          ctx.translate(c.x + Math.sin(transitionT * Math.PI) * 16, c.y + transitionT * 24);
          ctx.rotate(c.angle);
          ctx.fillStyle = '#bc2c22';
          ctx.beginPath();
          ctx.arc(0, 0, c.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(255, 248, 232, 0.48)';
          ctx.beginPath();
          ctx.arc(-c.r * 0.28, -c.r * 0.28, c.r * 0.26, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });

        // Front woven wooden basket body (grain + weave + handles)
        const basketImg = layersRef.current['wooden-basket'];
        if (basketImg && basketImg.complete && basketImg.naturalWidth > 0) {
          ctx.drawImage(
            basketImg,
            basketCx - basketTopHalfW * 1.15,
            basketTopY - 14,
            basketTopHalfW * 2.3,
            basketBotY - basketTopY + 34
          );
        } else {
          const woodGrad = ctx.createLinearGradient(basketCx - basketTopHalfW, 0, basketCx + basketTopHalfW, 0);
          woodGrad.addColorStop(0, '#6a4021');
          woodGrad.addColorStop(0.45, '#9d683b');
          woodGrad.addColorStop(1, '#583318');
          ctx.fillStyle = woodGrad;
          ctx.beginPath();
          ctx.moveTo(basketCx - basketTopHalfW, basketTopY + 4);
          ctx.lineTo(basketCx + basketTopHalfW, basketTopY + 4);
          ctx.lineTo(basketCx + basketBotHalfW, basketBotY);
          ctx.quadraticCurveTo(basketCx, basketBotY + 18, basketCx - basketBotHalfW, basketBotY);
          ctx.closePath();
          ctx.fill();

          // Visible wood weave & grain slats
          ctx.strokeStyle = 'rgba(42, 22, 10, 0.42)';
          ctx.lineWidth = 2;
          for (let row = 1; row <= 4; row++) {
            const ry = basketTopY + ((basketBotY - basketTopY) * row) / 5;
            const rw = basketTopHalfW - ((basketTopHalfW - basketBotHalfW) * row) / 5;
            ctx.beginPath();
            ctx.moveTo(basketCx - rw, ry);
            ctx.quadraticCurveTo(basketCx, ry + 10, basketCx + rw, ry);
            ctx.stroke();
          }

          // Wooden rim lip & side handles
          ctx.strokeStyle = '#b98250';
          ctx.lineWidth = 7;
          ctx.beginPath();
          ctx.ellipse(basketCx, basketTopY + 2, basketTopHalfW, 14, 0, 0, Math.PI);
          ctx.stroke();

          ctx.strokeStyle = '#754623';
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.arc(basketCx - basketTopHalfW - 6, basketTopY + 12, 14, Math.PI * 0.5, Math.PI * 1.5);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(basketCx + basketTopHalfW + 6, basketTopY + 12, 14, -Math.PI * 0.5, Math.PI * 0.5);
          ctx.stroke();
        }
        ctx.restore();

        ctx.restore();
      }

      // ==========================================================
      // PART B: TRANSITION PULP-AND-DRY & COSY ROASTERY INTERIOR
      // ==========================================================
      if (roasteryMix > 0.01) {
        ctx.save();
        ctx.globalAlpha = roasteryMix;

        // Camera gently pushes in toward cooling tray beans at very end
        const zoomScale = 1 + trayOpenT * 0.24;
        ctx.translate(w * 0.5, h * 0.56);
        ctx.scale(zoomScale, zoomScale);
        ctx.translate(-w * 0.5, -h * 0.56);

        // 1. Roastery Interior Backdrop
        drawLayerOrFallback('roastery-interior', 0, 0, w, h, () => {
          const wallGrad = ctx.createLinearGradient(0, 0, 0, h);
          wallGrad.addColorStop(0, '#170c06');
          wallGrad.addColorStop(0.65, '#2b160b');
          wallGrad.addColorStop(1, '#120804');
          ctx.fillStyle = wallGrad;
          ctx.fillRect(0, 0, w, h);

          // Timber roof beams
          ctx.fillStyle = '#1d0f08';
          ctx.fillRect(0, 0, w, 46);
          for (let b = 0; b < 4; b++) {
            ctx.fillRect(w * (0.14 + b * 0.24), 0, 22, h);
          }

          // Warm hanging Edison lamps with flicker
          const lampFlicker = 0.9 + Math.sin(elapsed * 7.2) * 0.08;
          [0.24, 0.76].forEach((lxRatio) => {
            const lx = w * lxRatio;
            const ly = h * 0.18;
            ctx.strokeStyle = '#3a2214';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(lx, 0);
            ctx.lineTo(lx, ly);
            ctx.stroke();

            const lampGlow = ctx.createRadialGradient(lx, ly + 12, 4, lx, ly + 12, 190);
            lampGlow.addColorStop(0, `rgba(255, 214, 142, ${0.42 * lampFlicker})`);
            lampGlow.addColorStop(1, 'rgba(255, 180, 90, 0)');
            ctx.fillStyle = lampGlow;
            ctx.beginPath();
            ctx.arc(lx, ly + 12, 190, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = '#e5a454';
            ctx.beginPath();
            ctx.arc(lx, ly + 10, 10, 0, Math.PI * 2);
            ctx.fill();
          });

          // Stacked burlap sacks of Kerala green beans in corners
          const drawSack = (sx: number, sy: number, sw: number, sh: number) => {
            ctx.fillStyle = '#8b6a48';
            ctx.beginPath();
            ctx.roundRect(sx, sy, sw, sh, 16);
            ctx.fill();
            ctx.strokeStyle = '#5a4129';
            ctx.lineWidth = 2;
            ctx.stroke();
          };
          drawSack(w * 0.06, h * 0.72, 110, 74);
          drawSack(w * 0.09, h * 0.64, 96, 62);
          drawSack(w * 0.81, h * 0.73, 115, 72);
        });

        // 2. Stylized Pulp-and-Dry Hopper Sequence (when entering roastery 0.54 -> 0.68)
        const hopperCx = w * 0.5;
        const hopperTopY = h * 0.14;
        const drumCx = w * 0.5;
        const drumCy = h * 0.45;
        const drumR = Math.min(w, h) * 0.18;

        const roasterImg = layersRef.current['copper-roaster'];
        if (roasterImg && roasterImg.complete && roasterImg.naturalWidth > 0) {
          ctx.drawImage(roasterImg, drumCx - drumR * 1.6, hopperTopY, drumR * 3.2, drumR * 3.2);
        } else {
          // Glowing embers underneath drum
          const emberPulse = 0.75 + Math.sin(elapsed * 8.5) * 0.25;
          const emberGlow = ctx.createRadialGradient(
            drumCx,
            drumCy + drumR + 24,
            10,
            drumCx,
            drumCy + drumR + 24,
            drumR * 1.4
          );
          emberGlow.addColorStop(0, `rgba(255, 134, 48, ${0.42 * emberPulse})`);
          emberGlow.addColorStop(1, 'rgba(255, 100, 30, 0)');
          ctx.fillStyle = emberGlow;
          ctx.beginPath();
          ctx.arc(drumCx, drumCy + drumR + 24, drumR * 1.4, 0, Math.PI * 2);
          ctx.fill();

          for (let e = -5; e <= 5; e++) {
            const ex = drumCx + e * 14;
            const ey = drumCy + drumR + 22 + Math.sin(elapsed * 9 + e) * 3;
            ctx.fillStyle = e % 2 === 0 ? '#ff9d42' : '#ff6328';
            ctx.beginPath();
            ctx.arc(ex, ey, 4 + Math.sin(elapsed * 12 + e) * 1.5, 0, Math.PI * 2);
            ctx.fill();
          }

          // Copper Hopper Funnel on top
          const copperGrad = ctx.createLinearGradient(hopperCx - 70, 0, hopperCx + 70, 0);
          copperGrad.addColorStop(0, '#784020');
          copperGrad.addColorStop(0.5, '#d98f52');
          copperGrad.addColorStop(1, '#683418');
          ctx.fillStyle = copperGrad;
          ctx.beginPath();
          ctx.moveTo(hopperCx - 64, hopperTopY);
          ctx.lineTo(hopperCx + 64, hopperTopY);
          ctx.lineTo(hopperCx + 18, drumCy - drumR + 6);
          ctx.lineTo(hopperCx - 18, drumCy - drumR + 6);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#f2d5ae';
          ctx.lineWidth = 1.5;
          ctx.stroke();

          // Brief stylized pulp-and-dry stream from hopper into drum (cherries -> parchment -> green beans)
          if (p >= 0.56 && p <= 0.72) {
            for (let d = 0; d < 10; d++) {
              const dp = (elapsed * 1.4 + d / 10) % 1;
              const dy = hopperTopY + 12 + dp * (drumCy - drumR - hopperTopY);
              const dx = hopperCx + Math.sin(d * 3 + elapsed * 4) * (12 * (1 - dp));
              // Morph color: crimson cherry -> golden parchment -> green bean
              ctx.fillStyle =
                dp < 0.38 ? '#c73429' : dp < 0.7 ? '#dfc396' : '#8aa66c';
              ctx.beginPath();
              ctx.ellipse(dx, dy, 5.5, 4, dp * 3, 0, Math.PI * 2);
              ctx.fill();
            }
          }

          // Burnished Copper Roasting Drum (rotates driven directly by scroll + slight spin)
          ctx.save();
          ctx.translate(drumCx, drumCy);
          ctx.rotate(roastT * Math.PI * 8);

          ctx.fillStyle = '#29150b';
          ctx.beginPath();
          ctx.arc(0, 0, drumR + 8, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = '#d98f52';
          ctx.lineWidth = 6;
          ctx.beginPath();
          ctx.arc(0, 0, drumR, 0, Math.PI * 2);
          ctx.stroke();

          // Agitator spokes inside drum sight-glass
          ctx.strokeStyle = 'rgba(242, 229, 211, 0.22)';
          ctx.lineWidth = 3;
          for (let k = 0; k < 4; k++) {
            ctx.rotate(Math.PI / 2);
            ctx.beginPath();
            ctx.moveTo(drumR * 0.25, 0);
            ctx.lineTo(drumR * 0.94, 0);
            ctx.stroke();
          }
          ctx.restore();
        }

        // Tumbling Beans inside Copper Drum with smooth real-roast color interpolation
        const beanCol = getRoastBeanColor(roastT);
        const crackJitter =
          (roastT > 0.43 && roastT < 0.52) || roastT > 0.83 ? Math.sin(elapsed * 50) * 3 : 0;

        drumBeans.forEach((b, idx) => {
          const spin = b.angle + roastT * Math.PI * 10 * b.speed;
          const bx = drumCx + Math.cos(spin) * (b.radius * drumR * 0.85) + crackJitter;
          const by =
            drumCy +
            Math.sin(spin) * (b.radius * drumR * 0.72) +
            drumR * 0.14 +
            Math.abs(Math.sin(roastT * 24 + idx)) * 6;

          ctx.save();
          ctx.translate(bx, by);
          ctx.rotate(b.rot + roastT * 12);
          ctx.scale(b.scale, b.scale);
          ctx.fillStyle = beanCol;
          ctx.beginPath();
          ctx.ellipse(0, 0, 9, 5.8, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(15, 7, 4, 0.55)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(-6, 0);
          ctx.lineTo(6, 0);
          ctx.stroke();
          ctx.restore();
        });

        // Smoke & Steam Puffs rising from drum
        if (roastT > 0.25 && Math.random() < 0.25) {
          smokePuffs.push({
            x: drumCx + (Math.random() - 0.5) * drumR * 0.9,
            y: drumCy - drumR * 0.4,
            r: 8 + Math.random() * 10,
            alpha: 0.28 + roastT * 0.25,
            vx: (Math.random() - 0.5) * 18,
            vy: -28 - Math.random() * 24,
          });
        }
        for (let i = smokePuffs.length - 1; i >= 0; i--) {
          const sp = smokePuffs[i];
          sp.x += sp.vx * dt;
          sp.y += sp.vy * dt;
          sp.r += 16 * dt;
          sp.alpha -= 0.26 * dt;
          if (sp.alpha <= 0) {
            smokePuffs.splice(i, 1);
            continue;
          }
          ctx.fillStyle = `rgba(242, 229, 211, ${sp.alpha})`;
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
          ctx.fill();
        }

        // Copper Cooling Tray below drum + Finished Roasted Beans pouring out
        const trayCx = w * 0.5;
        const trayTopY = h * 0.72;
        const trayBotY = h * 0.86;
        const trayHalfW = Math.min(180, w * 0.25);

        // Chute door open indicator
        if (trayOpenT > 0.05) {
          ctx.fillStyle = '#c87e42';
          ctx.fillRect(drumCx - 22, drumCy + drumR - 4, 44, 16 * Math.min(1, trayOpenT * 2));
        }

        stepTrayBeanPhysics(
          trayBeansRef.current,
          { cx: trayCx, topY: trayTopY, bottomY: trayBotY - 8, halfW: trayHalfW - 10 },
          dt
        );

        // Back tray rim
        ctx.fillStyle = '#472210';
        ctx.beginPath();
        ctx.ellipse(trayCx, trayTopY, trayHalfW, 18, 0, 0, Math.PI * 2);
        ctx.fill();

        // Falling & piled dark-roast beans in cooling tray
        trayBeansRef.current.forEach((b) => {
          ctx.save();
          ctx.translate(b.x, b.y);
          ctx.rotate(b.angle);
          ctx.fillStyle = '#2d1509';
          ctx.beginPath();
          ctx.ellipse(0, 0, b.r * 1.15, b.r * 0.78, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(216, 159, 92, 0.35)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(-b.r * 0.65, 0);
          ctx.lineTo(b.r * 0.65, 0);
          ctx.stroke();
          ctx.restore();
        });

        // Front copper cooling tray rim
        ctx.fillStyle = '#a86432';
        ctx.beginPath();
        ctx.moveTo(trayCx - trayHalfW, trayTopY);
        ctx.lineTo(trayCx + trayHalfW, trayTopY);
        ctx.lineTo(trayCx + trayHalfW * 0.92, trayBotY);
        ctx.quadraticCurveTo(trayCx, trayBotY + 14, trayCx - trayHalfW * 0.92, trayBotY);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#e7b179';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(trayCx, trayTopY, trayHalfW, 16, 0, 0, Math.PI);
        ctx.stroke();

        ctx.restore();
      }
    };

    raf = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, []);

  // Derive live chapter labels & Roast Temperature/Time Gauge from storyProgress
  const roastT = Math.max(0, Math.min(1, (storyProgress - 0.66) / 0.24));
  const tempC = Math.round(25 + roastT * 200);
  const roastSeconds = Math.round(roastT * 690); // 00:00 -> 11:30
  const timeStr = `${String(Math.floor(roastSeconds / 60)).padStart(2, '0')}:${String(
    roastSeconds % 60
  ).padStart(2, '0')}`;

  const roastLabel =
    roastT < 0.2
      ? 'Green Bean Charge'
      : roastT < 0.42
      ? 'Yellow / Maillard'
      : roastT < 0.56
      ? 'First Crack · Pop!'
      : roastT < 0.82
      ? 'Medium-Dark Caramel'
      : 'Dark Roast · Second Crack';

  const chapterHeading =
    storyProgress < 0.14
      ? 'Dawn Over Kerala Hills'
      : storyProgress < 0.48
      ? 'Only the Ripe Crimson Cherries'
      : storyProgress < 0.66
      ? 'Down the Slope into the Roastery'
      : storyProgress < 0.9
      ? 'Copper Drum & First Crack'
      : 'Freshly Roasted. Start Your Morning.';

  const chapterSub =
    storyProgress < 0.14
      ? 'Scroll gently through misty Western Ghats plantations.'
      : storyProgress < 0.48
      ? 'Watch—or click—any ripe red cherry to pluck it straight into the wooden basket.'
      : storyProgress < 0.66
      ? 'Cherries are pulped, sun-dried to pale green beans, and fed into the copper hopper.'
      : storyProgress < 0.9
      ? 'Scroll drives the rotating copper drum from green bean through First Crack.'
      : 'Warm dark-roast beans settle in the cooling tray, ready for your cup.';

  return (
    <div className="kerala-story-root">
      {/* Sticky full-viewport stage */}
      <div className="story-viewport">
        <canvas ref={canvasRef} className="story-canvas" onClick={handleCanvasClick} />

        {/* Top Bar inside Story */}
        <header className="story-hud">
          <button
            type="button"
            className="story-pill-btn"
            onClick={() => onExitToAtelier('hero')}
          >
            <ArrowLeft size={14} />
            Back to CREMA Atelier
          </button>

          <div className="story-progress-pill">
            <span>KERALA HARVEST &amp; ROASTERY</span>
            <strong>{Math.round(storyProgress * 100)}%</strong>
          </div>

          <button
            type="button"
            className={`story-pill-btn ${audioOn ? 'is-active' : ''}`}
            onClick={() => setAudioOn(keralaStoryAudio.toggle())}
          >
            {audioOn ? <Volume2 size={14} /> : <VolumeX size={14} />}
            {audioOn ? 'Nature & Roast Sound: ON' : 'Sound: OFF'}
          </button>
        </header>

        {/* Soft Fading Cherry Counter during Section 2 */}
        <div
          className={`story-cherry-counter ${
            counterVisible && storyProgress < 0.56 ? 'is-shown' : ''
          }`}
          aria-live="polite"
        >
          cherries picked: <strong>{cherriesPicked}</strong>
        </div>

        {/* Slim Temperature & Time Gauge during Section 4 Roasting */}
        {storyProgress > 0.62 && (
          <aside className="roast-slim-gauge">
            <div className="gauge-row">
              <span>TEMP</span>
              <strong>{tempC} °C</strong>
            </div>
            <div className="gauge-bar">
              <div className="gauge-fill" style={{ width: `${roastT * 100}%` }} />
            </div>
            <div className="gauge-row">
              <span>TIME</span>
              <strong>{timeStr}</strong>
            </div>
            <div className="gauge-stage-tag">{roastLabel}</div>
          </aside>
        )}

        {/* Narrative Caption Overlay */}
        <div className="story-caption-box">
          <h2>{chapterHeading}</h2>
          <p>{chapterSub}</p>

          {storyProgress >= 0.9 && (
            <div className="story-cta-row">
              <button
                type="button"
                className="btn-primary-coffee"
                onClick={() => onExitToAtelier('taste')}
              >
                Start your morning
                <ArrowRight size={15} />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 520vh Scroll Track driven by GSAP ScrollTrigger */}
      <div ref={scrollTrackRef} className="story-scroll-track" aria-hidden="true" />
    </div>
  );
}
