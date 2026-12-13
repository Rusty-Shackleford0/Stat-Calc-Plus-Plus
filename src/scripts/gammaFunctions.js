/* Process: gamma family functions. Shared by studentT, chiSquare and medianInterval.
   Log gamma (Lanczos, g = 7), the regularized incomplete beta function (continued fraction),
   and the regularized lower incomplete gamma function (series and continued fraction).
   These are the standard routines from Numerical Recipes, accurate to about 1e-14. */
window.StatCalc2 = window.StatCalc2 || {};

window.StatCalc2.GammaFunctions = (function () {
  var LANCZOS = [0.99999999999980993, 676.5203681218851, -1259.1392167224028,
    771.32342877765313, -176.61502916214059, 12.507343278686905,
    -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
  var EPS = 1e-15;
  var TINY = 1e-300;
  var MAX_ITER = 500;

  /** Natural log of the gamma function, x > 0. */
  function logGamma(x) {
    if (x < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * x)) - logGamma(1 - x);
    x -= 1;
    var a = LANCZOS[0];
    var t = x + 7.5;
    for (var i = 1; i < 9; i++) a += LANCZOS[i] / (x + i);
    return 0.5 * Math.log(2 * Math.PI) + (x + 0.5) * Math.log(t) - t + Math.log(a);
  }

  /** Continued fraction for the incomplete beta function (modified Lentz). */
  function betaFraction(a, b, x) {
    var qab = a + b, qap = a + 1, qam = a - 1;
    var c = 1, d = 1 - qab * x / qap;
    if (Math.abs(d) < TINY) d = TINY;
    d = 1 / d;
    var h = d;
    for (var m = 1; m <= MAX_ITER; m++) {
      var m2 = 2 * m;
      var aa = m * (b - m) * x / ((qam + m2) * (a + m2));
      d = 1 + aa * d; if (Math.abs(d) < TINY) d = TINY;
      c = 1 + aa / c; if (Math.abs(c) < TINY) c = TINY;
      d = 1 / d; h *= d * c;
      aa = -(a + m) * (qab + m) * x / ((a + m2) * (qap + m2));
      d = 1 + aa * d; if (Math.abs(d) < TINY) d = TINY;
      c = 1 + aa / c; if (Math.abs(c) < TINY) c = TINY;
      d = 1 / d;
      var del = d * c;
      h *= del;
      if (Math.abs(del - 1) < EPS) break;
    }
    return h;
  }

  /** Regularized incomplete beta I_x(a, b), 0 <= x <= 1. */
  function incompleteBeta(x, a, b) {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    var front = Math.exp(logGamma(a + b) - logGamma(a) - logGamma(b) + a * Math.log(x) + b * Math.log(1 - x));
    if (x < (a + 1) / (a + b + 2)) return front * betaFraction(a, b, x) / a;
    return 1 - front * betaFraction(b, a, 1 - x) / b;
  }

  /** Regularized lower incomplete gamma P(a, x), x >= 0. */
  function lowerGamma(a, x) {
    if (x <= 0) return 0;
    var gln = logGamma(a);
    if (x < a + 1) {
      var ap = a, sum = 1 / a, del = sum;
      for (var n = 1; n <= MAX_ITER; n++) {
        ap += 1; del *= x / ap; sum += del;
        if (Math.abs(del) < Math.abs(sum) * EPS) break;
      }
      return sum * Math.exp(-x + a * Math.log(x) - gln);
    }
    var b = x + 1 - a, c = 1 / TINY, d = 1 / b, h = d;
    for (var i = 1; i <= MAX_ITER; i++) {
      var an = -i * (i - a);
      b += 2;
      d = an * d + b; if (Math.abs(d) < TINY) d = TINY;
      c = b + an / c; if (Math.abs(c) < TINY) c = TINY;
      d = 1 / d;
      var del2 = d * c;
      h *= del2;
      if (Math.abs(del2 - 1) < EPS) break;
    }
    return 1 - Math.exp(-x + a * Math.log(x) - gln) * h;
  }

  /**
   * Find x with cdf(x) = p for an increasing cdf on [low, infinity), by bracketing then bisection.
   * Shared by studentT and chiSquare so both invert their CDF the same way.
   */
  function invert(cdf, p, low, start) {
    var hi = start;
    while (cdf(hi) < p) { low = hi; hi *= 2; }
    for (var i = 0; i < 200; i++) {
      var mid = (low + hi) / 2;
      if (cdf(mid) < p) low = mid; else hi = mid;
      if (hi - low <= 1e-13 * Math.max(1, hi)) break;
    }
    return (low + hi) / 2;
  }

  return { logGamma: logGamma, incompleteBeta: incompleteBeta, lowerGamma: lowerGamma, invert: invert };
})();
