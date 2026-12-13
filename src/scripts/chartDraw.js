/* Process: chart drawing. Turns one ChartSpec into an inline SVG (or a text block for the
   stem and leaf display). Colors come only from theme tokens (series 1 to 8, grid, axis,
   diverging pair), so light, dark and print all follow the theme. Every mark carries a
   data-tip, and one shared tooltip (#vizTip) shows it on hover. */
window.StatCalc2 = window.StatCalc2 || {};

window.StatCalc2.ChartDraw = (function () {
  var M = { l: 52, r: 14, t: 12, b: 34 };

  function esc(t) { return String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
  function num(v) { return window.StatCalc2.TraceValueFormat.formatProse(v); }
  function pct(v) { return window.StatCalc2.TraceValueFormat.formatPercent(v); }
  function short(t, n) { t = String(t); return t.length > n ? t.slice(0, n - 1) + "." : t; }
  function seriesVar(i) { return "var(--series-" + ((i % 8) + 1) + ")"; }

  function linear(d0, d1, r0, r1) {
    if (d1 === d0) { d0 -= 1; d1 += 1; }
    var f = function (v) { return r0 + (v - d0) / (d1 - d0) * (r1 - r0); };
    f.d0 = d0; f.d1 = d1;
    return f;
  }

  /** Round tick values covering [min, max]. */
  function ticks(min, max, count) {
    if (max === min) { min -= 1; max += 1; }
    var raw = (max - min) / (count || 5);
    var mag = Math.pow(10, Math.floor(Math.log10(raw)));
    var step = [1, 2, 2.5, 5, 10].map(function (m) { return m * mag; }).filter(function (s) { return s >= raw; })[0];
    var out = [];
    for (var v = Math.ceil(min / step) * step; v <= max + step * 1e-9; v += step) out.push(Math.abs(v) < step * 1e-9 ? 0 : v);
    return out;
  }

  function frame(w, h) { return { w: w, h: h, x0: M.l, x1: w - M.r, y0: h - M.b, y1: M.t }; }

  function axes(f, xs, ys, opt) {
    opt = opt || {};
    var out = "";
    if (ys) ticks(ys.d0, ys.d1, 4).forEach(function (v) {
      var y = ys(v);
      out += '<line class="viz-grid" x1="' + f.x0 + '" x2="' + f.x1 + '" y1="' + y + '" y2="' + y + '"/>';
      out += '<text class="viz-tick" x="' + (f.x0 - 6) + '" y="' + (y + 4) + '" text-anchor="end">' + (opt.yPercent ? pct(v) : num(v)) + "</text>";
    });
    out += '<line class="viz-axis" x1="' + f.x0 + '" x2="' + f.x1 + '" y1="' + f.y0 + '" y2="' + f.y0 + '"/>';
    if (xs) ticks(xs.d0, xs.d1, opt.xCount || 5).forEach(function (v) {
      var x = xs(v);
      if (x < f.x0 - 1 || x > f.x1 + 1) return;
      out += '<text class="viz-tick" x="' + x + '" y="' + (f.y0 + 16) + '" text-anchor="middle">' + (opt.xPercent ? pct(v) : num(v)) + "</text>";
    });
    if (opt.xLabel) out += '<text class="viz-label" x="' + ((f.x0 + f.x1) / 2) + '" y="' + (f.h - 2) + '" text-anchor="middle">' + esc(opt.xLabel) + "</text>";
    return out;
  }

  function svg(f, body, label) {
    return '<svg viewBox="0 0 ' + f.w + " " + f.h + '" role="img" aria-label="' + esc(label) + '">' + body + "</svg>";
  }

  function pad(lo, hi, share) { var d = (hi - lo) || Math.abs(hi) || 1; return [lo - d * share, hi + d * share]; }

  /* Quantitative charts */

  function histogram(s, wide) {
    var d = s.data, f = frame(wide ? 800 : 400, 220), n = d.counts.length;
    var top = Math.max.apply(null, d.counts.concat(d.normalCurve.map(function (p) { return p.y; })));
    var xs = linear(d.edges[0], d.edges[n], f.x0, f.x1), ys = linear(0, top * 1.08, f.y0, f.y1);
    var body = axes(f, xs, ys);
    d.counts.forEach(function (c, i) {
      var x = xs(d.edges[i]) + 1, w = Math.max(1, xs(d.edges[i + 1]) - xs(d.edges[i]) - 2);
      body += '<rect class="viz-mark" x="' + x + '" y="' + ys(c) + '" width="' + w + '" height="' + (f.y0 - ys(c)) + '" rx="2" data-tip="' + esc(num(d.edges[i]) + " to " + num(d.edges[i + 1]) + ": " + c + " values") + '"/>';
    });
    if (d.normalCurve.length) body += '<path class="viz-line-alt" d="' + d.normalCurve.map(function (p, i) { return (i ? "L" : "M") + xs(p.x) + " " + ys(p.y); }).join(" ") + '"/>';
    return svg(f, body, s.title);
  }

  function boxRow(g, xs, y, h, tipName) {
    var out = "";
    var tip = esc((tipName ? tipName + ": " : "") + "median " + num(g.median) + ", Q1 " + num(g.q1) + ", Q3 " + num(g.q3) + ", whiskers " + num(g.whiskerLow) + " to " + num(g.whiskerHigh));
    out += '<line class="viz-whisker" x1="' + xs(g.whiskerLow) + '" x2="' + xs(g.q1) + '" y1="' + y + '" y2="' + y + '"/>';
    out += '<line class="viz-whisker" x1="' + xs(g.q3) + '" x2="' + xs(g.whiskerHigh) + '" y1="' + y + '" y2="' + y + '"/>';
    out += '<line class="viz-whisker" x1="' + xs(g.whiskerLow) + '" x2="' + xs(g.whiskerLow) + '" y1="' + (y - h / 4) + '" y2="' + (y + h / 4) + '"/>';
    out += '<line class="viz-whisker" x1="' + xs(g.whiskerHigh) + '" x2="' + xs(g.whiskerHigh) + '" y1="' + (y - h / 4) + '" y2="' + (y + h / 4) + '"/>';
    out += '<rect class="viz-mark" x="' + xs(g.q1) + '" y="' + (y - h / 2) + '" width="' + Math.max(2, xs(g.q3) - xs(g.q1)) + '" height="' + h + '" rx="4" data-tip="' + tip + '"/>';
    out += '<line stroke="var(--surface)" stroke-width="2.5" x1="' + xs(g.median) + '" x2="' + xs(g.median) + '" y1="' + (y - h / 2) + '" y2="' + (y + h / 2) + '"/>';
    g.outliers.forEach(function (o) { out += '<circle class="viz-dot-alt" cx="' + xs(o) + '" cy="' + y + '" r="5" data-tip="' + esc("outlier " + num(o)) + '"/>'; });
    return out;
  }

  function box(s, wide) {
    var d = s.data, f = frame(wide ? 800 : 400, 140);
    var r = pad(d.min, d.max, 0.04), xs = linear(r[0], r[1], f.x0, f.x1);
    return svg(f, axes(f, xs, null) + boxRow(d, xs, (f.y0 + f.y1) / 2, 40), s.title);
  }

  function dot(s, wide) {
    var d = s.data, f = frame(wide ? 800 : 400, 150);
    var lo = Math.min.apply(null, d.values), hi = Math.max.apply(null, d.values), r = pad(lo, hi, 0.04);
    var xs = linear(r[0], r[1], f.x0, f.x1), body = axes(f, xs, null);
    d.values.forEach(function (v, i) {
      body += '<circle class="viz-dot" style="fill-opacity:0.7" cx="' + xs(v) + '" cy="' + (f.y1 + 8 + d.lane[i] * (f.y0 - f.y1 - 16)) + '" r="4" data-tip="' + esc(num(v)) + '"/>';
    });
    return svg(f, body, s.title);
  }

  function linePath(points, xs, ys, kx, ky) {
    return points.map(function (p, i) { return (i ? "L" : "M") + xs(p[kx]) + " " + ys(p[ky]); }).join(" ");
  }

  function density(s, wide) {
    var d = s.data, f = frame(wide ? 800 : 400, 220), pts = d.points;
    var xs = linear(pts[0].x, pts[pts.length - 1].x, f.x0, f.x1);
    var ys = linear(0, Math.max.apply(null, pts.map(function (p) { return p.y; })) * 1.08, f.y0, f.y1);
    var body = axes(f, xs, ys) + '<path class="viz-line" d="' + linePath(pts, xs, ys, "x", "y") + '"/>';
    var step = Math.max(1, Math.floor(pts.length / 40));
    for (var i = 0; i < pts.length; i += step) {
      body += '<rect class="viz-hit" x="' + (xs(pts[i].x) - 5) + '" y="' + f.y1 + '" width="10" height="' + (f.y0 - f.y1) + '" data-tip="' + esc("at " + num(pts[i].x) + ": density " + num(pts[i].y)) + '"/>';
    }
    return svg(f, body, s.title);
  }

  function qq(s, wide) {
    var d = s.data, f = frame(wide ? 800 : 400, 230), pts = d.points;
    var tx = pts.map(function (p) { return p.theoretical; }), ob = pts.map(function (p) { return p.observed; });
    var xr = pad(Math.min.apply(null, tx), Math.max.apply(null, tx), 0.05), yr = pad(Math.min.apply(null, ob), Math.max.apply(null, ob), 0.05);
    var xs = linear(xr[0], xr[1], f.x0, f.x1), ys = linear(yr[0], yr[1], f.y0, f.y1);
    var body = axes(f, xs, ys, { xLabel: "normal quantile (z)" });
    var ln = d.line;
    body += '<clipPath id="clip_' + s.id + '"><rect x="' + f.x0 + '" y="' + f.y1 + '" width="' + (f.x1 - f.x0) + '" height="' + (f.y0 - f.y1) + '"/></clipPath>';
    body += '<line class="viz-ref" clip-path="url(#clip_' + s.id + ')" x1="' + xs(xr[0]) + '" y1="' + ys(ln.intercept + ln.slope * xr[0]) + '" x2="' + xs(xr[1]) + '" y2="' + ys(ln.intercept + ln.slope * xr[1]) + '"/>';
    pts.forEach(function (p) { body += '<circle class="viz-dot" cx="' + xs(p.theoretical) + '" cy="' + ys(p.observed) + '" r="3.5" data-tip="' + esc("z " + num(p.theoretical) + ", value " + num(p.observed)) + '"/>'; });
    return svg(f, body, s.title);
  }

  function ecdf(s, wide) {
    var d = s.data, f = frame(wide ? 800 : 400, 220), st = d.steps;
    var r = pad(st[0].x, st[st.length - 1].x, 0.03), xs = linear(r[0], r[1], f.x0, f.x1), ys = linear(0, 1, f.y0, f.y1);
    var path = "M" + xs(r[0]) + " " + ys(0);
    st.forEach(function (p) { path += " H" + xs(p.x) + " V" + ys(p.p); });
    path += " H" + xs(r[1]);
    var body = axes(f, xs, ys, { yPercent: true }) + '<path class="viz-line" d="' + path + '"/>';
    var every = Math.max(1, Math.floor(st.length / 60));
    for (var i = 0; i < st.length; i += every) body += '<circle class="viz-hit" cx="' + xs(st[i].x) + '" cy="' + ys(st[i].p) + '" r="7" data-tip="' + esc(pct(st[i].p) + " at or below " + num(st[i].x)) + '"/>';
    return svg(f, body, s.title);
  }

  function run(s, wide) {
    var d = s.data, f = frame(wide ? 800 : 400, 220), pts = d.points;
    var vals = pts.map(function (p) { return p.value; }), yr = pad(Math.min.apply(null, vals), Math.max.apply(null, vals), 0.06);
    var xs = linear(pts[0].row, pts[pts.length - 1].row, f.x0, f.x1), ys = linear(yr[0], yr[1], f.y0, f.y1);
    var body = axes(f, xs, ys, { xLabel: "row" });
    body += '<line class="viz-ref" x1="' + f.x0 + '" x2="' + f.x1 + '" y1="' + ys(d.median) + '" y2="' + ys(d.median) + '"/>';
    body += '<path class="viz-line" d="' + linePath(pts, xs, ys, "row", "value") + '"/>';
    if (pts.length <= 300) pts.forEach(function (p) { body += '<circle class="viz-dot" cx="' + xs(p.row) + '" cy="' + ys(p.value) + '" r="3.5" data-tip="' + esc("row " + p.row + ": " + num(p.value)) + '"/>'; });
    return svg(f, body, s.title);
  }

  function stem(s) {
    var width = Math.max.apply(null, s.data.lines.map(function (l) { return String(l.stem).length; }));
    var text = s.data.lines.map(function (l) { var st = String(l.stem); return new Array(width - st.length + 1).join(" ") + st + " | " + l.leaves; }).join("\n");
    return '<pre class="stem">' + esc(text) + "</pre>";
  }

  function bootstrap(s, wide) {
    var d = s.data, f = frame(wide ? 800 : 400, 220), n = d.counts.length;
    var xs = linear(d.edges[0], d.edges[n], f.x0, f.x1), ys = linear(0, Math.max.apply(null, d.counts) * 1.08, f.y0, f.y1);
    var body = axes(f, xs, ys);
    d.counts.forEach(function (c, i) {
      var x = xs(d.edges[i]) + 1, w = Math.max(1, xs(d.edges[i + 1]) - xs(d.edges[i]) - 2);
      body += '<rect class="viz-mark" x="' + x + '" y="' + ys(c) + '" width="' + w + '" height="' + (f.y0 - ys(c)) + '" rx="2" data-tip="' + esc(num(d.edges[i]) + " to " + num(d.edges[i + 1]) + ": " + c + " resamples") + '"/>';
    });
    [d.lower, d.upper].forEach(function (v, i) {
      body += '<line class="viz-line-alt" style="stroke-dasharray:5 4" x1="' + xs(v) + '" x2="' + xs(v) + '" y1="' + f.y1 + '" y2="' + f.y0 + '"/>';
      body += '<text class="viz-value" x="' + xs(v) + '" y="' + (f.y1 + 10) + '" text-anchor="' + (i ? "start" : "end") + '" dx="' + (i ? 4 : -4) + '">' + num(v) + "</text>";
    });
    return svg(f, body, s.title);
  }

  /* Interval chart, used by both column kinds */

  function interval(s) {
    var d = s.data, rowH = 30, w = 800, labelW = 170;
    var f = { w: w, h: d.rows.length * rowH + 44, x0: labelW, x1: w - M.r, y0: d.rows.length * rowH + 14, y1: 8 };
    var r = d.percent ? [0, 1] : pad(d.scaleMin, d.scaleMax, 0.05);
    var xs = linear(r[0], r[1], f.x0, f.x1);
    var show = d.percent ? pct : num;
    var body = "";
    ticks(r[0], r[1], 6).forEach(function (v) {
      body += '<line class="viz-grid" x1="' + xs(v) + '" x2="' + xs(v) + '" y1="' + f.y1 + '" y2="' + f.y0 + '"/>';
      body += '<text class="viz-tick" x="' + xs(v) + '" y="' + (f.y0 + 16) + '" text-anchor="middle">' + show(v) + "</text>";
    });
    d.rows.forEach(function (row, i) {
      var y = f.y1 + i * rowH + rowH / 2;
      var cls = row.isBootstrap ? "viz-line-alt" : "viz-line";
      body += '<text class="viz-value" x="0" y="' + (y - 2) + '">' + esc(short(row.label, 18)) + "</text>";
      body += '<text class="viz-tick" x="0" y="' + (y + 11) + '">' + esc(row.method) + "</text>";
      body += '<line class="' + cls + '" style="stroke-width:4" x1="' + xs(row.lower) + '" x2="' + xs(row.upper) + '" y1="' + y + '" y2="' + y + '" data-tip="' + esc(row.label + ", " + row.method + ": " + show(row.lower) + " to " + show(row.upper)) + '"/>';
      body += '<circle class="' + (row.isBootstrap ? "viz-dot-alt" : "viz-dot") + '" cx="' + xs(row.estimate) + '" cy="' + y + '" r="5" data-tip="' + esc("estimate " + show(row.estimate)) + '"/>';
    });
    return svg(f, body, s.title);
  }

  /* Qualitative charts */

  function bar(s, wide) {
    var d = s.data, f = frame(wide ? 800 : 400, 230), n = d.bars.length;
    var top = Math.max.apply(null, d.bars.map(function (b) { return b.upper; }));
    var ys = linear(0, Math.min(1, top * 1.1), f.y0, f.y1), band = (f.x1 - f.x0) / n;
    var body = axes(f, null, ys, { yPercent: true });
    d.bars.forEach(function (b, i) {
      var x = f.x0 + i * band + band * 0.18, w = band * 0.64, cx = x + w / 2;
      body += '<rect class="viz-mark" x="' + x + '" y="' + ys(b.share) + '" width="' + w + '" height="' + (f.y0 - ys(b.share)) + '" rx="3" data-tip="' + esc(b.category + ": " + b.count + " (" + pct(b.share) + "), interval " + pct(b.lower) + " to " + pct(b.upper)) + '"/>';
      body += '<line class="viz-whisker" x1="' + cx + '" x2="' + cx + '" y1="' + ys(b.lower) + '" y2="' + ys(b.upper) + '"/>';
      body += '<line class="viz-whisker" x1="' + (cx - 5) + '" x2="' + (cx + 5) + '" y1="' + ys(b.upper) + '" y2="' + ys(b.upper) + '"/>';
      body += '<line class="viz-whisker" x1="' + (cx - 5) + '" x2="' + (cx + 5) + '" y1="' + ys(b.lower) + '" y2="' + ys(b.lower) + '"/>';
      body += '<text class="viz-tick" x="' + cx + '" y="' + (f.y0 + 16) + '" text-anchor="middle">' + esc(short(b.category, Math.max(4, Math.floor(band / 7)))) + "</text>";
    });
    return svg(f, body, s.title);
  }

  function pareto(s, wide) {
    var d = s.data, f = frame(wide ? 800 : 400, 230), n = d.bars.length;
    var ys = linear(0, 1, f.y0, f.y1), band = (f.x1 - f.x0) / n;
    var body = axes(f, null, ys, { yPercent: true }), line = [];
    d.bars.forEach(function (b, i) {
      var x = f.x0 + i * band + band * 0.15, w = band * 0.7, cx = x + w / 2;
      body += '<rect class="viz-mark" x="' + x + '" y="' + ys(b.share) + '" width="' + w + '" height="' + (f.y0 - ys(b.share)) + '" rx="3" data-tip="' + esc(b.category + ": " + pct(b.share)) + '"/>';
      body += '<text class="viz-tick" x="' + cx + '" y="' + (f.y0 + 16) + '" text-anchor="middle">' + esc(short(b.category, Math.max(4, Math.floor(band / 7)))) + "</text>";
      line.push([cx, ys(b.cumulative), b]);
    });
    body += '<path class="viz-line-alt" d="' + line.map(function (p, i) { return (i ? "L" : "M") + p[0] + " " + p[1]; }).join(" ") + '"/>';
    line.forEach(function (p) { body += '<circle class="viz-dot-alt" cx="' + p[0] + '" cy="' + p[1] + '" r="4.5" data-tip="' + esc("running total through " + p[2].category + ": " + pct(p[2].cumulative)) + '"/>'; });
    return svg(f, body, s.title);
  }

  function pie(s) {
    var f = { w: 400, h: 230 }, cx = 200, cy = 115, r = 95, body = "";
    s.data.slices.forEach(function (sl, i) {
      var a0 = sl.startAngle - Math.PI / 2, a1 = sl.endAngle - Math.PI / 2;
      var tip = esc(sl.category + ": " + pct(sl.share));
      if (sl.share >= 0.9999) { body += '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" style="fill:' + seriesVar(i) + '" data-tip="' + tip + '"/>'; return; }
      var large = sl.endAngle - sl.startAngle > Math.PI ? 1 : 0;
      body += '<path d="M' + cx + " " + cy + " L" + (cx + r * Math.cos(a0)) + " " + (cy + r * Math.sin(a0)) + " A" + r + " " + r + " 0 " + large + " 1 " +
        (cx + r * Math.cos(a1)) + " " + (cy + r * Math.sin(a1)) + ' Z" style="fill:' + seriesVar(i) + ';stroke:var(--surface);stroke-width:2" data-tip="' + tip + '"/>';
      if (sl.share >= 0.06) {
        var mid = (a0 + a1) / 2;
        body += '<text class="viz-value" x="' + (cx + (r + 16) * Math.cos(mid)) + '" y="' + (cy + (r + 16) * Math.sin(mid) + 4) + '" text-anchor="' + (Math.cos(mid) >= 0 ? "start" : "end") + '">' + pct(sl.share) + "</text>";
      }
    });
    return svg(f, body, s.title);
  }

  function stacked100(s, wide) {
    var f = frame(wide ? 800 : 400, 110), xs = linear(0, 1, f.x0 - 40, f.x1), y = 24, h = 44, body = "";
    s.data.segments.forEach(function (g, i) {
      var x = xs(g.start) + (i ? 1 : 0), w = Math.max(1, xs(g.start + g.share) - xs(g.start) - (i ? 2 : 0));
      body += '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="3" style="fill:' + seriesVar(i) + '" data-tip="' + esc(g.category + ": " + pct(g.share)) + '"/>';
      if (w > 46) body += '<text x="' + (x + w / 2) + '" y="' + (y + h / 2 + 4) + '" text-anchor="middle" style="fill:' + (i === 3 ? "#0b0b0b" : "#ffffff") + ';font-size:12px;font-weight:600">' + pct(g.share) + "</text>";
    });
    [0, 0.25, 0.5, 0.75, 1].forEach(function (v) { body += '<text class="viz-tick" x="' + xs(v) + '" y="' + (y + h + 18) + '" text-anchor="middle">' + pct(v) + "</text>"; });
    return svg(f, body, s.title);
  }

  /* Pair charts */

  function scatter(s, wide) {
    var d = s.data, f = frame(wide ? 800 : 400, 240), pts = d.points;
    var xv = pts.map(function (p) { return p.x; }), yv = pts.map(function (p) { return p.y; });
    var xr = pad(Math.min.apply(null, xv), Math.max.apply(null, xv), 0.05), yr = pad(Math.min.apply(null, yv), Math.max.apply(null, yv), 0.05);
    var xs = linear(xr[0], xr[1], f.x0, f.x1), ys = linear(yr[0], yr[1], f.y0, f.y1);
    var body = axes(f, xs, ys, { xLabel: d.xName });
    pts.forEach(function (p) { body += '<circle class="viz-dot" style="fill-opacity:0.75" cx="' + xs(p.x) + '" cy="' + ys(p.y) + '" r="4" data-tip="' + esc(d.xName + " " + num(p.x) + ", " + d.yName + " " + num(p.y)) + '"/>'; });
    if (d.fit) {
      var a = d.fit.intercept + d.fit.slope * xr[0], b = d.fit.intercept + d.fit.slope * xr[1];
      body += '<clipPath id="clip_' + s.id + '"><rect x="' + f.x0 + '" y="' + f.y1 + '" width="' + (f.x1 - f.x0) + '" height="' + (f.y0 - f.y1) + '"/></clipPath>';
      body += '<line class="viz-line-alt" clip-path="url(#clip_' + s.id + ')" x1="' + xs(xr[0]) + '" y1="' + ys(a) + '" x2="' + xs(xr[1]) + '" y2="' + ys(b) + '"/>';
    }
    return svg(f, body, s.title);
  }

  function heatmap(s) {
    var d = s.data, n = d.names.length, labelW = 140, cell = Math.min(80, (800 - labelW) / n);
    var f = { w: labelW + cell * n + 10, h: 30 + cell * n }, body = "";
    d.names.forEach(function (nm, i) {
      body += '<text class="viz-tick" x="' + (labelW + cell * i + cell / 2) + '" y="18" text-anchor="middle">' + esc(short(nm, Math.floor(cell / 7))) + "</text>";
      body += '<text class="viz-value" x="' + (labelW - 8) + '" y="' + (30 + cell * i + cell / 2 + 4) + '" text-anchor="end">' + esc(short(nm, 18)) + "</text>";
      d.matrix[i].forEach(function (r, j) {
        var fill = r === null ? "var(--bar-track)" : "color-mix(in oklab, " + (r >= 0 ? "var(--div-pos)" : "var(--div-neg)") + " " + Math.round(Math.abs(r) * 100) + "%, var(--div-mid))";
        var x = labelW + cell * j, y = 30 + cell * i;
        body += '<rect x="' + (x + 1) + '" y="' + (y + 1) + '" width="' + (cell - 2) + '" height="' + (cell - 2) + '" rx="4" style="fill:' + fill + '" data-tip="' + esc(nm + " with " + d.names[j] + ": r = " + (r === null ? "not defined" : num(r))) + '"/>';
        body += '<text x="' + (x + cell / 2) + '" y="' + (y + cell / 2 + 4) + '" text-anchor="middle" style="font-size:12px;font-weight:600;fill:' + (r !== null && Math.abs(r) > 0.55 ? "#ffffff" : "var(--text)") + '">' + (r === null ? "" : num(Math.round(r * 100) / 100)) + "</text>";
      });
    });
    return svg(f, body, s.title);
  }

  function groupBox(s) {
    var d = s.data, rowH = 40, labelW = 150, f = { w: 800, h: d.groups.length * rowH + 44, x0: labelW, x1: 800 - M.r, y0: d.groups.length * rowH + 10, y1: 6 };
    var lo = Math.min.apply(null, d.groups.map(function (g) { return g.min; })), hi = Math.max.apply(null, d.groups.map(function (g) { return g.max; }));
    var r = pad(lo, hi, 0.04), xs = linear(r[0], r[1], f.x0, f.x1), body = "";
    ticks(r[0], r[1], 6).forEach(function (v) {
      body += '<line class="viz-grid" x1="' + xs(v) + '" x2="' + xs(v) + '" y1="' + f.y1 + '" y2="' + f.y0 + '"/>';
      body += '<text class="viz-tick" x="' + xs(v) + '" y="' + (f.y0 + 16) + '" text-anchor="middle">' + num(v) + "</text>";
    });
    d.groups.forEach(function (g, i) {
      var y = f.y1 + i * rowH + rowH / 2;
      body += '<text class="viz-value" x="0" y="' + (y + 4) + '">' + esc(short(g.category, 16)) + ' <tspan class="viz-tick">n ' + g.n + "</tspan></text>";
      body += boxRow(g, xs, y, 22, g.category);
    });
    return svg(f, body, s.title);
  }

  function crossBar(s) {
    var d = s.data, rowH = 34, labelW = 150, f = { w: 800, h: d.rowCategories.length * rowH + 30 };
    var xs = linear(0, 1, labelW, 800 - M.r), body = "";
    d.rowCategories.forEach(function (rc, i) {
      var y = 4 + i * rowH, start = 0;
      body += '<text class="viz-value" x="0" y="' + (y + 19) + '">' + esc(short(rc, 18)) + "</text>";
      d.rowShares[i].forEach(function (sh, j) {
        if (sh <= 0) return;
        var x = xs(start) + 1, w = Math.max(1, xs(start + sh) - xs(start) - 2);
        body += '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + (rowH - 8) + '" rx="3" style="fill:' + seriesVar(j) + '" data-tip="' + esc(rc + ", " + d.colCategories[j] + ": " + d.counts[i][j] + " (" + pct(sh) + " of " + rc + ")") + '"/>';
        if (w > 44) body += '<text x="' + (x + w / 2) + '" y="' + (y + 18) + '" text-anchor="middle" style="fill:' + (j === 3 ? "#0b0b0b" : "#ffffff") + ';font-size:11px;font-weight:600">' + pct(sh) + "</text>";
        start += sh;
      });
    });
    [0, 0.5, 1].forEach(function (v) { body += '<text class="viz-tick" x="' + xs(v) + '" y="' + (f.h - 6) + '" text-anchor="middle">' + pct(v) + "</text>"; });
    return svg(f, body, s.title);
  }

  var drawers = {
    histogram: histogram, box: box, dot: dot, density: density, qq: qq, ecdf: ecdf, run: run, stem: stem, bootstrap: bootstrap,
    interval: interval, bar: bar, pareto: pareto, pie: pie, stacked100: stacked100,
    scatter: scatter, heatmap: heatmap, groupBox: groupBox, crossBar: crossBar
  };

  /**
   * @param {import("../contracts/chartSpec.js").ChartSpec} spec
   * @returns {string}  SVG or text markup for the chart card's plot slot.
   */
  function draw(spec) {
    return drawers[spec.type](spec, spec.wide);
  }

  /** Legend colors for a spec's series: categorical slots in order. Pies, 100% bars and stacked bars by group color by category. */
  function seriesColor(i) { return seriesVar(i); }

  /** Install the one shared tooltip. Safe to call more than once. */
  var installed = false;
  function installTooltip(tip) {
    if (installed) return;
    installed = true;
    document.addEventListener("mousemove", function (e) {
      var target = e.target.closest ? e.target.closest("[data-tip]") : null;
      if (!target || !target.closest(".chart")) { tip.classList.remove("show"); return; }
      tip.textContent = target.getAttribute("data-tip");
      var x = e.clientX + 14, y = e.clientY + 14;
      if (x + tip.offsetWidth > window.innerWidth - 8) x = e.clientX - tip.offsetWidth - 14;
      if (y + tip.offsetHeight > window.innerHeight - 8) y = e.clientY - tip.offsetHeight - 14;
      tip.style.left = x + "px";
      tip.style.top = y + "px";
      tip.classList.add("show");
    });
  }

  return { draw: draw, seriesColor: seriesColor, installTooltip: installTooltip };
})();
