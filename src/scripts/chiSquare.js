/* Process: chi-square distribution. Owned by sdInterval.
   CDF through the regularized lower incomplete gamma function; quantiles by inverting the CDF. */
window.StatCalc2 = window.StatCalc2 || {};

window.StatCalc2.ChiSquare = (function () {
  var G = window.StatCalc2.GammaFunctions;

  /** P(X <= x) for df degrees of freedom. */
  function cdf(x, df) {
    return G.lowerGamma(df / 2, x / 2);
  }

  /** The value with lower tail area p. */
  function quantile(p, df) {
    return G.invert(function (x) { return cdf(x, df); }, p, 0, Math.max(1, df));
  }

  return { cdf: cdf, quantile: quantile };
})();
