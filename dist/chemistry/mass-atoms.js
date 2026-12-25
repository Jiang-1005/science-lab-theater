/* Independent elemental accounting for the idealized mass ledger.
 * Amounts of atoms are mmol-atoms, not grams, particle counts, or real procedures.
 * Both scale enclosures come from the same reaction snapshot.
 */
(function attach(root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else if (typeof define === 'function' && define.amd) define([], factory);
  else root.MassAtoms = factory();
})(typeof globalThis === 'object' ? globalThis : this, function atomFactory() {
  'use strict';

  const freeze = Object.freeze;
  const elements = freeze(['Na', 'C', 'H', 'O']);
  const weights = freeze({ Na: 23, C: 12, H: 1, O: 16 });
  const specs = freeze([
    freeze({ id: 'bicarbonate', formula: 'NaHCO₃', atoms: freeze({ Na: 1, C: 1, H: 1, O: 3 }) }),
    freeze({ id: 'acid', formula: 'CH₃COOH', atoms: freeze({ Na: 0, C: 2, H: 4, O: 2 }) }),
    freeze({ id: 'acetate', formula: 'CH₃COONa', atoms: freeze({ Na: 1, C: 2, H: 3, O: 2 }) }),
    freeze({ id: 'carbonDioxide', formula: 'CO₂', atoms: freeze({ Na: 0, C: 1, H: 0, O: 2 }) }),
    freeze({ id: 'water', formula: 'H₂O', atoms: freeze({ Na: 0, C: 0, H: 2, O: 1 }) })
  ]);
  const negativesOrInvalid = x => !Number.isFinite(x) || x < 0;
  const close = (x, y) => Number.isFinite(x) && Number.isFinite(y) &&
    Math.abs(x - y) <= 32 * Number.EPSILON * Math.max(Math.abs(x), Math.abs(y));
  const invalid = reason => freeze({ ok:false, reason });
  const vector = fn => freeze(Object.fromEntries(elements.map(key => [key, fn(key)])));
  const inventory = (spec, x) => vector(key => spec.atoms[key] * x || 0);
  const plus = (a, b) => vector(key => a[key] + b[key]);
  const same = (a, b) => elements.every(key => close(a[key], b[key]));
  const mass = a => elements.reduce((sum, key) => sum + a[key] * weights[key], 0) / 1000;
  const partition = (spec, onScaleMmol, outsideMmol) =>
    freeze({ onScaleMmol, outsideMmol, onScale: inventory(spec,onScaleMmol), outside: inventory(spec,outsideMmol) });

  function totalCase(components, kind) {
    const onScale = vector(key => components.reduce((sum,row) => sum + row[kind].onScale[key],0));
    const outside = vector(key => components.reduce((sum,row) => sum + row[kind].outside[key],0));
    return freeze({ onScale, outside, accounted: plus(onScale, outside), hasOutside: elements.some(k => outside[k] > 0) });
  }

  function model(result) {
    if (result?.ok !== true) return invalid('no-result');
    const { params, products, remaining, before, extent, gasProduced, retained, open } = result;
    if (!params || !products || !remaining || !retained || !open) return invalid('invalid-shape');
    if ([params.bicarbonate,params.acid,params.tare,params.escape,extent,before,gasProduced,
      products.acetate,products.carbonDioxide,products.water,remaining.bicarbonate,remaining.acid,
      retained.onScale,retained.escaped,retained.accounted,open.onScale,open.escaped,open.accounted]
      .some(negativesOrInvalid) || params.escape > 100) return invalid('invalid-quantity');
    if (![products.acetate,products.carbonDioxide,products.water].every(q=>close(q,extent)) ||
        !close(remaining.bicarbonate + extent, params.bicarbonate) || !close(remaining.acid + extent, params.acid)) {
      return invalid('reaction-does-not-balance');
    }
    if (open.escaped > gasProduced || retained.escaped !== 0 ||
        !close(gasProduced,products.carbonDioxide * 44 / 1000) ||
        !close(open.escaped,gasProduced * params.escape / 100)) return invalid('escape-does-not-balance');
    const heldFromModel = result.openGasRetained;
    if (heldFromModel !== undefined && (negativesOrInvalid(heldFromModel) ||
        !close(heldFromModel + open.escaped, gasProduced))) return invalid('escape-does-not-balance');
    const escapedFraction = gasProduced === 0 ? 0 : open.escaped / gasProduced;
    const components = freeze(specs.map((spec, index) => {
      const initialMmol = index < 2 ? params[spec.id] : 0;
      const currentMmol = index < 2 ? remaining[spec.id] : products[spec.id];
      const co2 = spec.id === 'carbonDioxide';
      const escapedMmol = co2 ? currentMmol * escapedFraction : 0;
      const heldMmol = co2 && heldFromModel !== undefined ? heldFromModel * (1000 / 44) : currentMmol - escapedMmol;
      return freeze({ id:spec.id, formula:spec.formula, initialMmol, currentMmol, initial:inventory(spec,initialMmol),
        retained:partition(spec,currentMmol,0), open:partition(spec,heldMmol,escapedMmol) });
    }));
    const initial = vector(key => components.reduce((sum,row) => sum + row.initial[key],0));
    const locked = totalCase(components,'retained'), vented = totalCase(components,'open');
    if (!same(initial,locked.accounted) || !same(initial,vented.accounted)) return invalid('elements-do-not-balance');

    // Independent link to the mass ledger: multiply the *computed* atoms
    // by their teaching atomic masses; add the container only on the scale.
    const computed = freeze({
      initial: mass(initial),
      retained: freeze({ onScale: mass(locked.onScale), outside: mass(locked.outside), accounted: mass(locked.accounted) }),
      open: freeze({ onScale: mass(vented.onScale), outside: mass(vented.outside), accounted: mass(vented.accounted) })
    });
    if (!close(params.tare + computed.initial,before) ||
        !close(params.tare + computed.retained.onScale,retained.onScale) ||
        !close(params.tare + computed.retained.accounted,retained.accounted) ||
        !close(params.tare + computed.open.onScale,open.onScale) ||
        !close(params.tare + computed.open.accounted,open.accounted) ||
        !close(computed.open.outside,open.escaped)) return invalid('mass-does-not-balance');
    return freeze({ ok:true, unit:'mmol-atoms', elements, initial, retained:locked, open:vented,
      components, escapedFraction, materialMass:computed });
  }

  return freeze({ model, elements });
});
