export function createRandom(seed = 0) {
  let state = Number(seed) >>> 0;

  function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  }

  function range(a, b) {
    return a + (b - a) * next();
  }

  // Integer endpoints are inclusive.
  function int(a, b) {
    const low = Math.ceil(Math.min(a, b));
    const high = Math.floor(Math.max(a, b));
    if (high < low) {
      throw new RangeError('The interval contains no integers.');
    }
    return low + Math.floor(next() * (high - low + 1));
  }

  function pick(array) {
    return array.length ? array[int(0, array.length - 1)] : undefined;
  }

  function chance(probability) {
    return next() < Math.max(0, Math.min(1, probability));
  }

  return { next, range, int, pick, chance };
}
