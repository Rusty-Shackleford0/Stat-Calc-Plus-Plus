/* Process: Student t distribution. Owned by tInterval.
   CDF through the regularized incomplete beta function; the quantile by inverting the CDF. */
window.StatCalc2 = window.StatCalc2 || {};

window.StatCalc2.StudentT = (function () {
  var G = window.StatCalc2.GammaFunctions;

  /** P(T <= t) for df degrees of freedom. */
  function cdf(t, df) {
    var x = df / (df + t * t);
    var tail = 0.5 * G.incompleteBeta(x, df / 2, 0.5);
    return t >= 0 ? 1 - tail : tail;
  }

  /** Two sided critical value: t with central area 1 minus alpha. */
  function twoSidedCritical(alpha, df) {
    var p = 1 - alpha / 2;
    return G.invert(function (t) { return cdf(t, df); }, p, 0, 2);
  }

  return { cdf: cdf, twoSidedCritical: twoSidedCritical };
})();
