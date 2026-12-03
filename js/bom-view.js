import { buildBom, lumberLocations } from './bom.js';
import { catalogueDate } from './derome.js';
import { lumberPrice, lumberPriceDate } from './lumber-prices.js';
import { buildRoofSchedule } from './roofing.js';
import { roofPrice, roofPriceDate } from './roof-prices.js';
import { createNumberFormat } from './number-format.js';
import { LUMBER_QUOTES_KEY as storageKey, ROOF_QUOTES_KEY as roofStorageKey } from './storage.js';
const maxQuote = 10000000;
const validQuote = amount => amount === null || (Number.isFinite(amount) && amount >= 0 && amount <= maxQuote);
const number = createNumberFormat({ maximumFractionDigits: 3 });
const money = createNumberFormat({ minimumFractionDigits: 2, maximumFractionDigits: 2 });
const invalidQuoteMessage = `Enter a quote from 0 to ${number.format(maxQuote)} SEK or leave the field blank. The previous quote is unchanged.`;
const crossSection = item => item.family === 'frame' ? `${item.width} × ${item.depth}` : `${item.depth} × ${item.width}`;

function cell(row, value, className) {
  const td = row.insertCell();
  td.textContent = value;
  if (className) td.className = className;
  return td;
}

function priceSource(estimate) {
  const source = document.createElement('a');
  if (estimate) {
    source.href = estimate.url;
    source.textContent = estimate.basis;
    source.target = '_blank';
    source.rel = 'noopener noreferrer';
  }
  return source;
}

function readQuotes(status) {
  try {
    const text = localStorage.getItem(storageKey);
    if (text === null) return new Map();
    const quotes = JSON.parse(text);
    if (!Array.isArray(quotes) || !quotes.every(entry => Array.isArray(entry) && entry.length === 2 &&
      typeof entry[0] === 'string' && ['piece','metre'].includes(entry[1]?.unit) &&
      validQuote(entry[1].amount))) {
      throw new Error('Unrecognized quote format.');
    }
    return new Map(quotes);
  } catch (error) {
    console.warn('Derome quotes could not be loaded.', error);
    status.textContent = 'Saved quotes could not be loaded. You can enter them again.';
    return new Map();
  }
}

function readRoofQuotes(status) {
  try {
    const text = localStorage.getItem(roofStorageKey);
    if (text === null) return new Map();
    const quotes = JSON.parse(text);
    if (!Array.isArray(quotes) || !quotes.every(entry => Array.isArray(entry) && entry.length === 2 &&
      typeof entry[0] === 'string' &&
      validQuote(entry[1]))) {
      throw new Error('Unrecognized roof quote format.');
    }
    return new Map(quotes);
  } catch (error) {
    console.warn('Roof quotes could not be loaded.', error);
    status.textContent = 'Saved roof quotes could not be loaded. You can enter them again.';
    return new Map();
  }
}

export function createBomView($) {
  const bom = $('bom-view');
  const status = $('bom-status'), priceStatus = $('bom-price-status'), total = $('bom-total');
  const body = $('bom-rows');
  const time = $('bom-catalogue-date');
  const priceTime = $('bom-price-date');
  const roofBody = $('roof-rows');
  const roofTotal = $('roof-total');
  const roofPriceStatus = $('roof-price-status');
  const roofPriceTime = $('roof-price-date');
  time.dateTime = time.textContent = catalogueDate;
  priceTime.dateTime = priceTime.textContent = lumberPriceDate;
  roofPriceTime.dateTime = roofPriceTime.textContent = roofPriceDate;
  const quotes = readQuotes(priceStatus);
  const roofQuotes = readRoofQuotes(roofPriceStatus);
  let quoteError = priceStatus.textContent, roofQuoteError = roofPriceStatus.textContent;
  let latest, rendered, valid;

  function showPriceStatus(status, fields, error) {
    const invalid = fields.some(({input}) => input?.hasAttribute('aria-invalid'));
    status.textContent = [invalid ? invalidQuoteMessage : '',error].filter(Boolean).join(' ');
  }

  function render() {
    if (!latest) {
      status.textContent = 'No valid design is available.';
      return;
    }
    status.textContent = valid ? '' : 'Showing the last valid design. Fix the highlighted parameters in Designer to update this estimate.';
    if (latest === rendered) return;
    const rows = buildBom(latest);
    const roofRows = buildRoofSchedule(latest);
    const fragment = document.createDocumentFragment();
    const roofFragment = document.createDocumentFragment();
    const priceFields = [];
    const roofPriceFields = [];

    function refreshTotals() {
      let subtotal = 0, priced = 0, unpriced = 0, unmatched = 0;
      for (const {row,output,input,unit,estimate,source,reset} of priceFields) {
        if (!row.stock) {
          unmatched += row.cuts.length;
          continue;
        }
        const override = quotes.get(row.stock.sku);
        const quote = override ?? estimate;
        const amount = quote?.amount;
        if (!input.hasAttribute('aria-invalid')) {
          if (input !== document.activeElement) input.value = amount ?? '';
          unit.value = quote?.unit ?? 'piece';
        }
        source.hidden = Boolean(override) || !estimate;
        reset.hidden = !override || !estimate;
        if (amount == null) {
          output.textContent = 'Quote needed';
          unpriced++;
        } else {
          const factor = quote.unit === 'metre' ? row.stock.length*row.boards.length/1000 : row.boards.length;
          const cost = Math.round(amount*factor*100)/100;
          output.textContent = money.format(cost);
          subtotal += cost;
          priced++;
        }
      }
      const partial = unpriced || unmatched;
      total.textContent = `${partial ? 'Partial lumber estimate' : 'Estimated lumber total'}: ${
        priced ? `${money.format(subtotal)} SEK` : 'not yet priced'}${unpriced ? ` · ${unpriced} unpriced rows` : ''}${
        unmatched ? ` · ${unmatched} pieces need stock` : ''}`;
      showPriceStatus(priceStatus,priceFields,quoteError);
    }

    function refreshRoofTotals(changedId) {
      let subtotal = 0, priced = 0, unpriced = 0;
      for (const {row,output,input,estimate,reset} of roofPriceFields) {
        const overridden = roofQuotes.has(row.id);
        const amount = overridden ? roofQuotes.get(row.id) : estimate?.amount;
        if (row.id === changedId || !input.hasAttribute('aria-invalid')) {
          if (input !== document.activeElement) input.value = amount ?? '';
          input.removeAttribute('aria-invalid');
        }
        reset.hidden = !overridden || !estimate;
        if (amount == null) {
          output.textContent = 'Quote needed';
          unpriced++;
        } else {
          const cost = Math.round(amount*row.quantity*100)/100;
          output.textContent = money.format(cost);
          subtotal += cost;
          priced++;
        }
      }
      roofTotal.textContent = `${unpriced ? 'Partial roof estimate' : 'Estimated roof total'}: ${
        priced ? `${money.format(subtotal)} SEK` : 'not yet priced'}${unpriced ? ` · ${unpriced} unpriced rows` : ''}`;
      showPriceStatus(roofPriceStatus,roofPriceFields,roofQuoteError);
    }

    for (const row of rows) {
      const tr = document.createElement('tr');
      fragment.append(tr);
      const material = document.createElement('th');
      material.scope = 'row';
      material.textContent = row.product ? `${crossSection(row.product)} ${row.product.name}` : `${crossSection(row.cuts[0])} ${row.cuts[0].family} timber`;
      tr.append(material);
      cell(tr,lumberLocations(row.cuts).join('; '));
      const ripWidths = [...new Set(row.cuts.filter(cut => cut.width < row.product?.width).map(cut => cut.width))].sort((a,b) => a-b);
      if (ripWidths.length) {
        const rip = document.createElement('div');
        rip.textContent = `Rip stock to ${ripWidths.join(' / ')} mm`;
        material.append(rip);
      }
      const length = cell(tr,'','numeric');
      if (row.stock) {
        const link = document.createElement('a');
        link.href = row.stock.url;
        link.textContent = number.format(row.stock.length);
        link.title = `Derome stock ${row.stock.sku}`;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        length.append(link);
      } else {
        material.classList.add('bom-flag');
        const reason = row.product ? 'No listed length fits' : 'Section not listed';
        length.textContent = `${reason} · longest ${number.format(Math.max(...row.cuts.map(cut => cut.length)))} mm`;
      }
      cell(tr,row.stock ? number.format(row.boards.length) : `${number.format(row.cuts.length)} needed`,'numeric');
      const quoteCell = cell(tr,'—');
      const output = cell(tr,'—','numeric');
      if (!row.stock) {
        priceFields.push({row,output});
        continue;
      }
      quoteCell.textContent = '';
      const controls = document.createElement('div');
      controls.className = 'bom-quote';
      const input = document.createElement('input');
      Object.assign(input,{type:'number',step:'any',min:'0',max:String(maxQuote),inputMode:'decimal'});
      input.setAttribute('aria-label',`Quoted SEK for ${crossSection(row.product)}, ${row.stock.length} mm`);
      const unit = document.createElement('select');
      unit.setAttribute('aria-label',`Quote unit for ${crossSection(row.product)}, ${row.stock.length} mm`);
      unit.add(new Option('per piece','piece'));
      unit.add(new Option('per metre','metre'));
      controls.append(input,unit);
      const estimate = lumberPrice(row.product);
      const source = priceSource(estimate);
      const reset = document.createElement('button');
      reset.type = 'button';
      reset.textContent = 'Use estimate';
      quoteCell.append(controls,source,reset);
      priceFields.push({row,output,input,unit,estimate,source,reset});
      function persistQuotes() {
        quoteError = '';
        try {
          localStorage.setItem(storageKey,JSON.stringify([...quotes]));
        } catch (error) {
          console.warn('Lumber quotes could not be saved.', error);
          quoteError = 'Your quote was applied but could not be saved in this browser.';
        }
        refreshTotals();
      }
      function saveQuote() {
        if (!input.validity.valid) {
          input.setAttribute('aria-invalid','true');
          showPriceStatus(priceStatus,priceFields,quoteError);
          return;
        }
        input.removeAttribute('aria-invalid');
        quotes.set(row.stock.sku,{amount:input.value === '' ? null : input.valueAsNumber, unit:unit.value});
        persistQuotes();
      }
      input.addEventListener('change',saveQuote);
      unit.addEventListener('change',saveQuote);
      reset.addEventListener('click',() => {
        input.removeAttribute('aria-invalid');
        quotes.delete(row.stock.sku);
        persistQuotes();
      });
    }
    for (const item of roofRows) {
      const tr = document.createElement('tr');
      roofFragment.append(tr);
      const role = document.createElement('th');
      role.scope = 'row';
      role.textContent = item.role;
      tr.append(role);
      cell(tr,number.format(item.quantity),'numeric');
      cell(tr,item.unit);
      const quoteCell = cell(tr,'');
      const input = document.createElement('input');
      Object.assign(input,{type:'number',step:'any',min:'0',max:String(maxQuote),inputMode:'decimal'});
      input.setAttribute('aria-label',`Quoted SEK per ${item.unit} for ${item.role}`);
      const reset = document.createElement('button');
      reset.type = 'button';
      reset.textContent = 'Use estimate';
      quoteCell.append(input,reset);
      const output = cell(tr,'—','numeric');
      const basis = cell(tr,item.basis);
      const estimate = roofPrice(item.id,latest.roofMaterial);
      if (estimate) {
        const reference = document.createElement('div');
        reference.append(priceSource(estimate));
        basis.append(reference);
      }
      roofPriceFields.push({row:item,output,input,estimate,reset});
      function persistRoofQuote() {
        roofQuoteError = '';
        try {
          localStorage.setItem(roofStorageKey,JSON.stringify([...roofQuotes]));
        } catch (error) {
          console.warn('Roof quotes could not be saved.', error);
          roofQuoteError = 'Your roof quote was applied but could not be saved in this browser.';
        }
        refreshRoofTotals(item.id);
      }
      input.addEventListener('change',() => {
        if (!input.validity.valid) {
          input.setAttribute('aria-invalid','true');
          showPriceStatus(roofPriceStatus,roofPriceFields,roofQuoteError);
          return;
        }
        roofQuotes.set(item.id,input.value === '' ? null : input.valueAsNumber);
        persistRoofQuote();
      });
      reset.addEventListener('click',() => {
        roofQuotes.delete(item.id);
        persistRoofQuote();
      });
    }
    body.replaceChildren(fragment);
    roofBody.replaceChildren(roofFragment);
    refreshTotals();
    refreshRoofTotals();
    rendered = latest;
  }

  return { render, update(model, isValid) {
    latest = model;
    valid = isValid;
    if (!bom.hidden) render();
  } };
}
