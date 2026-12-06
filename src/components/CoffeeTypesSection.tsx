import { COFFEE_TYPES, type CoffeeType, type VesselMode } from '../data/coffeeData';
import { SensoryRadar } from './SensoryRadar';

interface CoffeeTypesSectionProps {
  selectedId: CoffeeType['id'];
  vesselMode: VesselMode;
  onSelect: (coffee: CoffeeType) => void;
  onSelectVessel: (vessel: VesselMode) => void;
  onTriggerPour: () => void;
}

const VESSEL_OPTIONS: Array<{ id: VesselMode; label: string }> = [
  { id: 'cup', label: 'Porcelain Cup' },
  { id: 'portafilter', label: 'Portafilter' },
  { id: 'v60', label: 'V60 Carafe' },
  { id: 'mokapot', label: 'Moka Pot' },
];

export function CoffeeTypesSection({
  selectedId,
  vesselMode,
  onSelect,
  onSelectVessel,
  onTriggerPour,
}: CoffeeTypesSectionProps) {
  const active = COFFEE_TYPES.find((c) => c.id === selectedId) ?? COFFEE_TYPES[0];

  return (
    <section id="types" className="section section-types">
      <div className="container split-layout split-left-content">
        <div className="types-panel">
          <div className="eyebrow-row">
            <span className="mono-tag accent">04 / ARCHITECTURES OF BREW</span>
            <span className="mono-tag muted">3D HARDWARE &amp; SPEC</span>
          </div>

          <h2 className="section-title">
            Five Disciplines of <span className="serif-italic">Extraction</span>
          </h2>
          <p className="section-lead">
            Select a coffee discipline or swap the 3D brewing vessel—inspect a naked portafilter shot, glass V60 carafe, octagonal Moka pot, or tulip porcelain cup.
          </p>

          <div className="type-tabs" role="tablist" aria-label="Coffee types">
            {COFFEE_TYPES.map((coffee, index) => {
              const isSelected = coffee.id === active.id;
              return (
                <button
                  key={coffee.id}
                  role="tab"
                  aria-selected={isSelected}
                  className={`type-tab ${isSelected ? 'is-active' : ''}`}
                  onClick={() => onSelect(coffee)}
                >
                  <span className="tab-num">0{index + 1}</span>
                  <span className="tab-name">
                    {coffee.name
                      .replace('Single-Origin ', '')
                      .replace('Atelier ', '')
                      .replace('Micro-Silk ', '')
                      .replace('Velvet ', '')
                      .replace('V60 Amber ', '')}
                  </span>
                </button>
              );
            })}
          </div>

          {/* 3D Gear Switcher Bar */}
          <div className="vessel-switcher-row" role="group" aria-label="3D brewing vessel">
            <span className="mono-label">3D VESSEL:</span>
            <div className="vessel-pills">
              {VESSEL_OPTIONS.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  className={`vessel-pill ${vesselMode === v.id ? 'is-active' : ''}`}
                  onClick={() => onSelectVessel(v.id)}
                >
                  {v.label}
                </button>
              ))}
            </div>
          </div>

          <div className="type-card">
            <div className="type-card-header">
              <div>
                <div className="mono-tag accent">{active.code}</div>
                <h3 className="type-card-title">{active.name}</h3>
                <p className="type-card-origin">{active.origin}</p>
              </div>
              <button type="button" className="btn-pour-mini" onClick={onTriggerPour}>
                Pour Shot
              </button>
            </div>

            <p className="type-card-desc">{active.description}</p>

            <div className="composition-block">
              <div className="composition-header">
                <span className="mono-label">CUP COMPOSITION</span>
                <span className="mono-label">{active.volume} · {active.ratio}</span>
              </div>
              <div className="composition-bar">
                {active.layers.espresso > 0 && (
                  <div
                    className="comp-seg comp-espresso"
                    style={{ width: `${active.layers.espresso}%` }}
                    title={`Espresso ${active.layers.espresso}%`}
                  />
                )}
                {active.layers.water > 0 && (
                  <div
                    className="comp-seg comp-water"
                    style={{ width: `${active.layers.water}%` }}
                    title={`Filtered Coffee ${active.layers.water}%`}
                  />
                )}
                {active.layers.milk > 0 && (
                  <div
                    className="comp-seg comp-milk"
                    style={{ width: `${active.layers.milk}%` }}
                    title={`Steamed Milk ${active.layers.milk}%`}
                  />
                )}
                {active.layers.foam > 0 && (
                  <div
                    className="comp-seg comp-foam"
                    style={{ width: `${active.layers.foam}%` }}
                    title={`Crema / Foam ${active.layers.foam}%`}
                  />
                )}
              </div>
              <div className="composition-legend">
                {active.layers.espresso > 0 && (
                  <span><i className="dot dot-espresso" /> Espresso {active.layers.espresso}%</span>
                )}
                {active.layers.water > 0 && (
                  <span><i className="dot dot-water" /> Filter Brew {active.layers.water}%</span>
                )}
                {active.layers.milk > 0 && (
                  <span><i className="dot dot-milk" /> Steamed Cream {active.layers.milk}%</span>
                )}
                {active.layers.foam > 0 && (
                  <span><i className="dot dot-foam" /> Microfoam {active.layers.foam}%</span>
                )}
              </div>
            </div>

            <div className="type-bottom-grid">
              <div className="spec-mini-grid">
                <div className="spec-cell">
                  <span className="mono-label">TEMP</span>
                  <strong>{active.temp}</strong>
                </div>
                <div className="spec-cell">
                  <span className="mono-label">TIME</span>
                  <strong>{active.extractionTime}</strong>
                </div>
                <div className="spec-cell">
                  <span className="mono-label">ROAST</span>
                  <strong>{active.roast.split('·')[0]}</strong>
                </div>
                <div className="spec-cell">
                  <span className="mono-label">CAFFEINE</span>
                  <strong>{active.caffeineMg} mg</strong>
                </div>

                <div className="notes-wrap">
                  <span className="mono-label">TASTING NOTES</span>
                  <div className="notes-pills">
                    {active.notes.map((note) => (
                      <span key={note} className="note-pill">
                        {note}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="radar-box">
                <SensoryRadar metrics={active.sensory} />
              </div>
            </div>
          </div>
        </div>

        <div className="stage-spacer" aria-hidden="true">
          <div className="stage-hud-badge">
            <span className="mono-label">ACTIVE 3D HARDWARE</span>
            <strong>{VESSEL_OPTIONS.find((v) => v.id === vesselMode)?.label} · {active.name}</strong>
            <span className="mono-tag muted">MOVE CURSOR TO ORBIT</span>
          </div>
        </div>
      </div>
    </section>
  );
}
