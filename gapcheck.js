/* assets/js/gapcheck.js
 * Pure functions only. No DOM access, no network calls.
 * Everything here is deterministic: hash(vin + salt) drives every
 * "random" choice so the same VIN + inputs always produce the same
 * comps and the same estimate. This is a demo data generator, not
 * a market valuation service — see the DEMO BUILD marker on the
 * result card and the disclaimer in the footer.
 */

/* ---------- 6.1 Determinism ---------- */

function hash(str) {
  // FNV-1a, 32-bit
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function hashFrac(str) {
  return hash(str) / 0xffffffff;
}

function randRange(str, min, max) {
  return min + hashFrac(str) * (max - min);
}

function pick(str, arr) {
  return arr[hash(str) % arr.length];
}

function round50(n) {
  return Math.round(n / 50) * 50;
}

function clamp(n, min, max) {
  return Math.min(max, Math.max(min, n));
}

/* ---------- 6.2 VIN validation ---------- */

const VIN_ALPHABET = 'ABCDEFGHJKLMNPRSTUVWXYZ0123456789'; // no I, O, Q
const VIN_RE = /^[A-HJ-NPR-Z0-9]{17}$/;

function validateVin(raw) {
  const vin = (raw || '').replace(/\s+/g, '').toUpperCase();
  if (vin.length !== 17) {
    return {
      valid: false,
      vin,
      message: `That VIN is ${vin.length} character${vin.length === 1 ? '' : 's'}. A VIN is always 17, and never uses the letters I, O, or Q.`
    };
  }
  if (!VIN_RE.test(vin)) {
    return {
      valid: false,
      vin,
      message: `That VIN uses characters a VIN never uses. A VIN is always 17 characters, and never uses the letters I, O, or Q.`
    };
  }
  return { valid: true, vin };
}

/* ---------- 6.3 Decode ---------- */

const YEAR_TABLE = {
  Y: 2000, 1: 2001, 2: 2002, 3: 2003, 4: 2004, 5: 2005, 6: 2006, 7: 2007, 8: 2008, 9: 2009,
  A: 2010, B: 2011, C: 2012, D: 2013, E: 2014, F: 2015, G: 2016, H: 2017, J: 2018, K: 2019,
  L: 2020, M: 2021, N: 2022, P: 2023, R: 2024, S: 2025, T: 2026
};

const WMI_TABLE = {
  Ford: ['1FA', '1FM', '1FT', '3FA', '1FD'],
  Chevrolet: ['1G1', '1GC', '1GN', '2G1', '3GN'],
  Honda: ['1HG', '2HG', '19X', '5FN', '5J6'],
  Toyota: ['4T1', '5TD', 'JTD', '2T3', '5TF'],
  Nissan: ['1N4', '5N1', 'JN1', '3N1'],
  BMW: ['WBA', 'WBS', '5UX'],
  Mercedes: ['WDD', 'W1K', '4JG'],
  Audi: ['WAU', 'WA1'],
  Hyundai: ['KMH', '5NP'],
  Kia: ['KNA', '5XY'],
  'Jeep/Ram': ['1C4', '2C3', '3C6', '1C6'],
  Subaru: ['JF1', 'JF2', '4S3', '4S4']
};

const MODEL_TABLE = {
  Ford: [
    { model: 'F-150', trims: ['XL', 'XLT', 'Lariat', 'Platinum'], baseNew: 38500 },
    { model: 'Escape', trims: ['S', 'SE', 'SEL', 'Titanium'], baseNew: 29500 },
    { model: 'Explorer', trims: ['Base', 'XLT', 'Limited', 'Platinum'], baseNew: 39500 }
  ],
  Chevrolet: [
    { model: 'Silverado 1500', trims: ['WT', 'LT', 'RST', 'High Country'], baseNew: 39500 },
    { model: 'Equinox', trims: ['LS', 'LT', 'Premier'], baseNew: 28500 },
    { model: 'Malibu', trims: ['LS', 'LT', 'Premier'], baseNew: 26500 }
  ],
  Honda: [
    { model: 'Accord', trims: ['LX', 'Sport', 'EX-L', 'Touring'], baseNew: 32500 },
    { model: 'CR-V', trims: ['LX', 'EX', 'EX-L', 'Touring'], baseNew: 34900 },
    { model: 'Pilot', trims: ['Sport', 'EX-L', 'Touring'], baseNew: 42800 },
    { model: 'Civic', trims: ['LX', 'Sport', 'EX-L', 'Touring'], baseNew: 26500 }
  ],
  Toyota: [
    { model: 'Camry', trims: ['LE', 'SE', 'XLE', 'XSE'], baseNew: 29500 },
    { model: 'RAV4', trims: ['LE', 'XLE', 'Adventure', 'Limited'], baseNew: 31500 },
    { model: 'Highlander', trims: ['L', 'LE', 'XLE', 'Limited'], baseNew: 41500 }
  ],
  Nissan: [
    { model: 'Altima', trims: ['S', 'SV', 'SR', 'Platinum'], baseNew: 28500 },
    { model: 'Rogue', trims: ['S', 'SV', 'SL', 'Platinum'], baseNew: 31500 },
    { model: 'Sentra', trims: ['S', 'SV', 'SR'], baseNew: 23500 }
  ],
  BMW: [
    { model: '3 Series', trims: ['330i', '330i xDrive', 'M340i'], baseNew: 46500 },
    { model: 'X3', trims: ['sDrive30i', 'xDrive30i', 'M40i'], baseNew: 48500 },
    { model: '5 Series', trims: ['530i', '540i', 'M550i'], baseNew: 58500 }
  ],
  Mercedes: [
    { model: 'C-Class', trims: ['C 300', 'C 300 4MATIC', 'AMG C 43'], baseNew: 47500 },
    { model: 'E-Class', trims: ['E 350', 'E 350 4MATIC', 'AMG E 53'], baseNew: 58500 },
    { model: 'GLC', trims: ['GLC 300', 'GLC 300 4MATIC', 'AMG GLC 43'], baseNew: 49500 }
  ],
  Audi: [
    { model: 'A4', trims: ['Premium', 'Premium Plus', 'Prestige'], baseNew: 44500 },
    { model: 'Q5', trims: ['Premium', 'Premium Plus', 'Prestige'], baseNew: 47500 },
    { model: 'A6', trims: ['Premium', 'Premium Plus', 'Prestige'], baseNew: 58500 }
  ],
  Hyundai: [
    { model: 'Elantra', trims: ['SE', 'SEL', 'Limited'], baseNew: 23500 },
    { model: 'Tucson', trims: ['SE', 'SEL', 'Limited'], baseNew: 28500 },
    { model: 'Santa Fe', trims: ['SE', 'SEL', 'Limited'], baseNew: 34500 }
  ],
  Kia: [
    { model: 'Forte', trims: ['LX', 'GT-Line', 'GT'], baseNew: 22500 },
    { model: 'Sportage', trims: ['LX', 'EX', 'SX'], baseNew: 29500 },
    { model: 'Telluride', trims: ['LX', 'EX', 'SX'], baseNew: 39500 }
  ],
  'Jeep/Ram': [
    { model: 'Grand Cherokee', trims: ['Laredo', 'Limited', 'Overland'], baseNew: 40500 },
    { model: 'Wrangler', trims: ['Sport', 'Sahara', 'Rubicon'], baseNew: 38500 },
    { model: 'Ram 1500', trims: ['Tradesman', 'Big Horn', 'Laramie'], baseNew: 42500 }
  ],
  Subaru: [
    { model: 'Outback', trims: ['Base', 'Premium', 'Limited', 'Touring'], baseNew: 30500 },
    { model: 'Forester', trims: ['Base', 'Premium', 'Limited', 'Touring'], baseNew: 28500 },
    { model: 'Crosstrek', trims: ['Base', 'Premium', 'Limited'], baseNew: 26500 }
  ]
};

const ALL_MAKES = Object.keys(MODEL_TABLE);

function decodeYear(vin) {
  const ch = vin[9];
  if (Object.prototype.hasOwnProperty.call(YEAR_TABLE, ch)) {
    return { year: YEAR_TABLE[ch], known: true };
  }
  return { year: 2019, known: false };
}

function decodeMake(vin) {
  const wmi = vin.slice(0, 3);
  for (const make of ALL_MAKES) {
    if (WMI_TABLE[make] && WMI_TABLE[make].includes(wmi)) {
      return make;
    }
  }
  return pick(vin + ':make', ALL_MAKES);
}

function decodeModel(vin, make) {
  const entries = MODEL_TABLE[make];
  const entryIndex = hash(vin + 'model') % entries.length;
  const entry = entries[entryIndex];
  const trimIndex = hash(vin + 'trim') % entry.trims.length;
  return {
    model: entry.model,
    trim: entry.trims[trimIndex],
    trimIndex,
    trimCount: entry.trims.length,
    baseNew: entry.baseNew
  };
}

function decodeVin(vin) {
  const { year, known } = decodeYear(vin);
  const make = decodeMake(vin);
  const { model, trim, trimIndex, trimCount, baseNew } = decodeModel(vin, make);
  return { vin, year, yearKnown: known, make, model, trim, trimIndex, trimCount, baseNew };
}

/* ---------- 6.4 Valuation ---------- */

const CURRENT_YEAR = 2026;

function valuationFor(baseNew, years, mileage, trimIndex) {
  years = clamp(years, 0, 25);
  let base = baseNew * Math.pow(0.85, years);
  base = Math.max(base, 0.18 * baseNew);
  const expMi = years * 12000;
  const delta = mileage - expMi;
  let adj = delta > 0 ? -delta * 0.08 : -delta * 0.06;
  adj = clamp(adj, -0.18 * base, 0.18 * base);
  const trimAdj = base * (trimIndex * 0.045);
  return base + adj + trimAdj;
}

function valuateSubject(decoded, mileage) {
  const years = CURRENT_YEAR - decoded.year;
  const raw = valuationFor(decoded.baseNew, years, mileage, decoded.trimIndex);
  return round50(raw);
}

/* ---------- 6.5 Comparable vehicles ---------- */

const OHIO_CITIES = [
  'Cincinnati', 'Springdale', 'Mason', 'Hamilton', 'Middletown',
  'Dayton', 'Columbus', 'Fairfield', 'West Chester', 'Loveland'
];

const SOURCES = ['Dealer listing', 'Private listing', 'Auction result'];

function genCompVin(subjectVin, i) {
  const chars = new Array(17);
  for (let pos = 0; pos < 17; pos++) {
    if (pos < 3 || pos === 9) {
      chars[pos] = subjectVin[pos];
    } else {
      chars[pos] = pick(subjectVin + ':comp' + i + ':pos' + pos, VIN_ALPHABET.split(''));
    }
  }
  return chars.join('');
}

function generateComps(decoded, subjectMileage, subjectValue) {
  const comps = [];
  for (let i = 0; i < 3; i++) {
    const seed = decoded.vin + ':comp' + i;

    const yearOffset = (hash(seed + ':yr') % 3) - 1; // -1, 0, +1
    const compYear = decoded.year + yearOffset;

    const trimShift = (hash(seed + ':trim') % 3) - 1; // -1, 0, +1
    const compTrimIndex = clamp(decoded.trimIndex + trimShift, 0, decoded.trimCount - 1);

    const mileageMult = randRange(seed + ':mi', 0.85, 1.15);
    const compMileage = Math.round((subjectMileage * mileageMult) / 100) * 100;

    const priceMult = randRange(seed + ':price', 0.94, 1.09);
    const compYears = clamp(CURRENT_YEAR - compYear, 0, 25);
    const compBaseVal = valuationFor(decoded.baseNew, compYears, compMileage, compTrimIndex);
    const compPrice = round50(compBaseVal * priceMult);

    const location = pick(seed + ':loc', OHIO_CITIES);
    const distance = Math.round(randRange(seed + ':dist', 8, 70));
    const source = pick(seed + ':src', SOURCES);
    const daysListed = Math.round(randRange(seed + ':days', 4, 41));
    const vin = genCompVin(decoded.vin, i);

    comps.push({
      year: compYear,
      model: decoded.model,
      trim: MODEL_TABLE[decoded.make].find(e => e.model === decoded.model).trims[compTrimIndex],
      mileage: compMileage,
      price: compPrice,
      location,
      distance,
      source,
      daysListed,
      vin
    });
  }
  return comps;
}

/* ---------- 6.6 / 6.7 Total loss result ---------- */

function runTotalLoss(vinRaw, mileage, offer) {
  const check = validateVin(vinRaw);
  if (!check.valid) return { valid: false, message: check.message };

  const decoded = decodeVin(check.vin);
  const value = valuateSubject(decoded, mileage);
  const range = { low: round50(value * 0.97), high: round50(value * 1.03) };
  const comps = generateComps(decoded, mileage, value);
  const gap = value - offer;

  let state;
  if (gap >= 500) {
    state = {
      key: 'gap',
      colorVar: '--signal-gap',
      heading: `Estimated gap: ${formatMoney(gap)}`,
      sentence: `Your insurer's offer sits below our estimate of this vehicle's market value. A certified appraisal report documents that difference in a form your insurer has to respond to.`
    };
  } else if (gap <= -500) {
    state = {
      key: 'fair-above',
      colorVar: '--signal-fair',
      heading: `Offer is above our estimate`,
      sentence: `Your insurer's offer is higher than what comparable Ohio listings suggest. Based on this preliminary check, we would not recommend paying for an appraisal.`
    };
  } else {
    state = {
      key: 'fair',
      colorVar: '--navy',
      heading: `Estimated gap: under $500`,
      sentence: `The offer is within the range we would expect for this vehicle. A certified report may still be worth it if you disagree with how the condition or options were assessed — but we will not tell you there is money here when there probably is not.`
    };
  }

  return {
    valid: true,
    decoded,
    mileage,
    offer,
    value,
    range,
    comps,
    gap,
    state
  };
}

/* ---------- 6.8 Diminished value ---------- */

function runDiminishedValue(vinRaw, mileage, repairCost, severity) {
  const check = validateVin(vinRaw);
  if (!check.valid) return { valid: false, message: check.message };

  const decoded = decodeVin(check.vin);
  const value = valuateSubject(decoded, mileage);
  const comps = generateComps(decoded, mileage, value);

  const cap = value * 0.10;
  const sevMult = { Minor: 0.25, Moderate: 0.50, Severe: 0.75, Structural: 1.00 }[severity] ?? 0.5;
  // Simplified market formula — a proxy for illustration, not a strict 17c calculation.
  let miMult;
  if (mileage < 20000) miMult = 1.00;
  else if (mileage < 40000) miMult = 0.80;
  else if (mileage < 60000) miMult = 0.60;
  else if (mileage < 80000) miMult = 0.40;
  else if (mileage < 100000) miMult = 0.20;
  else miMult = 0.00;

  const estimatedDV = round50(cap * sevMult * miMult);

  return {
    valid: true,
    decoded,
    mileage,
    repairCost,
    severity,
    comps,
    estimatedDV,
    miZero: miMult === 0
  };
}

/* ---------- formatting helpers ---------- */

function formatMoney(n) {
  const sign = n < 0 ? '-' : '';
  return sign + '$' + Math.abs(Math.round(n)).toLocaleString('en-US');
}

function maskVinMiddle(vin) {
  // returns { front: '1HG', mid: '••••••••••••', back: '345' } shape info left to renderer
  return { front: vin.slice(0, 3), mid: vin.slice(3, 14), back: vin.slice(14) };
}

// Expose to main.js (no bundler/module system — plain globals by design, see §0)
window.GapCheck = {
  hash,
  validateVin,
  decodeVin,
  valuateSubject,
  generateComps,
  runTotalLoss,
  runDiminishedValue,
  formatMoney,
  maskVinMiddle,
  YEAR_TABLE
};
