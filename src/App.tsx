import { useEffect, useRef, useState, useCallback } from 'react';
import Lenis from 'lenis';
import { ArrowDown, ArrowUp, Droplets, Sparkles, Volume2, VolumeX } from 'lucide-react';
import { coffeeAudio } from './audio/CoffeeAudio';
import { CoffeeScene } from './scene/CoffeeScene';
import {
  COFFEE_TYPES,
  EXTRACTION_SPECS,
  INDIA_ESTATES,
  matchSignatureBrew,
  type CoffeeEstate,
  type CoffeeType,
  type TasteProfile,
  type VesselMode,
} from './data/coffeeData';
import { CoffeeTypesSection } from './components/CoffeeTypesSection';
import { WhatsYourTasteSection } from './components/WhatsYourTasteSection';
import { KeralaRoastSection } from './components/KeralaRoastSection';
import { KeralaStoryPage } from './components/KeralaStoryPage';

type SectionId = 'hero' | 'kerala' | 'anatomy' | 'types' | 'taste';
type ViewMode = 'atelier' | 'kerala-story';

const SECTIONS: Array<{ id: SectionId; num: string; label: string }> = [
  { id: 'hero', num: '01', label: 'POUR' },
  { id: 'kerala', num: '02', label: 'KERALA' },
  { id: 'anatomy', num: '03', label: 'ANATOMY' },
  { id: 'types', num: '04', label: 'BREWS' },
  { id: 'taste', num: '05', label: 'TASTE' },
];

export function App() {
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<CoffeeScene | null>(null);
  const lenisRef = useRef<Lenis | null>(null);

  const [viewMode, setViewMode] = useState<ViewMode>('atelier');
  const [selectedCoffee, setSelectedCoffee] = useState<CoffeeType>(COFFEE_TYPES[0]);
  const [vesselMode, setVesselMode] = useState<VesselMode>('cup');
  const [selectedEstate, setSelectedEstate] = useState<CoffeeEstate>(INDIA_ESTATES[0]);
  const [tasteProfile, setTasteProfile] = useState<TasteProfile>({
    intensity: 3,
    creaminess: 2,
    flavor: 'caramel',
    temp: 'hot',
  });

  const [activeSection, setActiveSection] = useState<SectionId>('hero');
  const [scrollPct, setScrollPct] = useState(0);
  const [manualPour, setManualPour] = useState(false);
  const [audioEnabled, setAudioEnabled] = useState(false);
  const [brewBanner, setBrewBanner] = useState<string | null>(null);
  const pourTimerRef = useRef<number | null>(null);

  const sectionWeightsRef = useRef({
    hero: 1,
    kerala: 0,
    anatomy: 0,
    types: 0,
    taste: 0,
  });

  const computeActiveVisuals = useCallback(
    (weights: { hero: number; kerala: number; anatomy: number; types: number; taste: number }) => {
      if (weights.taste >= weights.types && weights.taste >= weights.hero && weights.taste >= weights.anatomy) {
        return matchSignatureBrew(tasteProfile).visuals;
      }
      if (weights.types >= weights.hero && weights.types >= weights.anatomy) {
        return selectedCoffee.visuals;
      }
      return COFFEE_TYPES[0].visuals;
    },
    [selectedCoffee, tasteProfile]
  );

  const computeEffectiveVessel = useCallback(
    (weights: { hero: number; kerala: number; anatomy: number; types: number; taste: number }): VesselMode => {
      if (weights.types >= weights.hero && weights.types >= weights.anatomy && weights.types >= weights.taste) {
        return vesselMode;
      }
      return 'cup';
    },
    [vesselMode]
  );

  const triggerPourBurst = useCallback((label?: string) => {
    setManualPour(true);
    coffeeAudio.startPourLoop();
    if (label) {
      setBrewBanner(label);
    }
    if (pourTimerRef.current) window.clearTimeout(pourTimerRef.current);
    pourTimerRef.current = window.setTimeout(() => {
      setManualPour(false);
      coffeeAudio.stopPourLoop();
      setBrewBanner(null);
    }, 2800);
  }, []);

  const handleToggleAudio = () => {
    const next = coffeeAudio.toggle();
    setAudioEnabled(next);
    setBrewBanner(next ? 'Café Soundscape Enabled' : 'Café Soundscape Muted');
    window.setTimeout(() => setBrewBanner(null), 1800);
  };

  // Mount/unmount 3D WebGL scene when in main Atelier view
  useEffect(() => {
    if (viewMode !== 'atelier' || !canvasHostRef.current) return;
    const scene = new CoffeeScene(canvasHostRef.current);
    sceneRef.current = scene;
    return () => {
      coffeeAudio.stopPourLoop();
      scene.dispose();
      sceneRef.current = null;
    };
  }, [viewMode]);

  useEffect(() => {
    if (viewMode !== 'atelier' || !sceneRef.current) return;
    const weights = sectionWeightsRef.current;
    sceneRef.current.setState({
      visuals: computeActiveVisuals(weights),
      vesselMode: computeEffectiveVessel(weights),
      manualPourActive: manualPour,
      sectionWeights: weights,
    });
  }, [viewMode, selectedCoffee, tasteProfile, vesselMode, manualPour, computeActiveVisuals, computeEffectiveVessel]);

  useEffect(() => {
    if (viewMode !== 'atelier') return;

    const lenis = new Lenis({
      duration: 1.15,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
    });
    lenisRef.current = lenis;

    const updateScrollMetrics = () => {
      const vh = window.innerHeight || 1;
      const maxScroll = Math.max(document.documentElement.scrollHeight - vh, 1);
      const scrollY = window.scrollY;
      const pct = Math.min(1, Math.max(0, scrollY / maxScroll));
      setScrollPct(Math.round(pct * 100));

      const rawWeights: Record<SectionId, number> = {
        hero: 0,
        kerala: 0,
        anatomy: 0,
        types: 0,
        taste: 0,
      };

      for (const s of SECTIONS) {
        const el = document.getElementById(s.id);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        const centerDist = Math.abs(rect.top + rect.height * 0.5 - vh * 0.5);
        const norm = Math.max(0, 1 - centerDist / (vh * 0.9));
        const visibleTop = Math.max(0, rect.top);
        const visibleBottom = Math.min(vh, rect.bottom);
        const overlap = Math.max(0, visibleBottom - visibleTop) / vh;
        rawWeights[s.id] = overlap * 0.75 + norm * 0.5;
      }

      const sum =
        rawWeights.hero +
          rawWeights.kerala +
          rawWeights.anatomy +
          rawWeights.types +
          rawWeights.taste || 1;

      const normalized = {
        hero: rawWeights.hero / sum,
        kerala: rawWeights.kerala / sum,
        anatomy: rawWeights.anatomy / sum,
        types: rawWeights.types / sum,
        taste: rawWeights.taste / sum,
      };
      sectionWeightsRef.current = normalized;

      let bestId: SectionId = 'hero';
      let bestVal = -1;
      for (const s of SECTIONS) {
        if (normalized[s.id] > bestVal) {
          bestVal = normalized[s.id];
          bestId = s.id;
        }
      }
      setActiveSection(bestId);

      if (sceneRef.current) {
        sceneRef.current.setState({
          scrollProgress: pct,
          sectionWeights: normalized,
          visuals: computeActiveVisuals(normalized),
          vesselMode: computeEffectiveVessel(normalized),
          manualPourActive: manualPour,
        });
      }
    };

    let raf = 0;
    const rafLoop = (time: number) => {
      lenis.raf(time);
      updateScrollMetrics();
      raf = requestAnimationFrame(rafLoop);
    };
    raf = requestAnimationFrame(rafLoop);

    window.addEventListener('resize', updateScrollMetrics);
    updateScrollMetrics();

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', updateScrollMetrics);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, [viewMode, computeActiveVisuals, computeEffectiveVessel, manualPour]);

  const scrollToSection = (id: SectionId) => {
    const el = document.getElementById(id);
    if (!el) return;
    coffeeAudio.playCeramicClink();
    if (lenisRef.current) {
      lenisRef.current.scrollTo(el, { offset: 0 });
    } else {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  if (viewMode === 'kerala-story') {
    return (
      <KeralaStoryPage
        onExitToAtelier={(targetSection) => {
          setViewMode('atelier');
          if (targetSection) {
            window.setTimeout(() => {
              const el = document.getElementById(targetSection);
              el?.scrollIntoView({ behavior: 'smooth' });
            }, 140);
          }
        }}
      />
    );
  }

  const themeClass =
    activeSection === 'anatomy'
      ? 'theme-ivory-latte'
      : activeSection === 'types'
      ? 'theme-ivory-warm'
      : 'theme-ivory-light';

  const currentMatch = matchSignatureBrew(tasteProfile);

  return (
    <div className={`app-shell ${themeClass}`}>
      <div className="webgl-backdrop" ref={canvasHostRef} />

      <div className="editorial-grid-lines" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>

      {/* Fixed Top Navigation HUD */}
      <header className="top-hud">
        <button
          type="button"
          className="brand-mark"
          onClick={() => scrollToSection('hero')}
        >
          <span className="brand-dot" />
          <span className="brand-name">CREMA</span>
          <span className="brand-edition">ATELIER // 01</span>
        </button>

        <div className="hud-telemetry">
          <span>93.0°C</span>
          <span className="sep">·</span>
          <span>9.0 BAR</span>
          <span className="sep">·</span>
          <span>
            {activeSection === 'types'
              ? `${vesselMode.toUpperCase()} · ${selectedCoffee.name.toUpperCase()}`
              : activeSection === 'taste'
              ? currentMatch.title.toUpperCase()
              : manualPour
              ? 'POURING LIVE'
              : `SCROLL ${String(scrollPct).padStart(2, '0')}%`}
          </span>
        </div>

        <div className="hud-right-group">
          <button
            type="button"
            className="audio-toggle-btn is-on"
            onClick={() => setViewMode('kerala-story')}
            title="Enter the interactive Ghibli-style Kerala Harvest & Roastery Story"
          >
            <Sparkles size={13} />
            <span>KERALA STORY</span>
          </button>

          <button
            type="button"
            className={`audio-toggle-btn ${audioEnabled ? 'is-on' : ''}`}
            onClick={handleToggleAudio}
            title="Toggle synthesized café soundscape"
          >
            {audioEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
            <span>{audioEnabled ? 'AUDIO ON' : 'SOUND'}</span>
          </button>

          <nav className="top-nav-links" aria-label="Primary sections">
            {SECTIONS.map((s) => (
              <button
                key={s.id}
                type="button"
                className={`nav-link-btn ${activeSection === s.id ? 'is-active' : ''}`}
                onClick={() => scrollToSection(s.id)}
              >
                {s.label}
              </button>
            ))}
          </nav>
        </div>
      </header>

      {/* Right-Edge Oryzo-Style Vertical Rail */}
      <aside className="edge-rail" aria-label="Section index">
        {SECTIONS.map((s) => (
          <button
            key={s.id}
            type="button"
            className={`rail-item ${activeSection === s.id ? 'is-active' : ''}`}
            onClick={() => scrollToSection(s.id)}
          >
            <span className="rail-num">{s.num}</span>
            <span className="rail-label">{s.label}</span>
            <span className="rail-indicator" />
          </button>
        ))}
      </aside>

      {brewBanner && (
        <div className="pour-toast" role="status">
          <Droplets size={15} />
          <span>{brewBanner}</span>
        </div>
      )}

      <main className="page-content">
        {/* SECTION 01: THE POUR (HERO) */}
        <section id="hero" className="section section-hero">
          <div className="container split-layout split-left-content">
            <div className="hero-copy">
              <div className="eyebrow-row">
                <span className="mono-tag accent">01 / THERMAL EXTRACTION</span>
                <span className="mono-tag muted">REAL-TIME WEBGL POUR</span>
              </div>

              <h1 className="hero-title">
                Coffee, <span className="serif-italic">Distilled</span>
                <br />
                to Liquid <span className="highlight-cream">Crema.</span>
              </h1>

              <p className="hero-subtitle">
                Watch precision-roasted espresso cascade into warm porcelain in real time. Explore our interactive Kerala harvest &amp; roastery story, swap 3D brewing hardware, and stamp your own custom roast bag.
              </p>

              <div className="hero-actions">
                <button
                  type="button"
                  className={`btn-primary-coffee ${manualPour ? 'is-pouring' : ''}`}
                  onMouseDown={() => {
                    setManualPour(true);
                    coffeeAudio.startPourLoop();
                  }}
                  onMouseUp={() => {
                    setManualPour(false);
                    coffeeAudio.stopPourLoop();
                  }}
                  onMouseLeave={() => {
                    setManualPour(false);
                    coffeeAudio.stopPourLoop();
                  }}
                  onTouchStart={() => {
                    setManualPour(true);
                    coffeeAudio.startPourLoop();
                  }}
                  onTouchEnd={() => {
                    setManualPour(false);
                    coffeeAudio.stopPourLoop();
                  }}
                  onClick={() => triggerPourBurst('Fresh 9-Bar Espresso Pouring')}
                >
                  <Droplets size={16} />
                  {manualPour ? 'Pouring Espresso...' : 'Hold or Click to Pour'}
                </button>

                <button
                  type="button"
                  className="btn-ghost-coffee"
                  onClick={() => setViewMode('kerala-story')}
                >
                  <Sparkles size={15} />
                  Enter Kerala Harvest Story
                </button>

                <button
                  type="button"
                  className="btn-ghost-coffee"
                  onClick={() => scrollToSection('kerala')}
                >
                  Scroll Atelier
                  <ArrowDown size={15} />
                </button>
              </div>

              <div className="hero-metrics-strip">
                <div>
                  <span className="mono-label">ORIGIN</span>
                  <strong>{selectedEstate.name}</strong>
                </div>
                <div>
                  <span className="mono-label">PALETTE</span>
                  <strong>Coffee · Cream · White</strong>
                </div>
                <div>
                  <span className="mono-label">SOUNDSCAPE</span>
                  <strong>{audioEnabled ? 'Live Audio' : 'Tap SOUND'}</strong>
                </div>
              </div>
            </div>

            <div className="stage-spacer" aria-hidden="true" />
          </div>
        </section>

        {/* SECTION 02: KERALA COFFEE FARMS, ROASTING & INDIA BELT MAP */}
        <KeralaRoastSection
          selectedEstateId={selectedEstate.id}
          onSelectEstate={setSelectedEstate}
          onOpenStory={() => setViewMode('kerala-story')}
        />

        {/* SECTION 03: ANATOMY & ROAST TELEMETRY */}
        <section id="anatomy" className="section section-anatomy">
          <div className="container split-layout split-right-content">
            <div className="stage-spacer" aria-hidden="true" />

            <div className="anatomy-copy">
              <div className="eyebrow-row">
                <span className="mono-tag accent">03 / THE ANATOMY</span>
                <span className="mono-tag light-muted">DARK ROAST ARCHITECTURE</span>
              </div>

              <h2 className="section-title light">
                Every Bubble Is <span className="serif-italic">Calculated.</span>
              </h2>
              <p className="section-lead light">
                Beneath the glossy porcelain rim sits a three-phase emulsion: dense roasted aromatics, dissolved crema lipids, and silky steamed microfoam.
              </p>

              <div className="telemetry-grid">
                {EXTRACTION_SPECS.map((spec) => (
                  <article key={spec.index} className="telemetry-card">
                    <div className="telemetry-card-head">
                      <span className="mono-tag accent">{spec.index}</span>
                      <span className="mono-label light">{spec.label}</span>
                    </div>
                    <h3 className="telemetry-value">{spec.value}</h3>
                    <p className="telemetry-detail">{spec.detail}</p>
                  </article>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 04: DIFFERENT TYPES OF COFFEE + 3D VESSEL GEAR */}
        <CoffeeTypesSection
          selectedId={selectedCoffee.id}
          vesselMode={vesselMode}
          onSelect={(coffee) => {
            setSelectedCoffee(coffee);
            setVesselMode(coffee.defaultVessel);
            coffeeAudio.playCeramicClink();
            triggerPourBurst(`Switched to ${coffee.name}`);
          }}
          onSelectVessel={(vessel) => {
            setVesselMode(vessel);
            coffeeAudio.playCeramicClink();
            setBrewBanner(`3D Hardware: ${vessel.toUpperCase()}`);
            window.setTimeout(() => setBrewBanner(null), 1800);
          }}
          onTriggerPour={() => triggerPourBurst(`Pouring ${selectedCoffee.name}`)}
        />

        {/* SECTION 05: WHAT'S YOUR TASTE? + 3D COFFEE BAG DESIGNER */}
        <WhatsYourTasteSection
          profile={tasteProfile}
          estateName={`${selectedEstate.name}, ${selectedEstate.state}`}
          onChange={(next) => {
            setTasteProfile(next);
            coffeeAudio.playCeramicClink();
          }}
          onBrewMyCup={() => triggerPourBurst(`Brewing ${currentMatch.title}`)}
        />

        {/* FOOTER */}
        <footer className="site-footer">
          <div className="container footer-inner">
            <div>
              <span className="mono-tag accent">CREMA // ROAST LAB</span>
              <h2 className="footer-heading">
                Pure Coffee. Silky Cream. <span className="serif-italic">Porcelain White.</span>
              </h2>
            </div>

            <button
              type="button"
              className="btn-ghost-coffee"
              onClick={() => scrollToSection('hero')}
            >
              Back to First Pour
              <ArrowUp size={15} />
            </button>
          </div>
        </footer>
      </main>
    </div>
  );
}

export default App;
