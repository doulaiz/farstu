import { standingFlashing } from './roofing.js';

export const planningTopics = [
  {
    title: '1. Structural checks',
    fields: [
      { key: 'roofDeadLoad', label: 'Roof dead load (kN/m²)', initial: null, min: 0, max: 20, step: 0.01, unit: 'kN/m²' },
      { key: 'roofDriftLoad', label: 'Additional snow drift load at house (kN/m²)', initial: null, min: 0, max: 50, step: 0.01, unit: 'kN/m²' },
      { key: 'roofUplift', label: 'Roof wind uplift pressure (kN/m²)', initial: null, min: 0, max: 20, step: 0.01, unit: 'kN/m²' },
      { key: 'roofSlidingSnow', label: 'Snow from higher roof', initial: '', options: ['No exposure identified', 'Specialist assessment needed'] }
    ],
    review: (model, site) => [
      `Ground snow load: ${site.snow} kN/m²${site.defaults.includes('snow') ? ' (assumed)' : ' (entered)'}. This is not a roof snow load.`,
      ...loadInputs(site),
      'Have the designer check load combinations, snow drift and sliding snow, wind pressure/suction, bearing, deflection, connections and overhangs. Modelled stock sizes are not verified.'
    ]
  },
  {
    title: '2. Roof support at the house',
    fields: [
      { key: 'ledgerBacking', label: 'House wall backing observed at ledger', initial: '', options: ['Structural timber located', 'Structural masonry located', 'No suitable backing found'] },
      { key: 'rearSupport', label: 'Proposed rear roof support', initial: '', options: ['Ledger', 'Independent beam and posts'] }
    ],
    review: (model, site) => [
      `House backing: ${site.ledgerBacking || 'survey needed'}. Rear support: ${site.rearSupport || 'not selected'}.`,
      ...(site.rearSupport === 'Independent beam and posts'
        ? ['The model still shows a ledger. Draw a rear beam, posts, bracing and designed footings before using this alternative. Keep a separate weatherproof joint at the house.']
        : [site.ledgerBacking && site.ledgerBacking !== 'No suitable backing found'
          ? 'Backing is recorded, not verified. Check condition, anchor embedment, edge distances and how the existing wall and foundation carry the reactions.'
          : 'Do not rely on the ledger until sound structural backing is verified. Consider an independently supported rear beam if none is suitable.']),
      'Specify rear rafter connectors and front uplift ties; do not fix through cladding alone.'
    ]
  },
  {
    title: '3. Bracing, headers and slab anchorage',
    fields: [
      { key: 'wallBracing', label: 'Proposed wall bracing system', initial: '', options: ['Structural sheathing', 'Engineered frame or straps'] },
      { key: 'slabAnchorage', label: 'Slab anchorage detail reference', initial: '', maxLength: 65 }
    ],
    review: (model, site) => [
      `Bracing: ${site.wallBracing || 'not selected'}. Slab detail: ${site.slabAnchorage || 'not supplied'}.`,
      ...(model.windows?.front ? [
        `Front wall rough spans beside the window: ${Math.round(model.windows.front.start)} and ${Math.round(model.width-model.windows.front.end)} mm. These include the jamb and corner framing; they are not rated bracing lengths.`
      ] : []),
      'Trace lateral loads and uplift from the roof through the braced walls and hold-downs into the foundation. Specify panel edges and fixings, engineered headers and bearings, sill anchors and a capillary break.'
    ]
  },
  {
    title: '4. Roof-to-house waterproofing',
    fields: [
      { key: 'requiredUpstand', label: 'Selected roof system minimum flashing upstand (mm)', initial: null, min: 1, max: 1000 }
    ],
    review: (model, site) => {
      const { left, right, bottom } = standingFlashing(model);
      const clearances = model.houseOpenings.filter(window =>
        window.left < right && window.right > left && window.head > bottom
      ).map(window => window.sill-bottom);
      const height = Math.max(model.flashingHeight, site.requiredUpstand ?? 0);
      return [
        model.roofMaterial === 'tiles'
          ? 'Tiles: show separate underflashing and standing flashing. Verify laps, tile closures and the upstand for this system; the TräGuiden 300 mm tile example is a reference, not a universal rule.'
          : 'Standing seam: use the metal supplier’s wall termination, including the underlay turn-up, counterflashing and seam end treatments.',
        `Modelled upstand: ${model.flashingHeight} mm. ${site.requiredUpstand === null
          ? 'System minimum not entered.' : `Entered system minimum: ${site.requiredUpstand} mm.`}`,
        ...(height > model.flashingHeight ? ['Modelled flashing is below the entered minimum.'] : []),
        ...(clearances.some(clearance => clearance <= height) ? ['Flashing or entered minimum reaches an existing window opening. Check trim and sill flashing too.'] : []),
        'Tie into the drainage layer behind the house cladding and drain both ends outward.'
      ];
    }
  },
  {
    title: '5. Ventilation and airtightness',
    fields: [
      { key: 'porchHeating', label: 'Porch heating strategy', initial: '', options: ['Heated', 'Unheated'] },
      { key: 'highVentDetail', label: 'High-level ventilation detail reference', initial: '', maxLength: 65 }
    ],
    review: (model, site) => [
      `Heating strategy: ${site.porchHeating || 'not selected'}.`,
      ...(site.porchHeating === 'Heated'
        ? [
          'Vented concept: detail a screened low-eave inlet, a continuous clear cavity and a weather-protected outlet at the high wall, not at a ridge.',
          `High outlet detail: ${site.highVentDetail || 'not supplied'}. Verify free area, insulation and moisture design, and seal the ceiling air/vapour layer to the walls and around penetrations.`
        ]
        : [site.porchHeating === 'Unheated'
          ? 'Check drying and condensation for the unheated enclosure; do not assume the heated roof build-up applies.'
          : 'Decide whether the porch will be heated before specifying the insulation, vapour control or ventilation.'])
    ]
  }
];

function loadInputs(site) {
  const load = (value, label) => `${label}: ${value === null ? 'not entered' : `${value} kN/m² (entered)`}.`;
  return [
    load(site.roofDeadLoad, 'Roof dead load'),
    load(site.roofDriftLoad, 'Additional snow drift'),
    load(site.roofUplift, 'Wind uplift'),
    `Snow from higher roof: ${site.roofSlidingSnow || 'not assessed'}.`
  ];
}
