export const lumberPriceDate = '2026-12-03';

const hornbach = (amount, path) => ({
  amount, url:`https://www.hornbach.se/p/${path}/`, basis:'Hornbach retail estimate', unit:'metre'
});
const kBygg = (piecePrice, length, path) => ({
  amount:Math.round(piecePrice/length*100)/100, url:`https://k-bygg.se/produkt/${path}`,
  basis:'K-Bygg retail estimate', unit:'metre'
});
const c24Short = kBygg(85,2.5,'regel-obh-45x70x2500-gran-c24/7322660079138');
const prices = {
  'frame:45:70':c24Short,
  'frame:45:95':hornbach(30.75,'regel-45x95x3600-mm-c24/5116758'),
  'frame:45:120':hornbach(39.95,'regel-45x120x3600-mm-c24/5116761'),
  'frame:45:145':hornbach(51.65,'regel-45x145x3600-mm-c24/8552046'),
  'frame:45:170':hornbach(60.45,'regel-45x170x3600-mm-c24/8552048'),
  'frame:45:195':hornbach(65.95,'regel-45x195x3600-mm-c24/8552050'),
  'frame:45:220':hornbach(76.95,'regel-45x220x3600-mm-c24/8552052'),
  'frame:45:245':kBygg(629,5.4,'regel-obh-45x245x5400-gran-c24/7340011920182'),
  'frame:70:70':{...c24Short, amount:Math.round(c24Short.amount*70/45*100)/100,
    basis:'70 × 70 proxy · scaled from K-Bygg 45 × 70 C24'},
  'panel:70:22':hornbach(14.95,'ytterpanel-obehandlad-22x70x4200-mm/8350902'),
  'panel:95:22':hornbach(16.95,'ytterpanel-obehandlad-22x95x3000-mm/8350903'),
  'panel:120:22':hornbach(20.95,'ytterpanel-obehandlad-22x120x3000-mm/8350887'),
  'panel:145:22':hornbach(26.95,'ytterpanel-obehandlad-22x145x4200mm/8350891'),
  'panel:170:22':hornbach(30.95,'ytterpanel-obehandlad-22x170x4200-mm/8350893'),
  'panel:195:22':hornbach(37.95,'ytterpanel-obehandlad-22x195x4200-mm/8350894'),
  'batten:36:25':hornbach(6.95,'lakt-25x36x3600mm-g4-0-g4-3/5116786'),
  'batten:48:25':hornbach(8.75,'lakt-25x48x3600-mm-g4-0-g4-3/5116782'),
  'service:70:28':hornbach(18.45,'glespanel-28x70x4200-mm/8212211')
};

export function lumberPrice({family,width,depth}) {
  return prices[`${family}:${width}:${depth}`];
}
