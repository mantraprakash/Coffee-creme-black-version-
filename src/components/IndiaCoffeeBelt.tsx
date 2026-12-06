import { CloudRain, Compass, Mountain, Sprout } from 'lucide-react';
import { INDIA_ESTATES, type CoffeeEstate } from '../data/coffeeData';

interface IndiaCoffeeBeltProps {
  selectedEstateId: CoffeeEstate['id'];
  onSelectEstate: (estate: CoffeeEstate) => void;
}

export function IndiaCoffeeBelt({ selectedEstateId, onSelectEstate }: IndiaCoffeeBeltProps) {
  const active = INDIA_ESTATES.find((e) => e.id === selectedEstateId) ?? INDIA_ESTATES[0];

  return (
    <div className="belt-map-wrap">
      <div className="belt-map-canvas-box">
        {/* Stylized South India Western Ghats Topographic Map */}
        <svg viewBox="0 0 400 320" className="belt-svg" aria-label="South India Coffee Belt Map">
          <defs>
            <radialGradient id="beltGlow" cx="42%" cy="56%" r="52%">
              <stop offset="0%" stopColor="rgba(216, 159, 92, 0.32)" />
              <stop offset="65%" stopColor="rgba(107, 52, 16, 0.14)" />
              <stop offset="100%" stopColor="rgba(15, 7, 4, 0)" />
            </radialGradient>
          </defs>

          <rect x="0" y="0" width="400" height="320" fill="#150a05" />
          <rect x="0" y="0" width="400" height="320" fill="url(#beltGlow)" />

          {/* Latitude / Longitude editorial grid */}
          {[64, 128, 192, 256].map((y) => (
            <line key={`h-${y}`} x1="0" y1={y} x2="400" y2={y} stroke="rgba(242,229,211,0.06)" />
          ))}
          {[80, 160, 240, 320].map((x) => (
            <line key={`v-${x}`} x1={x} y1="0" x2={x} y2="320" stroke="rgba(242,229,211,0.06)" />
          ))}

          {/* Stylized Indian Peninsula West Coast & Western Ghats Spine */}
          <path
            d="M 110 20 L 295 20 L 270 115 L 245 200 L 205 292 L 178 272 L 154 210 L 128 145 L 106 82 Z"
            fill="#231209"
            stroke="rgba(242,229,211,0.22)"
            strokeWidth="1.5"
          />

          {/* Topographic Western Ghats elevation ridge lines */}
          <path
            d="M 134 75 C 142 125, 154 165, 188 242"
            fill="none"
            stroke="rgba(216,159,92,0.45)"
            strokeWidth="2.5"
            strokeDasharray="4 4"
          />
          <ellipse cx="164" cy="182" rx="44" ry="86" transform="rotate(-18 164 182)" fill="none" stroke="rgba(242,229,211,0.12)" />
          <ellipse cx="164" cy="182" rx="64" ry="112" transform="rotate(-18 164 182)" fill="none" stroke="rgba(242,229,211,0.07)" />

          {/* Monsoon Southwest Wind Flow Curves */}
          <path
            d="M 38 190 Q 88 175 128 160"
            fill="none"
            stroke="rgba(242,229,211,0.28)"
            strokeWidth="1.2"
            strokeDasharray="3 3"
          />
          <path
            d="M 46 230 Q 100 214 150 198"
            fill="none"
            stroke="rgba(242,229,211,0.28)"
            strokeWidth="1.2"
            strokeDasharray="3 3"
          />
          <text x="32" y="178" fill="rgba(242,229,211,0.48)" fontSize="8" fontFamily="JetBrains Mono, monospace">
            SW MONSOON
          </text>

          <text x="195" y="110" fill="rgba(242,229,211,0.34)" fontSize="8" fontFamily="JetBrains Mono, monospace">
            KARNATAKA
          </text>
          <text x="206" y="216" fill="rgba(242,229,211,0.52)" fontSize="8" fontFamily="JetBrains Mono, monospace">
            KERALA
          </text>

          {/* Estate Markers */}
          {INDIA_ESTATES.map((estate) => {
            const x = (estate.coords.x / 100) * 400;
            const y = (estate.coords.y / 100) * 320;
            const isSelected = estate.id === active.id;

            return (
              <g
                key={estate.id}
                className="estate-pin"
                onClick={() => onSelectEstate(estate)}
                onMouseEnter={() => onSelectEstate(estate)}
                style={{ cursor: 'pointer' }}
              >
                {isSelected && (
                  <circle cx={x} cy={y} r="17" fill="rgba(216,159,92,0.22)" stroke="#d89f5c" strokeWidth="1" />
                )}
                <circle
                  cx={x}
                  cy={y}
                  r={isSelected ? 6.5 : 4.8}
                  fill={isSelected ? '#faf7f2' : '#d89f5c'}
                  stroke="#150a05"
                  strokeWidth="2"
                />
                <text
                  x={x + 12}
                  y={y + 3}
                  fill={isSelected ? '#faf7f2' : '#d4baa0'}
                  fontSize={isSelected ? '10' : '8.8'}
                  fontWeight={isSelected ? '700' : '500'}
                  fontFamily="Plus Jakarta Sans, sans-serif"
                >
                  {estate.name.split(' ')[0]}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Selected Estate Telemetry Card */}
      <div className="belt-detail-card">
        <div className="belt-estate-tabs">
          {INDIA_ESTATES.map((estate) => (
            <button
              key={estate.id}
              type="button"
              className={`belt-tab ${estate.id === active.id ? 'is-active' : ''}`}
              onClick={() => onSelectEstate(estate)}
            >
              {estate.name.split(' ')[0]}
            </button>
          ))}
        </div>

        <div className="belt-detail-body">
          <span className="mono-tag dark-accent">{active.state.toUpperCase()} · WESTERN GHATS</span>
          <h4>{active.name}</h4>
          <p className="belt-impact">{active.flavorImpact}</p>

          <div className="belt-metrics">
            <div>
              <span><Mountain size={12} /> ELEVATION</span>
              <strong>{active.elevation}</strong>
            </div>
            <div>
              <span><CloudRain size={12} /> RAINFALL</span>
              <strong>{active.rainfall}</strong>
            </div>
            <div>
              <span><Sprout size={12} /> INTERCROPS</span>
              <strong>{active.companions}</strong>
            </div>
            <div>
              <span><Compass size={12} /> CULTIVAR</span>
              <strong>{active.cultivar}</strong>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
