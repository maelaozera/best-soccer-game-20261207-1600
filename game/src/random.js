// Sunset Derby — a small seeded random number generator.
// One mulberry32 stream per match keeps staged screenshots reproducible
// from their ?seed= value while real matches feel different every time.

export function createRng(seed) {
  let state = seed >>> 0;
  if (state === 0) state = 0x9e3779b9;
  return {
    // Next uniform value in [0, 1).
    next() {
      state = (state + 0x6d2b79f5) | 0;
      let t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    // Uniform value in [min, max).
    range(min, max) {
      return min + this.next() * (max - min);
    },
    // Whole number in [min, max] inclusive.
    int(min, max) {
      return min + Math.floor(this.next() * (max - min + 1));
    },
    // One element of an array, picked uniformly.
    pick(list) {
      return list[Math.floor(this.next() * list.length)];
    },
    // True with the given probability.
    chance(probability) {
      return this.next() < probability;
    },
  };
}

// A seed from the page URL when one is given, else from the clock.
export function seedFromUrl(search) {
  const params = new URLSearchParams(search);
  const raw = Number.parseInt(params.get('seed') || '', 10);
  if (Number.isFinite(raw)) return raw >>> 0;
  return (Date.now() % 2147483647) >>> 0;
}
