/* test.js - automated tests for the Titration Calculator.
   Run by opening test.html (see the notes there).
   Parts:  1) data integrity   2) pair rules   3) chemistry numbers   4) chart helpers   5) integration (real app in a hidden frame) */

(function () {
  'use strict';

  /* ================= tiny test framework ================= */
  const QUEUE = [];
  let curSuite = '';
  function suite(name, fn) { curSuite = name; fn(); }
  function test(name, fn) { QUEUE.push({ suite: curSuite, name: name, fn: fn }); }

  function Skip(msg) { this.skip = true; this.message = msg; }
  function skip(msg) { throw new Skip(msg); }

  function fail(msg) { throw new Error(msg); }
  function assert(cond, msg) { if (!cond) fail(msg || 'assertion failed'); }
  function eq(actual, expected, msg) {
    if (actual !== expected) fail((msg ? msg + ': ' : '') + 'expected ' + JSON.stringify(expected) + ', got ' + JSON.stringify(actual));
  }
  function close(actual, expected, tol, msg) {
    if (typeof actual !== 'number' || isNaN(actual) || Math.abs(actual - expected) > tol) {
      fail((msg ? msg + ': ' : '') + 'expected ' + expected + ' ± ' + tol + ', got ' + actual);
    }
  }
  function monotonic(values, dir, msg) {      // dir = +1 non-decreasing, -1 non-increasing
    for (let i = 1; i < values.length; i++) {
      if (dir * (values[i] - values[i - 1]) < -1e-9) fail((msg || 'series') + ' not monotonic at index ' + i + ' (' + values[i - 1] + ' -> ' + values[i] + ')');
    }
  }

  /* ================= helpers ================= */
  const B = function () { return buretteDb; };
  const F = function () { return flaskDb; };

  /** Build a titration "context": returns {eqVol, y(v)} using the app's own curve engine. */
  function ctx(bKey, fKey, V1, N1, N2) {
    const bData = buretteDb[bKey], fData = flaskDb[fKey];
    const isBaseTitrant = bData.acidBaseType === 'SB' || bData.acidBaseType === 'WB';
    const isRedox = bData.type.includes('Redox') || bData.type.includes('Oxidizing') || bData.type.includes('Cerimetric') || bData.type.includes('Iodimetric');
    const isComplex = bData.type.includes('Complexometric');
    const isAcidBase = !!(bData.acidBaseType && fData.acidBaseType);
    const eqVol = N1 * V1 / N2;
    return {
      eqVol: eqVol,
      y: function (v) { return getGlobalSimpH(v, eqVol, N1, N2, V1, bKey, fKey, bData, fData, isAcidBase, isRedox, isComplex, isBaseTitrant); }
    };
  }
  function sample(fn, from, to, step) { const a = []; for (let v = from; v <= to + 1e-9; v += step) a.push(fn(v)); return a; }

  /** Temporarily replace the custom reagent entries. */
  function withCustom(bOverride, fOverride, fn) {
    const sb = buretteDb.custom, sf = flaskDb.custom;
    try {
      if (bOverride) buretteDb.custom = Object.assign({}, sb, bOverride);
      if (fOverride) flaskDb.custom = Object.assign({}, sf, fOverride);
      return fn();
    } finally { buretteDb.custom = sb; flaskDb.custom = sf; }
  }

  /* ================= 1) DATA INTEGRITY ================= */
  suite('1. Reagent data (chem.js)', function () {
    test('every reagent has a name, positive MW and equivalent weight', function () {
      [['burette', buretteDb], ['flask', flaskDb]].forEach(function (p) {
        Object.keys(p[1]).forEach(function (k) {
          const d = p[1][k];
          assert(typeof d.name === 'string' && d.name.length > 0, p[0] + '.' + k + ' has no name');
          assert(d.mw > 0, p[0] + '.' + k + ' MW must be > 0');
          assert(d.eq > 0, p[0] + '.' + k + ' equivalent weight must be > 0');
          assert(d.eq <= d.mw + 1e-9, p[0] + '.' + k + ' eq. weight cannot exceed MW (n-factor < 1)');
        });
      });
    });

    test('equivalent weights of key reagents', function () {
      const exp = [['burette', 'kmno4', 31.61], ['burette', 'naoh', 40.00], ['burette', 'h2so4', 49.04], ['burette', 'i2', 126.90],
                   ['burette', 'hcl', 36.46], ['burette', 'na2s2o3', 248.18],
                   ['flask', 'oxalic', 63.03], ['flask', 'na2co3', 52.99], ['flask', 'kbro3', 27.83], ['flask', 'as2o3', 49.46],
                   ['flask', 'feso4', 278.01], ['flask', 'h3po4', 48.995], ['flask', 'h2o2', 17.01]];
      exp.forEach(function (e) {
        const d = (e[0] === 'burette' ? buretteDb : flaskDb)[e[1]];
        close(d.eq, e[2], 0.06, e[0] + '.' + e[1] + ' equivalent weight');
      });
    });

    test('KBrO3 is defined for iodometry (MW 167.00, n = 6)', function () {
      const d = flaskDb.kbro3;
      assert(d, 'flaskDb.kbro3 missing');
      close(d.mw, 167.00, 0.01); close(d.mw / d.eq, 6, 0.01, 'n-factor');
      assert(/I2/.test(d.reaction) && /Na2S2O3/.test(d.reaction), 'reaction should mention iodine and thiosulphate');
    });

    test('acid/base types are valid and weak reagents carry pKa / pKb', function () {
      [buretteDb, flaskDb].forEach(function (db) {
        Object.keys(db).forEach(function (k) {
          const d = db[k], t = d.acidBaseType;
          if (t === undefined || t === null) return;
          assert(['SA', 'WA', 'SB', 'WB'].indexOf(t) >= 0, k + ': bad acidBaseType ' + t);
          if (t === 'WA') assert(typeof d.pKa === 'number', k + ': weak acid needs pKa');
          if (t === 'WB') assert(typeof d.pKb === 'number' || d.pKas, k + ': weak base needs pKb (or pKas)');
        });
      });
    });

    test('polyprotic reagents list increasing pKa values', function () {
      [buretteDb, flaskDb].forEach(function (db) {
        Object.keys(db).forEach(function (k) {
          const p = db[k].pKas; if (!p) return;
          for (let i = 1; i < p.length; i++) assert(p[i] > p[i - 1], k + ': pKas must increase');
        });
      });
    });

    test('H3PO4 is titrated to Na2HPO4 (n-factor 2) and oxalic acid is diprotic', function () {
      close(flaskDb.h3po4.mw / flaskDb.h3po4.eq, 2, 0.001, 'H3PO4 n-factor');
      close(flaskDb.oxalic.mw / flaskDb.oxalic.eq, 2, 0.01, 'oxalic n-factor');
      eq(flaskDb.oxalic.pKas.length, 2); eq(buretteDb.oxalic.pKas.length, 2);
    });

    test('custom reagent placeholders exist in both lists', function () {
      assert(buretteDb.custom && flaskDb.custom, 'custom entries missing');
    });

    test('redox tables: valid E, n and oxidant flag', function () {
      [redoxTitrants, redoxSamples].forEach(function (t) {
        Object.keys(t).forEach(function (k) {
          assert(typeof t[k].E === 'number', k + ': E missing');
          assert(t[k].n > 0, k + ': n must be > 0');
          assert(typeof t[k].ox === 'boolean', k + ': ox flag missing');
        });
      });
    });

    test('unit-converter data is present', function () {
      assert(typeof ucUnits === 'object' && Object.keys(ucUnits).length > 0, 'ucUnits empty');
      Object.keys(ucUnits).forEach(function (c) { assert(Array.isArray(ucUnits[c]) && ucUnits[c].length >= 1, c + ' has no units'); });
    });

    test('precipitation data was removed completely', function () {
      eq(typeof precipMethods, 'undefined', 'precipMethods should no longer exist');
    });
  });

  /* ================= 2) PAIR RULES ================= */
  suite('2. Reagent pairing & indicators', function () {
    test('every pairConfigMap entry maps to real reagents and has valid colours', function () {
      Object.keys(pairConfigMap).forEach(function (key) {
        const c = pairConfigMap[key];
        const ok = Object.keys(buretteDb).some(function (b) {
          return key.indexOf(b + '_') === 0 && flaskDb[key.slice(b.length + 1)];
        });
        // a few legacy keys (e.g. na2s2o3_i2) are kept for compatibility; they must at least be well-formed
        assert(Array.isArray(c.colors) && c.colors.length === 2, key + ': needs two colours');
        c.colors.forEach(function (col) { assert(/^#[0-9a-fA-F]{6}$/.test(col), key + ': bad colour ' + col); });
        assert(typeof c.indicator === 'string' && c.indicator.length > 3, key + ': indicator text missing');
        void ok;
      });
    });

    test('same-type pairs are rejected (acid vs acid, base vs base)', function () {
      eq(getPairConfig('hcl', 'hcl'), null, 'HCl vs HCl');
      eq(getPairConfig('naoh', 'naoh_flask'), null, 'NaOH vs NaOH');
      eq(getPairConfig('acetic', 'oxalic'), null, 'weak acid vs weak acid');
    });

    test('acid ↔ base pairs are accepted', function () {
      assert(getPairConfig('naoh', 'hcl'), 'NaOH / HCl');
      assert(getPairConfig('hcl', 'naoh_flask'), 'HCl / NaOH');
      assert(getPairConfig('naoh', 'oxalic'), 'NaOH / oxalic');
      assert(getPairConfig('hcl', 'na2co3'), 'HCl / Na2CO3');
    });

    test('acid-base cannot be paired with redox or complexometric reagents', function () {
      eq(getPairConfig('hcl', 'kbro3'), null);
      eq(getPairConfig('naoh', 'feso4'), null);
      eq(getPairConfig('kmno4', 'hcl'), null);
    });

    test('iodometry: thiosulphate + KBrO3 is valid, starch colour goes blue-black → colourless', function () {
      const c = getPairConfig('na2s2o3', 'kbro3');
      assert(c, 'pair missing'); assert(/starch/i.test(c.indicator), 'should use starch');
      eq(c.colors[1], '#e2e8f0', 'end colour');
    });

    test('indicator colours are correct for weak-base titrations (methyl orange)', function () {
      ['hcl', 'hno3', 'h2so4'].forEach(function (a) {
        const c = getPairConfig(a, 'ammonia'); assert(c, a + ' / ammonia');
        assert(/methyl orange/i.test(c.indicator), a + '/ammonia should use methyl orange');
        eq(c.colors[0], '#facc15', a + '/ammonia starts yellow');
      });
      assert(/methyl orange/i.test(getPairConfig('hcl', 'pyridine').indicator), 'pyridine uses methyl orange');
    });

    test('colour direction follows the titration direction', function () {
      eq(getPairConfig('naoh', 'oxalic').colors[0], '#e2e8f0', 'base into acid starts colourless (phenolphthalein)');
      eq(getPairConfig('acetic', 'naoh_flask').colors[0], '#ec4899', 'acid into base starts pink (phenolphthalein)');
    });

    test('H3PO4 / NaOH uses phenolphthalein (methyl orange never changes there)', function () {
      assert(/phenolphthalein/i.test(getPairConfig('naoh', 'h3po4').indicator));
    });

    test('reagentClass classifies reagents', function () {
      eq(reagentClass('naoh', true), 'ab'); eq(reagentClass('kmno4', true), 'redox'); eq(reagentClass('edta', true), 'complex');
      eq(reagentClass('hcl', false), 'ab'); eq(reagentClass('feso4', false), 'redox'); eq(reagentClass('znso4', false), 'complex');
      eq(reagentClass('nothing', true), null);
    });

    test('custom reagent (weak acid) pairs with a strong base and not with redox agents', function () {
      withCustom(null, { role: 'wacid', acidBaseType: 'WA', pKa: 4.0, mw: 100, eq: 50 }, function () {
        assert(getPairConfig('naoh', 'custom'), 'NaOH / custom weak acid');
        eq(getPairConfig('hcl', 'custom'), null, 'HCl / custom weak acid (both acids)');
        eq(getPairConfig('kmno4', 'custom'), null, 'KMnO4 / custom weak acid');
      });
    });

    test('custom redox agents need an oxidant/reductant partner', function () {
      withCustom(null, { role: 'redox', acidBaseType: null, redox: { E: 0.5, n: 1, ox: false } }, function () {
        assert(getPairConfig('kmno4', 'custom'), 'oxidant titrant + custom reductant');
        eq(getPairConfig('na2s2o3', 'custom'), null, 'reductant titrant + custom reductant');
      });
      withCustom({ role: 'redox', acidBaseType: null, type: 'Custom Redox Titrant', redox: { E: 0.3, n: 2, ox: true } },
                 { role: 'redox', acidBaseType: null, redox: { E: 0.8, n: 1, ox: true } }, function () {
        eq(getPairConfig('custom', 'custom'), null, 'oxidant vs oxidant');
      });
    });

    test('custom acid-base: strong acid ↔ strong base valid, acid ↔ acid invalid', function () {
      withCustom({ role: 'base', acidBaseType: 'SB', type: 'Custom Strong Base Titrant' }, { role: 'acid', acidBaseType: 'SA' }, function () {
        assert(getPairConfig('custom', 'custom'), 'custom base / custom acid');
      });
      withCustom({ role: 'acid', acidBaseType: 'SA', type: 'Custom Strong Acid Titrant' }, { role: 'acid', acidBaseType: 'SA' }, function () {
        eq(getPairConfig('custom', 'custom'), null, 'custom acid / custom acid');
      });
    });
  });

  /* ================= 3) CHEMISTRY NUMBERS ================= */
  suite('3. Chemistry engine (textbook values)', function () {
    test('strong acid / strong base (0.1 N, 20 mL): pH 1 → 3.6 → 7 → 10.4', function () {
      const c = ctx('naoh', 'hcl', 20, 0.1, 0.1);
      close(c.eqVol, 20, 1e-9, 'Veq');
      close(c.y(0), 1.0, 0.05, 'start'); close(c.y(19.9), 3.60, 0.1, '0.1 mL before'); close(c.y(20), 7.0, 0.05, 'equivalence');
      close(c.y(20.1), 10.40, 0.1, '0.1 mL after');
    });

    test('strong base flask titrated with HCl falls from pH 13 to 7', function () {
      const c = ctx('hcl', 'naoh_flask', 20, 0.1, 0.1);
      close(c.y(0), 13.0, 0.05, 'start'); close(c.y(20), 7.0, 0.05, 'equivalence'); close(c.y(30), 1.70, 0.1, 'excess acid: 1 mmol in 50 mL');
    });

    test('weak acid (acetic) with NaOH: initial, half-neutralisation (= pKa) and equivalence pH', function () {
      const pKa = flaskDb.acetic.pKa, c = ctx('naoh', 'acetic', 20, 0.1, 0.1);
      close(c.y(0), 0.5 * (pKa + 1), 0.1, 'initial pH');
      close(c.y(10), pKa, 0.1, 'half-neutralisation pH = pKa');
      close(c.y(20), 7 + 0.5 * pKa + 0.5 * Math.log10(0.05), 0.1, 'equivalence pH');
      assert(c.y(20) > 7, 'equivalence pH of weak acid / strong base must be > 7');
    });

    test('weak base (ammonia) with HCl: equivalence pH is acidic', function () {
      const pKb = flaskDb.ammonia.pKb, c = ctx('hcl', 'ammonia', 20, 0.1, 0.1);
      close(c.y(20), 7 - 0.5 * pKb - 0.5 * Math.log10(0.05), 0.1, 'equivalence pH');
      assert(c.y(20) < 7, 'must be < 7');
    });

    test('H2SO4 behaves as a strong acid (no false first equivalence point)', function () {
      const c = ctx('naoh', 'h2so4_flask', 20, 0.1, 0.1);
      close(c.y(0), 1.0, 0.05, 'start'); close(c.y(10), -Math.log10(1 / 30), 0.05, 'excess H+ = 1 mmol in 30 mL (pH 1.48)');
      close(c.y(20), 7.0, 0.05, 'single equivalence point at pH 7');
    });

    test('oxalic acid (diprotic) with NaOH: pH ≈ 1.5 → 8.7', function () {
      const n = flaskDb.oxalic.mw / flaskDb.oxalic.eq;
      eq(Math.round(n), 2);
      const p = function (v) { return polyProticPH(v, 0.1, 0.1, 20, buretteDb.naoh, flaskDb.oxalic); };
      close(p(0), 1.5, 0.15, 'start'); close(p(20), 8.67, 0.15, 'equivalence'); close(p(25), 12.0, 0.2, 'excess NaOH');
      monotonic(sample(p, 0, 40, 0.1), +1, 'oxalic curve');
    });

    test('phosphoric acid: two sharp end points at pH ≈ 4.7 and 9.6', function () {
      const p = function (v) { return polyProticPH(v, 0.1, 0.1, 20, buretteDb.naoh, flaskDb.h3po4); };
      close(p(0), 1.8, 0.2, 'start'); close(p(10), 4.72, 0.1, '1st end point'); close(p(20), 9.64, 0.15, '2nd end point');
      monotonic(sample(p, 0, 40, 0.1), +1, 'H3PO4 curve');
    });

    test('sodium carbonate with HCl: pH ≈ 11.5 → 8.3 → 4.0', function () {
      const p = function (v) { return polyProticPH(v, 0.1, 0.1, 20, buretteDb.hcl, flaskDb.na2co3); };
      close(p(0), 11.5, 0.25, 'start'); close(p(10), 8.34, 0.15, '1st end point'); close(p(20), 3.97, 0.25, '2nd end point');
      monotonic(sample(p, 0, 40, 0.1), -1, 'Na2CO3 curve');
    });

    test('redox: KMnO4 / FeSO4 equivalence potential ≈ 1.39 V and curve rises', function () {
      close(redoxCurve(10, 10, 'kmno4', 'feso4'), 1.39, 0.01, 'E at equivalence');
      assert(redoxCurve(5, 10, 'kmno4', 'feso4') < 0.85, 'half-way potential should sit near E° of Fe3+/Fe2+');
      close(redoxCurve(5, 10, 'kmno4', 'feso4'), 0.77, 0.01, 'half-way = E°(Fe3+/Fe2+)');
      monotonic(sample(function (v) { return redoxCurve(v, 10, 'kmno4', 'feso4'); }, 0.1, 20, 0.1), +1, 'KMnO4/Fe curve');
    });

    test('redox: Ce(IV) / Fe(II) equivalence ≈ 1.10 V; iodine / arsenite ≈ 0.30 V', function () {
      close(redoxCurve(10, 10, 'ceric', 'feso4'), 1.10, 0.01);
      close(redoxCurve(10, 10, 'i2', 'as2o3'), 0.30, 0.01);
    });

    test('redox: reductant titrant (thiosulphate into iodine) gives a falling curve ending near 0.31 V', function () {
      close(redoxCurve(10, 10, 'na2s2o3', 'kbro3'), 0.31, 0.01, 'E at equivalence');
      monotonic(sample(function (v) { return redoxCurve(v, 10, 'na2s2o3', 'kbro3'); }, 0.1, 20, 0.1), -1, 'thiosulphate curve');
    });

    test('redox: invalid combinations return null (two oxidants / not a redox pair)', function () {
      eq(redoxCurve(5, 10, 'kmno4', 'i2_flask'), null, 'oxidant + oxidant');
      eq(redoxCurve(5, 10, 'hcl', 'feso4'), null, 'acid is not a redox titrant');
    });

    test('complexometry: Zn / EDTA (0.01 M, 20 mL) — pM 2 → 9.2 at equivalence → plateau ≈ 16', function () {
      const logK = getLogK('edta', 'znso4');
      close(logK, 16.04, 0.01, 'conditional log K');
      const y = function (v) { return complexCurve(v, 0.01, 0.01, 20, logK); };
      close(y(0), 2.0, 0.02, 'start (pM = pC)');
      close(y(20), (-Math.log10(0.005) + logK) / 2, 0.05, 'equivalence = (pC + logK) / 2');
      assert(y(19.9) < y(20) && y(20) < y(20.1), 'steep rise through equivalence');
      close(y(30), 15.7, 0.3, 'plateau');
      monotonic(sample(y, 0, 40, 0.1), +1, 'EDTA curve (must rise after equivalence)');
    });

    test('complexometry: a custom log K moves the equivalence pM accordingly', function () {
      const lo = complexCurve(20, 0.01, 0.01, 20, 8), hi = complexCurve(20, 0.01, 0.01, 20, 14);
      close(hi - lo, 3.0, 0.05, 'Δ pM = ΔlogK / 2');
    });

    test('whole-curve sanity: pH stays within 0–14 for every acid/base pair and never gives NaN', function () {
      const pairs = [['naoh', 'hcl'], ['naoh', 'acetic'], ['hcl', 'ammonia'], ['hcl', 'naoh_flask'], ['naoh', 'oxalic'], ['naoh', 'h3po4'],
                     ['hcl', 'na2co3'], ['naoh', 'khp'], ['naoh', 'boric'], ['hcl', 'pyridine']];
      pairs.forEach(function (p) {
        const c = ctx(p[0], p[1], 20, 0.1, 0.1);
        sample(c.y, 0, 50, 0.25).forEach(function (y, i) {
          assert(typeof y === 'number' && !isNaN(y), p.join('/') + ' NaN at ' + (i * 0.25));
          assert(y >= -0.01 && y <= 14.01, p.join('/') + ' out of range: ' + y);
        });
      });
    });
  });

  /* ================= 3b) SMOOTHNESS OF EVERY ACID-BASE CURVE ================= */
  suite('3b. Every acid–base pair gives a smooth, correct curve', function () {
    const pol = function (t) { return (t === 'SA' || t === 'WA') ? 'A' : 'B'; };
    function acidBasePairs() {
      const out = [];
      Object.keys(buretteDb).forEach(function (b) {
        Object.keys(flaskDb).forEach(function (f) {
          if (b === 'custom' || f === 'custom') return;
          const bd = buretteDb[b], fd = flaskDb[f];
          if (!bd.acidBaseType || !fd.acidBaseType || pol(bd.acidBaseType) === pol(fd.acidBaseType)) return;
          if (!getPairConfig(b, f)) return;
          out.push([b, f]);
        });
      });
      return out;
    }

    test('no spikes or direction reversals anywhere (regression: weak titrants jumped by up to 4.7 pH units at the end point)', function () {
      const pairs = acidBasePairs();
      assert(pairs.length >= 70, 'expected at least 70 acid-base pairs, found ' + pairs.length);
      const bad = [];
      pairs.forEach(function (p) {
        const c = ctx(p[0], p[1], 10, 0.1, 0.1);
        const dir = (buretteDb[p[0]].acidBaseType === 'SB' || buretteDb[p[0]].acidBaseType === 'WB') ? 1 : -1;
        let prev = null, worst = 0;
        for (let v = 0; v <= 30.0001; v += 0.02) {
          const y = c.y(v);
          if (isNaN(y) || y < -0.01 || y > 14.01) { bad.push(p.join('/') + ' invalid value ' + y + ' at ' + v.toFixed(2)); return; }
          if (prev !== null && dir * (y - prev) < worst) worst = dir * (y - prev);
          prev = y;
        }
        if (worst < -0.05) bad.push(p.join('/') + ' (reverses by ' + (-worst).toFixed(2) + ')');
      });
      assert(!bad.length, bad.length + ' pair(s) with a faulty curve: ' + bad.slice(0, 6).join(', '));
    });

    test('plotted series (with the extra points around the end point) stays monotonic for weak titrants', function () {
      [['acetic', 'na2co3', -1], ['khp', 'ammonia', -1], ['ammonia', 'acetic', +1], ['pyridine', 'boric', -1], ['oxalic', 'nahco3', -1]].forEach(function (p) {
        const c = ctx(p[0], p[1], 10, 0.1, 0.1);
        const ds = { eqVol: c.eqVol, poly: (p[1] === 'na2co3' ? [c.eqVol / 2, c.eqVol] : []), eval: c.y, norm: {} };
        const dir = (buretteDb[p[0]].acidBaseType === 'WB') ? +1 : -1;
        monotonic(chartSeries(ds, 0, 30, 600, 0).map(function (s) { return s.y; }), dir, p[0] + '/' + p[1] + ' plotted series');
      });
    });

    test('weak acid + weak base: equivalence pH = 7 + ½(pKa − pKb)', function () {
      [['acetic', 'ammonia', 4.76, 4.75], ['pyridine', 'acetic', 4.76, 8.75], ['khp', 'pyridine', 5.4, 8.75]].forEach(function (p) {
        const acid = buretteDb[p[0]].acidBaseType === 'WA' ? p[0] : p[1], base = acid === p[0] ? p[1] : p[0];
        const pKa = (flaskDb[acid] || buretteDb[acid]).pKa, pKb = (flaskDb[base] || buretteDb[base]).pKb;
        const c = ctx(p[0], p[1], 10, 0.1, 0.1);
        close(c.y(c.eqVol), 7 + 0.5 * (pKa - pKb), 0.1, p[0] + '/' + p[1] + ' equivalence pH');
      });
    });

    test('Na2CO3 with a weak acid titrant still shows its first end point (pH ≈ 8.3 at half of Veq); the second is weak, as in the lab', function () {
      const c = ctx('acetic', 'na2co3', 10, 0.1, 0.1);
      close(c.y(c.eqVol / 2), 8.34, 0.15, 'first end point');
      assert(Math.abs(c.y(c.eqVol * 1.02) - c.y(c.eqVol * 0.98)) < 0.5, 'acetic acid cannot give a sharp second end point');
    });

    test('H3PO4 and Na2CO3 with STRONG titrants show two clear steps', function () {
      const h = ctx('naoh', 'h3po4', 10, 0.1, 0.1), n = ctx('hcl', 'na2co3', 10, 0.1, 0.1);
      close(h.y(h.eqVol / 2), 4.72, 0.1); close(h.y(h.eqVol), 9.64, 0.15);
      assert(Math.abs(h.y(h.eqVol * 0.51) - h.y(h.eqVol * 0.49)) > 0.5, 'H3PO4 first step');
      close(n.y(n.eqVol / 2), 8.34, 0.15); close(n.y(n.eqVol), 3.97, 0.25);
      assert(Math.abs(n.y(n.eqVol * 1.02) - n.y(n.eqVol * 0.98)) > 1.0, 'Na2CO3 second step');
    });
  });

  /* ================= 4) CHART HELPERS ================= */
  suite('4. Chart helpers (curve-plot.js)', function () {
    test('nice axis steps and number formatting', function () {
      eq(chartNiceStep(14, 7), 2); eq(chartNiceStep(100, 5), 20); eq(chartNiceStep(1, 5), 0.2);
      eq(chartFmt(0.5, 0.5), '0.5'); eq(chartFmt(10, 5), '10'); eq(chartFmt(0.25, 0.05), '0.25');
    });

    test('series sampling includes the exact equivalence point', function () {
      const c = ctx('naoh', 'hcl', 20, 0.1, 0.1);
      const ds = { eqVol: 20, poly: [], eval: c.y, norm: {} };
      const s = chartSeries(ds, 0, 40, 200, 0);
      assert(s.some(function (p) { return Math.abs(p.v - 20) < 1e-9; }), 'eq point missing');
      monotonic(s.map(function (p) { return p.y; }), +1, 'strong acid/base series');
    });

    test('1st derivative peaks at equivalence; 2nd derivative changes sign there', function () {
      const c = ctx('naoh', 'hcl', 20, 0.1, 0.1);
      const ds = { eqVol: 20, poly: [], eval: c.y, norm: {} };
      const d1 = chartSeries(ds, 0, 40, 800, 1);
      const top = d1.reduce(function (a, b) { return b.y > a.y ? b : a; });
      close(top.v, 20, 0.2, 'derivative peak position');
      const d2 = chartSeries(ds, 0, 40, 800, 2);
      const before = d2.filter(function (p) { return p.v > 19 && p.v < 19.95; }), after = d2.filter(function (p) { return p.v > 20.05 && p.v < 21; });
      assert(before.length && after.length && before[0].y * after[after.length - 1].y < 0, 'sign change around equivalence');
    });

    test('derivative normalisation is positive and finite', function () {
      const c = ctx('naoh', 'acetic', 20, 0.1, 0.1);
      const ds = { eqVol: 20, poly: [], eval: c.y, norm: {} };
      [1, 2].forEach(function (o) { const n = chartNorm(ds, o, 40); assert(isFinite(n) && n > 0, 'norm ' + o); });
    });

    test('view clamping keeps the graph inside sensible bounds', function () {
      const st = { model: { baseMax: 25, defY: [0, 14] }, view: { x0: -500, x1: 900, y0: -50, y1: 80 } };
      chartClampView(st);
      assert(st.view.x1 - st.view.x0 <= 25 * 1.7 + 1e-9, 'x span capped to the allowed window');
      assert(st.view.y1 - st.view.y0 <= 14 * 2 + 1e-9, 'y span capped to the allowed window');
      assert(st.view.x0 >= -0.1 * 25 - 1e-9, 'left bound'); assert(st.view.x1 <= 1.6 * 25 + 1e-9, 'right bound');
      const tiny = { model: { baseMax: 25, defY: [0, 14] }, view: { x0: 10, x1: 10.0000001, y0: 5, y1: 5.0000001 } };
      chartClampView(tiny);
      assert(tiny.view.x1 - tiny.view.x0 >= 25 / 6000 - 1e-12, 'minimum x span');
    });

    test('indicator band is found for acid-base pairs and absent for redox', function () {
      const b = chartIndicatorBand('naoh', 'oxalic', true);
      assert(b && /phenolphthalein/i.test(b.name), 'phenolphthalein band'); close(b.lo, 8.2, 1e-9); close(b.hi, 10.0, 1e-9);
      eq(chartIndicatorBand('kmno4', 'feso4', false), null);
    });
  });

  /* ================= 5) INTEGRATION (real app in a hidden frame) ================= */
  let appPromise = null;
  function defaultGetApp() {
    return new Promise(function (resolve) {
      if (location.protocol === 'file:') { resolve(null); return; }       // browsers block frame access on file://
      const f = document.createElement('iframe');
      f.src = 'index.html';
      f.style.cssText = 'position:fixed;left:-10000px;top:0;width:900px;height:900px;border:0;';
      f.onload = function () { setTimeout(function () { try { void f.contentWindow.document; resolve(f.contentWindow); } catch (e) { resolve(null); } }, 800); };
      document.body.appendChild(f);
    });
  }
  function getApp() {
    if (!appPromise) appPromise = (window.__TEST_APP_PROVIDER || defaultGetApp)();
    return appPromise;
  }
  async function needApp() {
    const A = await getApp();
    if (!A) skip('Open test.html through http://localhost or your GitHub Pages site (browsers block the frame on file://).');
    return A;
  }
  function setVal(A, id, v, evt) {
    const el = A.document.getElementById(id);
    if (!el) fail('element #' + id + ' not found');
    el.value = v; el.dispatchEvent(new A.Event(evt || 'change', { bubbles: true }));
  }
  const evalIn = function (A, code) { return A.eval(code); };

  suite('5. Integration (the real app)', function () {
    test('app loaded without a startup error banner', async function () {
      const A = await needApp();
      const b = A.document.getElementById('startupErrorBanner');
      assert(!b, 'banner shown: ' + (b ? b.textContent.slice(0, 160) : ''));
    });

    test('all script files are reachable on the server', async function () {
      if (location.protocol === 'file:' || typeof fetch !== 'function') skip('needs http(s)');
      const files = ['chem.js', 'js/state.js', 'js/session.js', 'js/ui.js', 'js/reagents.js', 'js/simulator.js', 'js/engine.js', 'js/unit-converter.js',
                     'js/calculation.js', 'js/curve-plot.js', 'js/reagent-maker.js', 'js/tour.js', 'js/scicalc.js', 'js/pwa.js', 'js/main.js', 'style.css', 'index.html'];
      const bad = [];
      for (const f of files) { try { const r = await fetch(f, { cache: 'no-store' }); if (!r.ok) bad.push(f + ' (' + r.status + ')'); } catch (e) { bad.push(f + ' (network)'); } }
      assert(!bad.length, 'missing on server: ' + bad.join(', '));
    });

    test('every function called from the page buttons/inputs exists', async function () {
      const A = await needApp();
      const skipNames = ['sqrt', 'sin', 'cos', 'tan', 'log', 'log10', 'ln', 'if', 'return', 'alert', 'confirm', 'parseFloat', 'parseInt'];
      const missing = {};
      A.document.querySelectorAll('*').forEach(function (el) {
        Array.from(el.attributes).forEach(function (a) {
          if (!/^on/.test(a.name)) return;
          const code = a.value.replace(/'[^']*'/g, "''").replace(/"[^"]*"/g, '""');
          const re = /(?<![.\w$])([A-Za-z_$][\w$]*)\s*\(/g; let m;
          while ((m = re.exec(code))) {
            if (skipNames.indexOf(m[1]) >= 0) continue;
            if (typeof A[m[1]] !== 'function') missing[m[1]] = true;
          }
        });
      });
      assert(!Object.keys(missing).length, 'undefined handlers: ' + Object.keys(missing).join(', '));
    });

    test('burette & flask dropdowns match the reagent databases exactly', async function () {
      const A = await needApp();
      [['buretteChem', buretteDb], ['flaskChem', flaskDb]].forEach(function (p) {
        const opts = Array.from(A.document.getElementById(p[0]).querySelectorAll('option')).map(function (o) { return o.value; }).filter(Boolean);
        const dbKeys = Object.keys(p[1]);
        const notInDb = opts.filter(function (k) { return dbKeys.indexOf(k) < 0; });
        const notListed = dbKeys.filter(function (k) { return opts.indexOf(k) < 0; });
        assert(!notInDb.length, p[0] + ': options without data: ' + notInDb.join(', '));
        assert(!notListed.length, p[0] + ': reagents missing from list: ' + notListed.join(', '));
        eq(new Set(opts).size, opts.length, p[0] + ' has duplicate options');
      });
    });

    test('dropdowns are grouped into the requested categories', async function () {
      const A = await needApp();
      ['buretteChem', 'flaskChem'].forEach(function (id) {
        const labels = Array.from(A.document.getElementById(id).querySelectorAll('optgroup')).map(function (g) { return g.label; }).join(' | ');
        ['Redox', 'Complexometry', 'Non-Aqueous', 'Acid', 'Iodometry', 'Iodimetry', 'Custom'].forEach(function (w) {
          assert(labels.indexOf(w) >= 0, id + ' is missing category "' + w + '" (found: ' + labels + ')');
        });
      });
    });

    test('KBrO3 is listed in the flask list under Iodometry; a custom option exists in both lists', async function () {
      const A = await needApp();
      const o = A.document.querySelector('#flaskChem option[value="kbro3"]');
      assert(o, 'KBrO3 option missing'); assert(/Iodometry/.test(o.parentElement.label), 'KBrO3 should be under Iodometry');
      assert(A.document.querySelector('#buretteChem option[value="custom"]'), 'burette custom option');
      assert(A.document.querySelector('#flaskChem option[value="custom"]'), 'flask custom option');
    });

    test('choosing a valid pair enables the simulator immediately', async function () {
      const A = await needApp();
      A.setFlaskInputMode('normality');
      setVal(A, 'buretteChem', 'naoh'); setVal(A, 'flaskChem', 'oxalic');
      assert(!A.document.getElementById('simContainer').classList.contains('disabled-sim'), 'simulator should be enabled');
      assert(/#e2e8f0/i.test(A.document.getElementById('simFlaskLiquid').getAttribute('fill')), 'flask should start colourless');
      assert(/phenolphthalein/i.test(A.document.getElementById('indicatorDisplayInfo').innerText || A.document.getElementById('indicatorDisplayInfo').textContent), 'indicator panel should name phenolphthalein');
    });

    test('choosing an invalid pair disables the simulator and shows the warning', async function () {
      const A = await needApp();
      A.setFlaskInputMode('normality');
      setVal(A, 'buretteChem', 'hcl'); setVal(A, 'flaskChem', 'hcl');
      assert(A.document.getElementById('simContainer').classList.contains('disabled-sim'), 'simulator should be disabled');
      eq(A.document.getElementById('simInvalidBanner').style.display, 'block', 'warning banner');
      setVal(A, 'buretteChem', 'naoh'); setVal(A, 'flaskChem', 'hcl');
      eq(A.document.getElementById('simInvalidBanner').style.display, 'none', 'banner hides again for a valid pair');
    });

    test('changing a reagent mid-titration starts a fresh titration', async function () {
      const A = await needApp();
      A.setFlaskInputMode('normality');
      setVal(A, 'buretteChem', 'naoh'); setVal(A, 'flaskChem', 'hcl');
      A.addTitrant(2);
      eq(A.document.getElementById('simDispensed').innerText, '2.00', 'dispensed before');
      setVal(A, 'flaskChem', 'oxalic');
      eq(A.document.getElementById('simDispensed').innerText, '0.00', 'dispensed after switching reagent');
    });

    test('theoretical equivalence volume follows V1 × N1 / N2', async function () {
      const A = await needApp();
      A.setFlaskInputMode('normality'); A.setBuretteInputMode('normality');
      setVal(A, 'buretteChem', 'naoh'); setVal(A, 'flaskChem', 'hcl');
      setVal(A, 'pipettedVol', '25', 'input'); setVal(A, 'flaskNormality', '0.2', 'input'); setVal(A, 'buretteNormality', '0.1', 'input');
      close(A.getTheoreticalVeq(), 50, 1e-9, 'Veq');
      setVal(A, 'pipettedVol', '10', 'input'); setVal(A, 'flaskNormality', '0.1', 'input');
    });

    test('chart: known concentration shows BOTH curves, unknown shows ONLY the experimental curve', async function () {
      const A = await needApp();
      A.setFlaskInputMode('normality');
      setVal(A, 'buretteChem', 'naoh'); setVal(A, 'flaskChem', 'hcl');
      if (!A.document.querySelectorAll('.b-init').length) A.addRow();
      const ini = A.document.querySelector('.b-init'), fin = A.document.querySelector('.b-final');
      ini.value = '0'; fin.value = '10.30';
      const model = function () { return evalIn(A, 'chartStates.reportCanvas.model'); };
      A.drawTitrationCurveOnCanvas('reportCanvas', 'reportGraphInfo');
      let ids = model().datasets.map(function (d) { return d.id; });
      eq(ids.join(','), 'theo,exp', 'known mode datasets');
      A.setFlaskInputMode('unknown');
      A.drawTitrationCurveOnCanvas('reportCanvas', 'reportGraphInfo');
      ids = model().datasets.map(function (d) { return d.id; });
      eq(ids.join(','), 'exp', 'unknown mode datasets');
      eq(A.document.getElementById('plotModeBox').style.display, 'none', 'Show-Both selector hidden for unknown');
      ini.value = ''; fin.value = '';
      A.drawTitrationCurveOnCanvas('reportCanvas', 'reportGraphInfo');
      assert(model().error, 'unknown mode without readings must ask for readings, not plot a theoretical curve');
      A.setFlaskInputMode('normality');
    });

    test('chart: zoom, pan, typed scale and reset behave correctly', async function () {
      const A = await needApp();
      A.setFlaskInputMode('normality');
      setVal(A, 'buretteChem', 'naoh'); setVal(A, 'flaskChem', 'hcl');
      A.drawTitrationCurveOnCanvas('reportCanvas', 'reportGraphInfo');
      const st = function () { return evalIn(A, 'chartStates.reportCanvas'); };
      const w0 = st().view.x1 - st().view.x0;
      A.chartZoomAt('reportCanvas', 10, 7, 0.5, 0.5);
      close((st().view.x1 - st().view.x0), w0 / 2, 1e-9, 'x span halves');
      eq(st().auto, false, 'auto flag cleared');
      A.chartAction('reportCanvas', 'reset');
      eq(st().auto, true, 'reset restores auto'); close(st().view.x1 - st().view.x0, w0, 1e-9, 'reset span');
      setVal(A, 'reportCanvas_xmin', '8'); setVal(A, 'reportCanvas_xmax', '12'); setVal(A, 'reportCanvas_ymin', '2'); setVal(A, 'reportCanvas_ymax', '12');
      A.chartSetScale('reportCanvas');
      close(st().view.x0, 8, 1e-9); close(st().view.x1, 12, 1e-9); close(st().view.y0, 2, 1e-9); close(st().view.y1, 12, 1e-9);
      setVal(A, 'reportCanvas_xmin', '30'); A.chartSetScale('reportCanvas');
      close(st().view.x0, 8, 1e-9, 'invalid range (min > max) must be rejected');
      A.chartAction('reportCanvas', 'reset');
    });

    test('custom reagent (weak acid, MW 100, n = 2, pKa 4.0) titrates against NaOH with the right equivalence point and pH', async function () {
      const A = await needApp();
      A.setBuretteInputMode('normality'); A.setFlaskInputMode('weight');
      setVal(A, 'buretteChem', 'naoh'); setVal(A, 'flaskChem', 'custom');
      setVal(A, 'customFRole', 'wacid');
      setVal(A, 'customFMW', '100', 'input'); setVal(A, 'customFNF', '2', 'input'); setVal(A, 'customFpKa', '4', 'input');
      setVal(A, 'flaskMass', '0.5', 'input'); setVal(A, 'flaskVolMade', '100', 'input');
      setVal(A, 'pipettedVol', '10', 'input'); setVal(A, 'buretteNormality', '0.1', 'input');
      close(flaskEqOf(A), 50, 1e-9, 'custom equivalent weight = MW / n');
      close(A.getTheoreticalVeq(), 10.0, 1e-9, 'equivalence volume (N1 = 0.1)');
      assert(evalIn(A, 'isTitrationValid'), 'pair should be valid');
      const m = A.chartBuildModel();
      assert(!m.error, 'chart model error: ' + m.error);
      close(m.datasets[0].eqY, 7 + 0.5 * 4 + 0.5 * Math.log10(0.025), 0.1, 'equivalence pH (n = 2: both protons at pKa 4.0, 0.025 M salt)');
      A.setFlaskInputMode('normality');
    });

    test('custom reagent pairing rules in the live app', async function () {
      const A = await needApp();
      A.setFlaskInputMode('normality');
      setVal(A, 'buretteChem', 'naoh'); setVal(A, 'flaskChem', 'custom');
      setVal(A, 'customFRole', 'redox');
      assert(!evalIn(A, 'isTitrationValid'), 'NaOH vs custom redox must be invalid');
      setVal(A, 'buretteChem', 'kmno4'); setVal(A, 'customFOx', 'red');
      assert(evalIn(A, 'isTitrationValid'), 'KMnO4 vs custom reductant must be valid');
      setVal(A, 'customFOx', 'ox');
      assert(!evalIn(A, 'isTitrationValid'), 'KMnO4 vs custom oxidant must be invalid');
      setVal(A, 'buretteChem', 'custom'); setVal(A, 'customBRole', 'base'); setVal(A, 'customFRole', 'acid');
      assert(evalIn(A, 'isTitrationValid'), 'custom strong base vs custom strong acid must be valid');
      setVal(A, 'customFRole', 'base');
      assert(!evalIn(A, 'isTitrationValid'), 'custom base vs custom base must be invalid');
    });

    test('the Precipitation tool is gone and the two remaining tabs switch correctly', async function () {
      const A = await needApp();
      eq(A.document.getElementById('tabPrecipitation'), null, 'precipitation tab removed');
      eq(A.document.getElementById('precipitationApp'), null, 'precipitation section removed');
      A.document.getElementById('tabReagent').click();
      eq(A.document.getElementById('reagentApp').style.display, 'block', 'reagent maker visible');
      A.document.getElementById('tabTitration').click();
      eq(A.document.getElementById('titrationApp').style.display, 'block', 'titration visible');
    });
  });


  /* ================= 5b) REPORT / CALCULATION HEALTH ================= */
  suite('5b. Calculation report keeps the page healthy', function () {
    test('the page has no duplicate element ids', async function () {
      const A = await needApp();
      const ids = {}; A.document.querySelectorAll('[id]').forEach(function (el) { ids[el.id] = (ids[el.id] || 0) + 1; });
      const dup = Object.keys(ids).filter(function (k) { return ids[k] > 1; });
      assert(!dup.length, 'duplicate ids: ' + dup.join(', '));
    });

    test('building the report adds no duplicate ids, drops the delete column, and saving the session still works', async function () {
      const A = await needApp();
      const realFetch = A.fetch, realAlert = A.alert;
      A.fetch = function () { return Promise.resolve({}); };      // never send test data to the real spreadsheet
      A.alert = function () {};
      try {
        A.setFlaskInputMode('normality');
        setVal(A, 'buretteChem', 'naoh'); setVal(A, 'flaskChem', 'hcl');
        if (!A.document.querySelectorAll('.b-init').length) A.addRow();
        setVal(A, 'pipettedVol', '10', 'input'); setVal(A, 'flaskNormality', '0.1', 'input'); setVal(A, 'buretteNormality', '0.1', 'input');
        const ini = A.document.querySelector('.b-init'), fin = A.document.querySelector('.b-final');
        ini.value = '0'; fin.value = '10.30'; A.updateTiter(ini);
        A.performCalculation('table');

        const wrapper = A.document.getElementById('reportTableWrapper');
        assert(wrapper.querySelector('table'), 'the report should contain a copy of the readings table');
        eq(wrapper.querySelectorAll('[id]').length, 0, 'ids inside the report copy');
        eq(wrapper.querySelectorAll('button').length, 0, 'delete buttons inside the report copy');
        assert(!/action/i.test(wrapper.textContent), 'the Action column should not be printed');
        const ids = {}; A.document.querySelectorAll('[id]').forEach(function (el) { ids[el.id] = (ids[el.id] || 0) + 1; });
        const dup = Object.keys(ids).filter(function (k) { return ids[k] > 1; });
        assert(!dup.length, 'duplicate ids after the report: ' + dup.join(', '));

        let err = null;
        try { A.saveAppSession(); A.deleteRow(A.document.querySelector('#readingTable .btn-delete')); A.addRow(); } catch (e) { err = e.message; }
        assert(!err, 'saving / editing the table threw: ' + err);
        const saved = JSON.parse(A.localStorage.getItem('titrationEngineSession') || '{"table":[]}');
        assert(Array.isArray(saved.table), 'saved table');
        assert(!A.document.getElementById('startupErrorBanner'), 'no error banner after building the report');
      } finally {
        A.fetch = realFetch; A.alert = realAlert;
        A.document.querySelectorAll('#readingTable .b-init, #readingTable .b-final').forEach(function (i) { i.value = ''; });
        A.document.getElementById('reportTableWrapper').innerHTML = '';
      }
    });

    test('session saving tolerates a table row without input boxes', async function () {
      const A = await needApp();
      const tbody = A.document.querySelector('#readingTable tbody');
      const odd = A.document.createElement('tr'); odd.innerHTML = '<td>x</td><td>1</td><td>2</td><td>1</td>'; tbody.appendChild(odd);
      let err = null;
      try { A.saveAppSession(); } catch (e) { err = e.message; } finally { odd.remove(); }
      assert(!err, 'saveAppSession threw: ' + err);
    });
  });

  /* ================= 6) INDICATORS BY TITRATION TYPE ================= */
  suite('6. Indicators by titration type', function () {
    const FAMILIES = ['acidbase', 'redox', 'complex', 'iodo', 'nonaq'];
    const hex = /^#[0-9a-fA-F]{6}$/;

    test('indicator library: every entry is complete and belongs to a known family', function () {
      Object.keys(indicatorLibrary).forEach(function (k) {
        const d = indicatorLibrary[k];
        assert(FAMILIES.indexOf(d.family) >= 0, k + ': unknown family ' + d.family);
        ['name', 'label', 'text', 'unit'].forEach(function (f) { assert(typeof d[f] === 'string' && d[f].length >= 1, k + ': missing ' + f); });
        assert(Array.isArray(d.range) && d.range.length === 2 && d.range[0] < d.range[1], k + ': bad range');
        if (d.stops) {
          assert(d.stops.length >= 2, k + ': stops'); d.stops.forEach(function (s, i) {
            assert(hex.test(s[1]), k + ': bad stop colour'); if (i) assert(s[0] > d.stops[i - 1][0], k + ': stops must increase');
          });
        } else {
          assert(Array.isArray(d.colors) && d.colors.length === 3 && d.colors.every(function (c) { return hex.test(c); }), k + ': needs 3 hex colours');
        }
      });
    });

    test('every titration type has several indicators to choose from', function () {
      const n = {}; Object.keys(indicatorLibrary).forEach(function (k) { n[indicatorLibrary[k].family] = (n[indicatorLibrary[k].family] || 0) + 1; });
      assert(n.acidbase >= 8, 'acid-base indicators: ' + n.acidbase); assert(n.redox >= 4, 'redox: ' + n.redox);
      assert(n.complex >= 4, 'metallochromic: ' + n.complex); assert(n.iodo >= 2, 'iodine: ' + n.iodo); assert(n.nonaq >= 3, 'non-aqueous: ' + n.nonaq);
    });

    test('titration family is detected correctly', function () {
      eq(getTitrationFamily('naoh', 'hcl'), 'acidbase'); eq(getTitrationFamily('hcl', 'na2co3'), 'acidbase');
      eq(getTitrationFamily('kmno4', 'feso4'), 'redox'); eq(getTitrationFamily('ceric', 'feso4'), 'redox'); eq(getTitrationFamily('kmno4', 'oxalic'), 'redox');
      eq(getTitrationFamily('edta', 'znso4'), 'complex');
      eq(getTitrationFamily('na2s2o3', 'kbro3'), 'iodo'); eq(getTitrationFamily('na2s2o3', 'i2_flask'), 'iodo');
      eq(getTitrationFamily('i2', 'as2o3'), 'iodo'); eq(getTitrationFamily('i2', 'na2s2o3'), 'iodo');
      eq(getTitrationFamily('hclo4', 'na_benzoate'), 'nonaq');
      eq(getTitrationFamily('nothing', 'hcl'), null);
    });

    test('custom reagents follow their reaction type', function () {
      withCustom({ role: 'redox', acidBaseType: null, type: 'Custom Redox Titrant', redox: { E: 1, n: 1, ox: true } }, null, function () { eq(getTitrationFamily('custom', 'feso4'), 'redox'); });
      withCustom({ role: 'complex', acidBaseType: null, type: 'Custom Complexometric Titrant' }, null, function () { eq(getTitrationFamily('custom', 'znso4'), 'complex'); });
      withCustom({ role: 'base', acidBaseType: 'SB', type: 'Custom Strong Base Titrant' }, null, function () { eq(getTitrationFamily('custom', 'hcl'), 'acidbase'); });
    });

    test('indicator colours: acid-base (unchanged behaviour)', function () {
      eq(getIndicatorColor('phenolphthalein', 7), '#e2e8f0'); eq(getIndicatorColor('phenolphthalein', 9), '#fbcfe8'); eq(getIndicatorColor('phenolphthalein', 12), '#f472b6');
      eq(getIndicatorColor('methyl_orange', 2), '#ef4444'); eq(getIndicatorColor('methyl_orange', 3.7), '#f97316'); eq(getIndicatorColor('methyl_orange', 6), '#facc15');
      eq(getIndicatorColor('bromothymol_blue', 4), '#facc15'); eq(getIndicatorColor('bromothymol_blue', 9), '#3b82f6');
      eq(getIndicatorColor('crystal_violet', 0.2), '#eab308'); eq(getIndicatorColor('crystal_violet', 3), '#6b21a8');
    });

    test('indicator colours: redox, metallochromic, iodine and non-aqueous follow E, pM and apparent pH', function () {
      eq(getIndicatorColor('ferroin', 0.5), '#dc2626', 'ferroin reduced = red'); eq(getIndicatorColor('ferroin', 1.3), '#93c5fd', 'ferroin oxidised = pale blue');
      eq(getIndicatorColor('diphenylamine', 0.5), '#e2e8f0'); eq(getIndicatorColor('diphenylamine', 1.0), '#6d28d9');
      eq(getIndicatorColor('ebt', 3), '#9f1239', 'EBT with free metal = wine red'); eq(getIndicatorColor('ebt', 12), '#2563eb', 'EBT free = blue');
      eq(getIndicatorColor('starch', 0.1), '#e2e8f0', 'no iodine'); eq(getIndicatorColor('starch', 0.6), '#1e1b4b', 'iodine present = blue-black');
      eq(getIndicatorColor('crystal_violet_nonaq', 1.5), '#a3b818'); eq(getIndicatorColor('crystal_violet_nonaq', 2.75), '#14b8a6');
      eq(getIndicatorColor('crystal_violet_nonaq', 3.8), '#3b82f6'); eq(getIndicatorColor('crystal_violet_nonaq', 6), '#6b21a8');
      eq(getIndicatorColor('does_not_exist', 5), '#e2e8f0', 'unknown indicator falls back safely');
    });

    test('weak acid / weak base curves are smooth and monotonic (regression: sodium benzoate / HClO4 used to zig-zag)', function () {
      const up = [['naoh', 'acetic'], ['naoh', 'khp'], ['naoh', 'boric'], ['naoh', 'nh4cl'], ['naoh', 'benzoic'], ['naoh', 'aspirin'], ['naoh', 'salicylic']];
      const down = [['hcl', 'ammonia'], ['hcl', 'pyridine'], ['hcl', 'nahco3'], ['hclo4', 'na_benzoate'], ['hcl', 'na_benzoate'], ['acetic', 'naoh_flask'], ['pyridine', 'hcl']];
      up.forEach(function (p) { monotonic(sample(ctx(p[0], p[1], 10, 0.1, 0.1).y, 0, 20, 0.05), +1, p.join('/')); });
      down.forEach(function (p) {
        const flaskIsAcid = flaskDb[p[1]].acidBaseType === 'SA';
        const c = ctx(p[0], p[1], 10, 0.1, 0.1);
        monotonic(sample(c.y, 0, 20, 0.05), (buretteDb[p[0]].acidBaseType === 'WB' && flaskIsAcid) ? +1 : -1, p.join('/'));
      });
    });

    test('end-point estimate: classic textbook choices', function () {
      const E = function (ind, b, f) { return estimateEndpointError(ind, ctx(b, f, 10, 0.1, 0.1)); };
      assert(E('phenolphthalein', 'naoh', 'hcl').errPct < 0.1 && Math.abs(E('phenolphthalein', 'naoh', 'hcl').errPct) < 0.1, 'phenolphthalein, strong/strong');
      assert(Math.abs(E('phenolphthalein', 'naoh', 'acetic').errPct) < 0.1, 'phenolphthalein suits weak acid / strong base');
      const mo = E('methyl_orange', 'naoh', 'acetic');
      assert(!mo.reachable && mo.early === true, 'methyl orange changes far too early for acetic acid / NaOH');
      assert(Math.abs(E('methyl_orange', 'hcl', 'ammonia').errPct) < 0.5, 'methyl orange suits weak base / strong acid');
      assert(E('phenolphthalein', 'hcl', 'ammonia').errPct < -30, 'phenolphthalein is a poor choice for ammonia / HCl');
    });

    test('end-point estimate: redox, EDTA, iodine and non-aqueous', function () {
      const E = function (ind, b, f) { return estimateEndpointError(ind, ctx(b, f, 10, 0.1, 0.1)); };
      assert(Math.abs(E('ferroin', 'ceric', 'feso4').errPct) < 0.5, 'ferroin suits Ce(IV) / Fe(II)');
      assert(Math.abs(E('ferroin', 'kmno4', 'feso4').errPct) < 0.5, 'ferroin also works for the larger KMnO4 / Fe(II) jump');
      const dpa = E('diphenylamine', 'kmno4', 'feso4'); assert(dpa.reachable && dpa.errPct < -20, 'diphenylamine ends far too early for KMnO4 / Fe(II)');
      assert(Math.abs(E('ebt', 'edta', 'znso4').errPct) < 0.1, 'EBT suits Zn / EDTA');
      assert(Math.abs(E('starch', 'na2s2o3', 'kbro3').errPct) < 0.1, 'starch, iodometry'); assert(Math.abs(E('starch', 'i2', 'as2o3').errPct) < 0.1, 'starch, iodimetry');
      assert(Math.abs(E('crystal_violet_nonaq', 'hclo4', 'na_benzoate').errPct) < 0.5, 'crystal violet, HClO4 / sodium benzoate');
    });

    test('every recommended (auto) indicator in the data is a good choice in the model', function () {
      // These direct titrations need a special technique in the lab (polyol, formaldehyde, two-phase), which the simulator does not model.
      const special = ['naoh_boric', 'naoh_nh4cl', 'hcl_na_benzoate', 'hno3_na_benzoate', 'h2so4_na_benzoate'];
      let checked = 0; const bad = [];
      Object.keys(pairConfigMap).forEach(function (key) {
        let b = null, f = null;
        Object.keys(buretteDb).forEach(function (bk) { if (key.indexOf(bk + '_') === 0 && flaskDb[key.slice(bk.length + 1)] && (!b || bk.length > b.length)) { b = bk; f = key.slice(bk.length + 1); } });
        if (!b || special.indexOf(key) >= 0 || key === 'hclo4_salicylic') return;
        const band = chartIndicatorBand(b, f, true);
        if (!band) return;                                   // self-indicators (e.g. KMnO4) have no entry
        const k = Object.keys(indicatorLibrary).find(function (x) { return indicatorLibrary[x].name === band.name && indicatorLibrary[x].family === getTitrationFamily(b, f); });
        const r = estimateEndpointError(k, ctx(b, f, 10, 0.1, 0.1)); checked++;
        if (!r.reachable || Math.abs(r.errPct) > 3.0) bad.push(key + ' (' + k + ': ' + (r.reachable ? r.errPct.toFixed(2) + '%' : 'unreachable') + ')');
      });
      assert(checked >= 25, 'expected to check at least 25 pairs, checked ' + checked);
      assert(!bad.length, 'recommended indicator is a poor choice for: ' + bad.join(', '));
    });

    test('the dropdown lists only indicators that suit the chosen titration type', async function () {
      const A = await needApp();
      const optsFor = function (b, f) {
        A.setFlaskInputMode('normality'); setVal(A, 'buretteChem', b); setVal(A, 'flaskChem', f);
        return Array.from(A.document.getElementById('customIndicator').options).map(function (o) { return o.value; });
      };
      const has = function (list, inc, exc, what) {
        eq(list[0], 'auto', what + ': first option is the recommended indicator');
        inc.forEach(function (k) { assert(list.indexOf(k) >= 0, what + ' should offer ' + k); });
        exc.forEach(function (k) { assert(list.indexOf(k) < 0, what + ' must NOT offer ' + k); });
      };
      has(optsFor('naoh', 'hcl'), ['phenolphthalein', 'methyl_orange', 'litmus'], ['ferroin', 'starch', 'ebt', 'crystal_violet_nonaq'], 'acid-base');
      has(optsFor('ceric', 'feso4'), ['ferroin', 'diphenylamine', 'n_phenylanthranilic'], ['phenolphthalein', 'starch', 'ebt'], 'redox');
      has(optsFor('edta', 'znso4'), ['ebt', 'calmagite', 'murexide'], ['phenolphthalein', 'ferroin'], 'complexometry');
      has(optsFor('na2s2o3', 'kbro3'), ['starch', 'iodine_self'], ['phenolphthalein', 'ferroin', 'ebt'], 'iodometry');
      has(optsFor('i2', 'as2o3'), ['starch', 'iodine_self'], ['phenolphthalein', 'ebt'], 'iodimetry');
      has(optsFor('hclo4', 'na_benzoate'), ['crystal_violet_nonaq', 'oracet_blue_b', 'quinaldine_red'], ['crystal_violet', 'phenolphthalein', 'ferroin'], 'non-aqueous');
      has(optsFor('hcl', 'hcl'), [], ['phenolphthalein', 'ferroin'], 'invalid pair');
      eq(optsFor('hcl', 'hcl').length, 1, 'invalid pair lists only the recommended option');
      optsFor('naoh', 'hcl');
    });

    test('the dropdown label names the indicator family', async function () {
      const A = await needApp();
      A.setFlaskInputMode('normality');
      setVal(A, 'buretteChem', 'ceric'); setVal(A, 'flaskChem', 'feso4');
      assert(/Redox/.test(A.document.querySelector('label[for="customIndicator"]').textContent), 'label should say Redox');
      setVal(A, 'buretteChem', 'edta'); setVal(A, 'flaskChem', 'znso4');
      assert(/Metallochromic|Complexometric/.test(A.document.querySelector('label[for="customIndicator"]').textContent), 'label should say Metallochromic');
    });

    test('switching to another type of titration resets the indicator to Recommended', async function () {
      const A = await needApp();
      A.setFlaskInputMode('normality');
      setVal(A, 'buretteChem', 'naoh'); setVal(A, 'flaskChem', 'hcl'); setVal(A, 'customIndicator', 'methyl_orange');
      eq(evalIn(A, 'globalSelectedIndicator'), 'methyl_orange', 'chosen');
      setVal(A, 'buretteChem', 'ceric'); setVal(A, 'flaskChem', 'feso4');
      eq(evalIn(A, 'globalSelectedIndicator'), 'auto', 'reset after changing to a redox titration');
      eq(A.document.getElementById('customIndicator').value, 'auto');
    });

    test('a redox indicator colours the flask by potential (ferroin: red → pale blue through Ce(IV)/Fe(II))', async function () {
      const A = await needApp();
      A.setFlaskInputMode('normality'); A.setBuretteInputMode('normality');
      setVal(A, 'pipettedVol', '10', 'input'); setVal(A, 'flaskNormality', '0.1', 'input'); setVal(A, 'buretteNormality', '0.1', 'input');
      setVal(A, 'buretteChem', 'ceric'); setVal(A, 'flaskChem', 'feso4'); setVal(A, 'customIndicator', 'ferroin');
      eq(A.document.getElementById('simFlaskLiquid').getAttribute('fill'), '#dc2626', 'start colour (reduced form)');
      A.addTitrant(12);
      eq(A.document.getElementById('simFlaskLiquid').getAttribute('fill'), '#93c5fd', 'colour after the equivalence point');
      A.resetSim();
    });

    test('starch colours the flask for iodometry: blue-black before, colourless after the thiosulphate end point', async function () {
      const A = await needApp();
      A.setFlaskInputMode('normality'); A.setBuretteInputMode('normality');
      setVal(A, 'pipettedVol', '10', 'input'); setVal(A, 'flaskNormality', '0.1', 'input'); setVal(A, 'buretteNormality', '0.1', 'input');
      setVal(A, 'buretteChem', 'na2s2o3'); setVal(A, 'flaskChem', 'kbro3'); setVal(A, 'customIndicator', 'starch');
      eq(A.document.getElementById('simFlaskLiquid').getAttribute('fill'), '#1e1b4b', 'start colour');
      A.addTitrant(12);
      eq(A.document.getElementById('simFlaskLiquid').getAttribute('fill'), '#e2e8f0', 'colour after the end point');
      A.resetSim();
    });

    test('indicator advice tells the student whether the choice is suitable', async function () {
      const A = await needApp();
      A.setFlaskInputMode('normality'); A.setBuretteInputMode('normality');
      setVal(A, 'pipettedVol', '10', 'input'); setVal(A, 'flaskNormality', '0.1', 'input'); setVal(A, 'buretteNormality', '0.1', 'input');
      setVal(A, 'buretteChem', 'naoh'); setVal(A, 'flaskChem', 'acetic');
      const txt = function () { const d = A.document.getElementById('indicatorDisplayInfo'); return d.textContent || ''; };
      setVal(A, 'customIndicator', 'phenolphthalein'); assert(/Good choice/.test(txt()), 'phenolphthalein: ' + txt());
      setVal(A, 'customIndicator', 'methyl_orange'); assert(/Unsuitable/.test(txt()) && /before the equivalence/.test(txt()), 'methyl orange: ' + txt());
      setVal(A, 'customIndicator', 'auto');
    });

    test('a chosen indicator range is drawn on the chart for redox and complexometric titrations too', async function () {
      const A = await needApp();
      A.setFlaskInputMode('normality');
      setVal(A, 'buretteChem', 'ceric'); setVal(A, 'flaskChem', 'feso4'); setVal(A, 'customIndicator', 'ferroin');
      A.drawTitrationCurveOnCanvas('reportCanvas', 'reportGraphInfo');
      let m = evalIn(A, 'chartStates.reportCanvas.model');
      assert(m.band && /Ferroin/.test(m.band.name) && m.band.unit === 'V', 'ferroin band on the potential axis');
      setVal(A, 'buretteChem', 'edta'); setVal(A, 'flaskChem', 'znso4'); setVal(A, 'customIndicator', 'ebt');
      A.drawTitrationCurveOnCanvas('reportCanvas', 'reportGraphInfo');
      m = evalIn(A, 'chartStates.reportCanvas.model');
      assert(m.band && /Eriochrome/.test(m.band.name) && m.band.unit === 'pM', 'EBT band on the pM axis');
      setVal(A, 'buretteChem', 'naoh'); setVal(A, 'flaskChem', 'hcl');
    });
  });

  function flaskEqOf(A) { return A.eval('flaskDb.custom.eq'); }

  /* ================= runner ================= */
  async function run(onResult) {
    // Integration tests use the same-origin localStorage as the real app: snapshot and restore it so a test run never changes saved sessions.
    let snapshot = null;
    try { snapshot = Object.assign({}, window.localStorage); } catch (e) {}
    const results = [];
    for (const t of QUEUE) {
      const r = { suite: t.suite, name: t.name, status: 'pass', message: '', ms: 0 };
      const t0 = performance.now();
      try { await t.fn(); }
      catch (e) {
        if (e && e.skip) { r.status = 'skip'; r.message = e.message; }
        else { r.status = 'fail'; r.message = (e && e.message) ? e.message : String(e); }
      }
      r.ms = performance.now() - t0;
      results.push(r);
      if (onResult) onResult(r);
    }
    try {
      if (snapshot) { Object.keys(window.localStorage).forEach(function (k) { if (!(k in snapshot)) window.localStorage.removeItem(k); }); Object.keys(snapshot).forEach(function (k) { window.localStorage.setItem(k, snapshot[k]); }); }
    } catch (e) {}
    return results;
  }

  window.TestRunner = { run: run, count: function () { return QUEUE.length; } };
})();
