// Converting amounts between units, through grams or millilitres. Nothing is guessed: when a food has no
// way to get from one unit to another, the answer is null and the caller says "estimate unavailable".

// Millilitres in each volume unit, and grams in each weight unit
const VOLUME = { ml: 1, l: 1000, tsp: 4.92892, tbsp: 14.7868, "fl oz": 29.5735, cup: 236.588, pint: 473.176, quart: 946.353, gallon: 3785.41 };
const WEIGHT = { g: 1, kg: 1000, oz: 28.3495, lb: 453.592 };

export const isVolume = (unit) => unit in VOLUME;
export const isWeight = (unit) => unit in WEIGHT;

// `conversions` is a food's own table: how many grams (or ml, for a drink) one of a unit is, e.g. { cup: 240, whole: 50 }.
// Returns the amount in "g" or "ml" (whichever the food is measured in), or null when it cannot be worked out.
export function toBasis(amount, unit, basisUnit, conversions = {}) {
  if (!Number.isFinite(amount) || amount < 0) {
    return null;
  }
  const own = conversions[unit];
  if (Number.isFinite(own) && own > 0) {
    return amount * own;
  }
  const sameKind = basisUnit === "g" ? isWeight(unit) : isVolume(unit);
  if (sameKind) {
    return amount * (basisUnit === "g" ? WEIGHT[unit] : VOLUME[unit]);
  }
  // Weight to volume (or back) needs how much a known volume weighs, from any volume unit in the table
  const known = Object.entries(conversions).find(([name, value]) => (basisUnit === "g" ? isVolume(name) : isWeight(name)) && value > 0);
  if (!known) {
    return null;
  }
  const [name, value] = known;
  if (basisUnit === "g" && isVolume(unit)) {
    return (amount * VOLUME[unit] * value) / VOLUME[name];
  }
  if (basisUnit === "ml" && isWeight(unit)) {
    return (amount * WEIGHT[unit] * value) / WEIGHT[name];
  }
  return null;
}

// How many of `unit` make up `basisAmount` of the food, the other way round
export function fromBasis(basisAmount, unit, basisUnit, conversions = {}) {
  const one = toBasis(1, unit, basisUnit, conversions);
  return one ? basisAmount / one : null;
}
