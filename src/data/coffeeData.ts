export type VesselMode = 'cup' | 'portafilter' | 'v60' | 'mokapot';

export interface CoffeeVisualConfig {
  liquidColor: string;
  cremaColor: string;
  foamHeight: number; // 0 to 1
  fillLevel: number;  // 0.35 to 0.92
  steamAmount: number; // 0 to 1
  cupScale: [number, number, number];
  iced?: boolean;
  swirlIntensity: number;
}

export interface SensoryMetrics {
  acidity: number;
  sweetness: number;
  body: number;
  bitterness: number;
  aroma: number;
}

export interface CoffeeType {
  id: 'espresso' | 'cortado' | 'cappuccino' | 'flat-white' | 'pour-over';
  code: string;
  name: string;
  subtitle: string;
  origin: string;
  roast: string;
  volume: string;
  temp: string;
  ratio: string;
  extractionTime: string;
  caffeineMg: number;
  defaultVessel: VesselMode;
  description: string;
  notes: string[];
  layers: {
    espresso: number;
    milk: number;
    foam: number;
    water: number;
  };
  sensory: SensoryMetrics;
  visuals: CoffeeVisualConfig;
}

export const COFFEE_TYPES: CoffeeType[] = [
  {
    id: 'espresso',
    code: 'CR-01 / CONCENTRATE',
    name: 'Single-Origin Espresso',
    subtitle: '9-Bar Thermal Precision',
    origin: 'Wayanad, Kerala · Washed Selection 9',
    roast: 'Medium-Dark · 204°C Drop',
    volume: '36 ml',
    temp: '93.0 °C',
    ratio: '1 : 2.0',
    extractionTime: '28 sec',
    caffeineMg: 68,
    defaultVessel: 'portafilter',
    description:
      'Pure, pressurized emulsion. Fine-ground coffee suspended under nine bars of hydraulic force yields a dense mahogany body crowned with tiger-striped golden crema.',
    notes: ['70% Dark Cacao', 'Roasted Almond', 'Caramelized Fig'],
    layers: { espresso: 85, milk: 0, foam: 15, water: 0 },
    sensory: { acidity: 48, sweetness: 72, body: 94, bitterness: 65, aroma: 92 },
    visuals: {
      liquidColor: '#1f0e06',
      cremaColor: '#c98a4b',
      foamHeight: 0.16,
      fillLevel: 0.56,
      steamAmount: 0.72,
      cupScale: [0.88, 0.84, 0.88],
      swirlIntensity: 0.9,
    },
  },
  {
    id: 'cortado',
    code: 'CR-02 / EQUILIBRIUM',
    name: 'Velvet Cortado',
    subtitle: 'Symmetric 1:1 Extraction',
    origin: 'Coorg, Karnataka · Pulped Natural',
    roast: 'Medium · Balanced Maillard',
    volume: '120 ml',
    temp: '62.0 °C',
    ratio: '1 : 1 Milk',
    extractionTime: '27 sec',
    caffeineMg: 120,
    defaultVessel: 'cup',
    description:
      'Double ristretto cut cleanly with an equal volume of lightly textured warm milk. Acidity softens into toasted sweetness while retaining unmistakable espresso structure.',
    notes: ['Toasted Hazelnut', 'Brown Butter', 'Milk Chocolate'],
    layers: { espresso: 45, milk: 45, foam: 10, water: 0 },
    sensory: { acidity: 32, sweetness: 86, body: 82, bitterness: 42, aroma: 84 },
    visuals: {
      liquidColor: '#6d4126',
      cremaColor: '#e6ccb0',
      foamHeight: 0.28,
      fillLevel: 0.72,
      steamAmount: 0.55,
      cupScale: [0.94, 0.92, 0.94],
      swirlIntensity: 0.65,
    },
  },
  {
    id: 'cappuccino',
    code: 'CR-03 / AERATED',
    name: 'Atelier Cappuccino',
    subtitle: 'High-Loft Microfoam Dome',
    origin: 'Chikmagalur, Karnataka · Kent Arabica',
    roast: 'Medium · Sweet Caramel',
    volume: '175 ml',
    temp: '64.5 °C',
    ratio: '1 : 1 : 1',
    extractionTime: '26 sec',
    caffeineMg: 75,
    defaultVessel: 'cup',
    description:
      'A classic tripartite architecture: concentrated espresso anchored beneath steamed cream and a buoyant, porcelain-white microfoam cloud dusted with aroma.',
    notes: ['Sweet Cream', 'Brioche', 'Candied Orange'],
    layers: { espresso: 30, milk: 32, foam: 38, water: 0 },
    sensory: { acidity: 28, sweetness: 90, body: 76, bitterness: 30, aroma: 80 },
    visuals: {
      liquidColor: '#8d5b3c',
      cremaColor: '#faf4eb',
      foamHeight: 0.85,
      fillLevel: 0.86,
      steamAmount: 0.62,
      cupScale: [1.06, 1.0, 1.06],
      swirlIntensity: 0.35,
    },
  },
  {
    id: 'flat-white',
    code: 'CR-04 / SILK',
    name: 'Micro-Silk Flat White',
    subtitle: 'Folded Glossy Emulsion',
    origin: 'Idukki, Kerala · Monsoon Honey',
    roast: 'Medium-Light · Crisp',
    volume: '160 ml',
    temp: '61.0 °C',
    ratio: '1 : 3.5',
    extractionTime: '29 sec',
    caffeineMg: 130,
    defaultVessel: 'cup',
    description:
      'Double espresso folded seamlessly into ultra-fine, wet-paint microfoam. Zero dry froth—just an unbroken ribbon of cream and roasted intensity from rim to bottom.',
    notes: ['Salted Caramel', 'Shortbread', 'Stone Fruit'],
    layers: { espresso: 35, milk: 52, foam: 13, water: 0 },
    sensory: { acidity: 40, sweetness: 88, body: 85, bitterness: 36, aroma: 87 },
    visuals: {
      liquidColor: '#9b6a47',
      cremaColor: '#f1dfca',
      foamHeight: 0.34,
      fillLevel: 0.84,
      steamAmount: 0.58,
      cupScale: [1.0, 0.98, 1.0],
      swirlIntensity: 0.78,
    },
  },
  {
    id: 'pour-over',
    code: 'CR-05 / CLARITY',
    name: 'V60 Amber Pour-Over',
    subtitle: 'Gravity-Fed Floral Filter',
    origin: 'Munnar, Kerala · High Mist Natural',
    roast: 'Light · High Elevation',
    volume: '250 ml',
    temp: '94.0 °C',
    ratio: '1 : 16',
    extractionTime: '2 min 45 sec',
    caffeineMg: 145,
    defaultVessel: 'v60',
    description:
      'Slow concentric pulse-pouring through paper filtration isolates crystalline aromatics and tea-like translucency—delicate jasmine and citrus without heavy oils.',
    notes: ['Bergamot', 'White Peach', 'Wildflower Honey'],
    layers: { espresso: 0, milk: 0, foam: 2, water: 98 },
    sensory: { acidity: 88, sweetness: 82, body: 44, bitterness: 18, aroma: 96 },
    visuals: {
      liquidColor: '#5c280e',
      cremaColor: '#9f5629',
      foamHeight: 0.04,
      fillLevel: 0.88,
      steamAmount: 0.88,
      cupScale: [1.04, 1.08, 1.04],
      swirlIntensity: 0.45,
    },
  },
];

export interface TelemetrySpec {
  index: string;
  label: string;
  value: string;
  detail: string;
}

export const EXTRACTION_SPECS: TelemetrySpec[] = [
  {
    index: '01',
    label: 'BURR GEOMETRY',
    value: '83 mm Titanium Flat',
    detail: 'Unimodal particle distribution within ±12 microns for syrupy clarity without astringency.',
  },
  {
    index: '02',
    label: 'THERMAL LOOP',
    value: '93.0 °C ± 0.1°',
    detail: 'Dual-PID saturated brass group head eliminates intra-shot temperature drift.',
  },
  {
    index: '03',
    label: 'PRESSURE CURVE',
    value: '0 → 9.0 → 6.2 BAR',
    detail: 'Gentle 6-second pre-infusion bloom before ramping to full hydraulic extraction.',
  },
  {
    index: '04',
    label: 'CREMA DENSITY',
    value: '4.2 mm Micro-Emulsion',
    detail: 'CO₂ trapped inside lipid-rich coffee oils forms a resilient golden-caramel crown.',
  },
];

export interface CoffeeEstate {
  id: 'wayanad' | 'munnar' | 'coorg' | 'chikmagalur';
  name: string;
  state: string;
  elevation: string;
  rainfall: string;
  companions: string;
  flavorImpact: string;
  cultivar: string;
  coords: { x: number; y: number }; // percentage on South India map canvas
}

export const INDIA_ESTATES: CoffeeEstate[] = [
  {
    id: 'wayanad',
    name: 'Wayanad Hills',
    state: 'Kerala',
    elevation: '1,250 m',
    rainfall: '2,850 mm / yr',
    companions: 'Black Pepper · Cardamom · Areca',
    flavorImpact: 'Deep dark cacao body with warm Malabar spice finish and thick crema.',
    cultivar: 'Robusta Peridenia & Selection 9',
    coords: { x: 42, y: 58 },
  },
  {
    id: 'munnar',
    name: 'Munnar Cloud Forest',
    state: 'Kerala',
    elevation: '1,480 m',
    rainfall: '3,100 mm / yr',
    companions: 'Cardamom · Silver Oak · Wild Mist',
    flavorImpact: 'Silky honeyed sweetness, bright citrus peel, and lingering floral lift.',
    cultivar: 'High-Altitude Washed Arabica',
    coords: { x: 52, y: 74 },
  },
  {
    id: 'coorg',
    name: 'Coorg (Kodagu)',
    state: 'Karnataka',
    elevation: '1,180 m',
    rainfall: '2,600 mm / yr',
    companions: 'Mandarin · Pepper · Rosewood',
    flavorImpact: 'Toasted hazelnut, smooth chocolate mouthfeel, and gentle sweet-orange brightness.',
    cultivar: 'SLN 795 & Catuai',
    coords: { x: 37, y: 45 },
  },
  {
    id: 'chikmagalur',
    name: 'Chikmagalur (Bababudangiri)',
    state: 'Karnataka',
    elevation: '1,320 m',
    rainfall: '2,400 mm / yr',
    companions: 'Vanilla · Jackfruit · Silver Oak',
    flavorImpact: 'Birthplace of Indian coffee—caramelized fig, molasses, and velvety finish.',
    cultivar: 'Heritage Kent & Chandragiri',
    coords: { x: 34, y: 31 },
  },
];

export type FlavorDirection = 'floral' | 'chocolate' | 'caramel' | 'spiced';

export interface TasteProfile {
  intensity: number; // 1 to 5
  creaminess: number; // 0 to 4 (0 = Black, 4 = Extra Creamy)
  flavor: FlavorDirection;
  temp: 'hot' | 'iced';
}

export interface SignatureBrewMatch {
  title: string;
  badge: string;
  origin: string;
  summary: string;
  recipe: {
    dose: string;
    yield: string;
    temperature: string;
    grind: string;
  };
  tastingNotes: string[];
  sensory: SensoryMetrics;
  visuals: CoffeeVisualConfig;
}

export function matchSignatureBrew(profile: TasteProfile): SignatureBrewMatch {
  const { intensity, creaminess, flavor, temp } = profile;
  const isIced = temp === 'iced';

  const roastDarkness = (intensity - 1) / 4;
  const creamRatio = creaminess / 4;

  const blackHue = roastDarkness > 0.6 ? '#1b0b04' : roastDarkness > 0.3 ? '#3b1909' : '#632c11';
  const creamyHue =
    creamRatio === 0
      ? blackHue
      : creamRatio < 0.35
      ? '#5b331b'
      : creamRatio < 0.7
      ? '#94623f'
      : '#c89e74';

  const cremaColor =
    creamRatio === 0
      ? roastDarkness > 0.5
        ? '#c78849'
        : '#a66230'
      : creamRatio < 0.4
      ? '#e0be9b'
      : '#faf3e8';

  const originMap: Record<FlavorDirection, { origin: string; notes: string[]; roastLabel: string }> = {
    floral: {
      origin: 'Munnar, Kerala · High Mist Arabica',
      notes: ['Jasmine Blossom', 'Meyer Lemon', 'Honeycomb'],
      roastLabel: 'Light Precision Roast',
    },
    chocolate: {
      origin: 'Coorg, Karnataka · Pulped Natural',
      notes: ['Dark Ganache', 'Roasted Hazelnut', 'Cocoa Nib'],
      roastLabel: 'Medium-Dark Velvet Roast',
    },
    caramel: {
      origin: 'Chikmagalur · Red Honey Kent',
      notes: ['Burnt Caramel', 'Toasted Almond', 'Sweet Fig'],
      roastLabel: 'Medium Golden Roast',
    },
    spiced: {
      origin: 'Wayanad, Kerala · Shade Monsoon',
      notes: ['Cardamom Pod', 'Cedarwood', 'Molasses'],
      roastLabel: 'Deep Espresso Roast',
    },
  };

  const flavorInfo = originMap[flavor];

  let styleName = 'Espresso';
  if (creaminess === 0) {
    styleName = isIced
      ? intensity <= 2
        ? 'Flash-Chilled Pour-Over'
        : 'Iced Americano Noir'
      : intensity <= 2
      ? 'V60 Single-Origin Filter'
      : intensity >= 4
      ? 'Double Ristretto'
      : 'Long Black';
  } else if (creaminess === 1) {
    styleName = isIced ? 'Iced Espresso Macchiato' : 'Silky Cortado';
  } else if (creaminess === 2) {
    styleName = isIced ? 'Iced Flat White' : 'Micro-Foam Flat White';
  } else if (creaminess === 3) {
    styleName = isIced ? 'Chilled Cream Latte' : 'Velvet Latte';
  } else {
    styleName = isIced ? 'Cold Foam Cream Breve' : 'Cloud Cappuccino';
  }

  const prefix =
    flavor === 'floral'
      ? 'Bright'
      : flavor === 'chocolate'
      ? 'Velvet'
      : flavor === 'caramel'
      ? 'Golden'
      : 'Spiced';

  const title = `${prefix} ${styleName}`;

  const acidity =
    (flavor === 'floral' ? 84 : flavor === 'caramel' ? 54 : flavor === 'chocolate' ? 32 : 24) -
    roastDarkness * 18 -
    creamRatio * 20;
  const sweetness =
    55 + creamRatio * 34 + (flavor === 'caramel' ? 14 : flavor === 'chocolate' ? 8 : 4);
  const body = 38 + roastDarkness * 35 + creamRatio * 24;
  const bitterness = Math.max(12, 20 + roastDarkness * 55 - creamRatio * 24);
  const aroma = 72 + (flavor === 'floral' ? 22 : flavor === 'spiced' ? 18 : 14) - (isIced ? 8 : 0);

  const clamp = (n: number) => Math.round(Math.max(12, Math.min(98, n)));

  return {
    title,
    badge: `${isIced ? 'CHILLED · 4°C' : 'HOT · 64–93°C'} · ${flavorInfo.roastLabel.toUpperCase()}`,
    origin: flavorInfo.origin,
    summary:
      creaminess === 0
        ? `Pure, unmasked ${flavor} clarity tuned to intensity ${intensity}/5. Clean extraction highlights Western Ghats terroir without milk dilution.`
        : `Balanced ${flavor} aromatics folded into ${
            creaminess >= 3 ? 'lush, cushiony microfoam' : 'a sleek satin milk emulsion'
          } tailored to your ${isIced ? 'chilled' : 'steaming'} preference.`,
    recipe: {
      dose: intensity >= 4 ? '20.5 g' : intensity <= 2 ? '16.0 g' : '18.5 g',
      yield: creaminess === 0 ? (intensity >= 4 ? '36 ml' : '240 ml') : `${110 + creaminess * 30} ml`,
      temperature: isIced ? '4.0 °C (Flash Chilled)' : creaminess > 0 ? '63.0 °C Milk' : '93.5 °C',
      grind: intensity >= 4 ? '210 μm Fine' : intensity <= 2 ? '580 μm Medium-Coarse' : '270 μm Espresso',
    },
    tastingNotes: flavorInfo.notes,
    sensory: {
      acidity: clamp(acidity),
      sweetness: clamp(sweetness),
      body: clamp(body),
      bitterness: clamp(bitterness),
      aroma: clamp(aroma),
    },
    visuals: {
      liquidColor: creamyHue,
      cremaColor,
      foamHeight: isIced ? 0.14 + creamRatio * 0.38 : 0.08 + creamRatio * 0.72,
      fillLevel: 0.62 + creamRatio * 0.24,
      steamAmount: isIced ? 0 : 0.48 + (1 - creamRatio) * 0.4,
      cupScale: creaminess >= 3 ? [1.05, 1.02, 1.05] : creaminess === 0 && intensity >= 4 ? [0.9, 0.88, 0.9] : [1, 1, 1],
      iced: isIced,
      swirlIntensity: creaminess === 0 ? 0.85 : 0.6,
    },
  };
}
