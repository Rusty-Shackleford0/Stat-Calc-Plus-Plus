/* Process: seeded random numbers. Owned by bootstrap.
   Mulberry32: a small 32 bit generator. The same seed always gives the same sequence,
   in every browser, so a bootstrap run can be repeated exactly from its seed. */
window.StatCalc2 = window.StatCalc2 || {};

window.StatCalc2.SeededRandom = (function () {
  /**
   * @param {number} seed  Integer, 1 to 10,000 in StatCalc2.
   * @returns {{ next: function(): number, index: function(number): number }}
   *   next gives a float in [0, 1). index(n) gives an integer in [0, n).
   */
  function create(seed) {
    var state = seed >>> 0;
    function next() {
      state = (state + 0x6D2B79F5) >>> 0;
      var t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    function index(n) {
      return Math.floor(next() * n);
    }
    return { next: next, index: index };
  }

  return { create: create };
})();
