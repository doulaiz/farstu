export const roofPriceDate = '2026-12-03';

const hornbach = (amount, path, basis = 'Hornbach retail reference') => ({
  amount, url:`https://www.hornbach.se/p/${path}/`, basis
});
const sealed = hornbach(85,'underlagsduk-mataki-haloten-steel-easyfix-3-1x12m/6102868',
  'Sealed underlay allowance; confirm the membrane and seams for your roof system');
const prices = {
  'covering-tiles':hornbach(100,'takpanna-benders-palema-benderit-2-kupig-tegelrod/5135056','Benders Palema price rounded from 98.21 SEK/m²'),
  'covering-standingSeam':{amount:389, url:'https://www.xn--pltgrossisten-qfb.se/takplat/trend/',
    basis:'Plåtgrossisten Plannja Trend 475 click-seam price reference'},
  'covering-standingSeam-low-pitch':{amount:550, url:'https://www.xn--pltgrossisten-qfb.se/takplat/plannja-trend-275/',
    basis:'Double-seam materials allowance benchmarked against 559 SEK/m² narrow click-seam panels; these are not a low-pitch substitute'},
  'roof-deck':hornbach(170,'raspontlucka-20x540x3600-mm-c14/8350899','Råspont decking price rounded from 169.24 SEK/m²'),
  'underlayment-standingSeam-standard':hornbach(83.25,'underlagsduk-mataki-haloten-steel-easyfix-3-1x12m/6102868'),
  'underlayment-standingSeam-low-pitch-sealed':sealed,
  'underlayment-tiles-standard':hornbach(41.69,'underlagspapp-mataki-yap-2200-14-0-67x15m/5108188'),
  'underlayment-tiles-sealed':sealed,
  'front-bearing-cap':hornbach(40,'regel-45x120x3600-mm-c24/5116761','Timber stock allowance before bevel cutting; confirm the required section'),
  'roof-fasteners':hornbach(500,'takpanneskruv-benders-palema-rostfri-4-8x75mm-100-pack/7991946',
    'Budget for system fasteners and seals, based on a 399 SEK screw pack plus a seal allowance'),
  'metal-fasteners':hornbach(500,'farmarskruv-precit-4-8x35mm-svart-250-pack/8457265',
    'Budget for system fasteners, clips and seals; a 220 SEK screw pack is a price benchmark only'),
  'eave-soffit':hornbach(260,'ytterpanel-grundmalad-22x95x3000-mm/8343217',
    'Soffit materials allowance: primed boards at 21.95 SEK/m plus ventilation trim'),
  'verge-cap':hornbach(22,'ytterpanel-grundmalad-22x95x3000-mm/8343217'),
  'verge-fillet':hornbach(9,'lakt-25x48x3600-mm-g4-0-g4-3/5116782','Batten stock price rounded; confirm the section'),
  'verge-underflashing':hornbach(44,'nock-ranndalsremsa-mataki-haloten-0-5x15m/6754178','Membrane strip price proxy (659 SEK per 15 m roll)'),
  'verge-flashing':hornbach(90,'vindskivebeslag-lindab-visk-110x2000mm-svart/5143562'),
  'eave-flashing':hornbach(85,'fotplat-lindab-svart-50x150x2000mm/5099602'),
  'eave-yep-strip':hornbach(8.34,'underlagspapp-mataki-yap-2200-14-0-67x15m/5108188',
    'Budget proxy only: 0.20 m of strip width at 41.69 SEK/m²; source YEP 2500 separately'),
  'wall-abutment':hornbach(160,'vagganslutning-precit-2000x30x0-5mm-antracit/12515989',
    'Custom ståndskiva allowance; standard wall flashing at 69.50 SEK/m is a lower-cost benchmark'),
  gutter:hornbach(180,'hangranna-lindab-svart-125x4000mm/5099499',
    '125 mm gutter at 73.75 SEK/m plus an allowance for brackets, ends and a joiner'),
  downpipe:hornbach(750,'stupror-lindab-silvermetallic-87x2500mm/7799021',
    '87 mm pipe at 259 SEK plus a 125/87 outlet, bends, clips and discharge fitting'),
  'fascia-fasteners':hornbach(200,'tt-trallskruv-thuresson-fastening-4-2x55mm-rostfritt-stal-a2-250-pack/8023358',
    'Trim fixing allowance; stainless wood screws and compatible flashing fixings')
};

export function roofPrice(id, material) {
  return prices[id === 'roof-fasteners' && material === 'standingSeam' ? 'metal-fasteners' : id];
}
