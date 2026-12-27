import { parse } from "yaml";
import { select, pointer } from "d3-selection";
import { scaleLinear } from "d3-scale";
import { extent, bisector } from "d3-array";
import { axisBottom, axisLeft } from "d3-axis";
import { zoom, zoomIdentity } from "d3-zoom";
import { line } from "d3-shape";

export function decode(text) {
  const config = parse(text, { maxAliasCount: 0 });
  const {
    type = "line",
    title = "",
    x = "x",
    y = "y",
    data,
    series,
  } = config ?? {};
  if (!["line", "bar", "scatter"].includes(type))
    throw Error("type 应为 line、bar 或 scatter");
  const groups = series ?? [{ name: y, data }];
  if (!Array.isArray(groups) || !groups.length)
    throw Error("缺少 series 或 data");
  let names;
  const items = groups.map(({ name, data }, i) => {
    if (!Array.isArray(data) || !data.length)
      throw Error("每组数据需要非空 data");
    const points = data
      .map((v, j) => {
        let [a, b] = Array.isArray(v)
          ? v
          : typeof v === "number"
            ? [j, v]
            : [v?.[x], v?.[y]];
        if (typeof a === "string") {
          names ??= [];
          if (!names.includes(a)) names.push(a);
          a = names.indexOf(a);
        }
        if (!Number.isFinite(a) || !Number.isFinite(b))
          throw Error("第 " + (j + 1) + " 个点格式错误");
        return [a, b];
      })
      .sort((a, b) => a[0] - b[0]);
    return { name: String(name ?? i + 1), points };
  });
  return { type, title, x, y, names, items };
}
export function mount(host, text) {
  const doc = host.ownerDocument,
    win = doc.defaultView,
    root = host.attachShadow({ mode: "open" });
  try {
    const { type, title, x, y, names, items } = decode(text);
    root.innerHTML =
      "<style>:host{display:block;min-width:0;margin:18px 0}*{box-sizing:border-box}section{font:13px/1.55 system-ui,sans-serif;color:inherit;position:relative;border:1px solid color-mix(in srgb,currentColor 16%,transparent);padding:16px;border-radius:12px}header,nav{display:flex;gap:8px;align-items:center;flex-wrap:wrap}header{justify-content:space-between}strong{font-size:16px}button{font:inherit;cursor:pointer;color:inherit;border:1px solid transparent;background:none;padding:3px 6px;border-radius:6px}button:hover,button:focus-visible{border-color:currentColor}button[aria-pressed=false]{opacity:.45;text-decoration:line-through}svg{width:100%;display:block;overflow:visible}canvas{position:absolute;left:0;top:0;pointer-events:none}output{display:block;min-height:22px;font-variant-numeric:tabular-nums}small{opacity:.72}article{position:relative;touch-action:pan-y}i{display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:5px}</style><section><header><strong></strong><button>重置视图</button></header><nav></nav><article><canvas></canvas><svg></svg></article><output></output></section>";
    const get = (s) => root.querySelector(s),
      svg = select(get("svg")),
      canvas = get("canvas"),
      ctx = canvas.getContext("2d"),
      info = get("output");
    get("strong").textContent = title || y + " / " + x;
    const colors = [
      "#299c91",
      "#e58048",
      "#748de0",
      "#cc6092",
      "#8c9a41",
      "#b48ad2",
    ];
    const points = items.flatMap((s) => s.points),
      bar = type === "bar";
    let [a, b] = extent(points, (p) => p[0]),
      [c, d] = extent(points, (p) => p[1]);
    if (bar) {
      c = Math.min(0, c);
      d = Math.max(0, d);
    }
    const n = new Set(points.map((p) => p[0])).size;
    const pad = a === b ? 1 : bar ? ((b - a) / (n - 1)) * 0.55 : 0;
    const X = scaleLinear().domain([a - pad, b + pad]),
      Y = scaleLinear()
        .domain(c === d ? [c - 1, d + 1] : [c, d])
        .nice();
    const gx = svg.append("g"),
      gy = svg.append("g"),
      guide = svg
        .append("line")
        .attr("stroke", "currentColor")
        .attr("opacity", 0);
    const label = svg
      .append("text")
      .attr("text-anchor", "middle")
      .attr("fill", "currentColor")
      .attr("font-size", 11)
      .text(x);
    const left = 53,
      top = 14;
    let w,
      h,
      t = zoomIdentity,
      xx,
      frame;
    const hint = "拖动平移 · 滚轮缩放 · " + y;
    info.textContent = hint;
    function draw() {
      if (!w) return;
      const bottom = h - 40;
      xx = t.rescaleX(X);
      const ticks = Math.max(2, Math.floor(w / 70)),
        axis = axisBottom(xx).ticks(ticks);
      if (names)
        axis
          .tickValues(
            names
              .map((_, i) => i)
              .filter(
                (i) =>
                  xx(i) >= left &&
                  xx(i) <= w - 13 &&
                  i % Math.max(1, Math.ceil(names.length / t.k / ticks)) === 0,
              ),
          )
          .tickFormat((i) => names[i]);
      gx.attr("transform", "translate(0," + bottom + ")").call(axis);
      gy.attr("transform", "translate(" + left + ",0)").call(
        axisLeft(Y)
          .ticks(5)
          .tickSize(left - w + 13)
          .tickFormat(Y.tickFormat(5, "~s")),
      );
      gy.selectAll("line").attr("opacity", 0.14);
      svg.selectAll(".domain").attr("opacity", 0.25);
      label.attr("x", (w + left) / 2).attr("y", h - 4);
      ctx.clearRect(0, 0, w, h);
      ctx.save();
      ctx.beginPath();
      ctx.rect(left, top, w - left - 13, bottom - top);
      ctx.clip();
      const visible = items.filter((s) => !s.off);
      visible.forEach((s, i) => {
        ctx.fillStyle = ctx.strokeStyle = s.color;
        ctx.lineWidth = 2;
        const bw =
          Math.min(64, ((w - left - 13) * 0.74 * t.k) / n) / visible.length;
        if (type === "line" && s.points.length > 1) {
          ctx.beginPath();
          line()
            .x((p) => xx(p[0]))
            .y((p) => Y(p[1]))
            .context(ctx)(s.points);
          ctx.stroke();
        }
        if (type !== "line" || s.points.length < 160)
          for (const [a, b] of s.points) {
            const u = xx(a);
            if (u < left - bw || u > w + bw) continue;
            if (bar)
              ctx.fillRect(
                u + (i - visible.length / 2) * bw,
                Y(0),
                bw * 0.94,
                Y(b) - Y(0),
              );
            else {
              ctx.beginPath();
              ctx.arc(
                u,
                Y(b),
                s.points.length > 2000 ? 1.5 : 3,
                0,
                2 * Math.PI,
              );
              ctx.fill();
            }
          }
      });
      ctx.restore();
    }
    function request() {
      win.cancelAnimationFrame(frame);
      frame = win.requestAnimationFrame(draw);
    }
    items.forEach((s, i) => {
      s.color = colors[i % colors.length];
      const btn = doc.createElement("button"),
        dot = doc.createElement("i");
      dot.style.background = s.color;
      btn.append(dot, s.name);
      btn.setAttribute("aria-pressed", "true");
      btn.onclick = () => {
        s.off = !s.off;
        btn.setAttribute("aria-pressed", String(!s.off));
        request();
      };
      get("nav").append(btn);
    });
    const z = zoom()
      .scaleExtent([1, 32])
      .on("zoom", (e) => {
        t = e.transform;
        request();
      });
    svg.call(z);
    get("header button").onclick = () => svg.call(z.transform, zoomIdentity);
    const nearest = bisector((p) => p[0]).center;
    svg
      .on("pointermove", (e) => {
        if (!xx) return;
        const u = pointer(e, get("svg"))[0];
        guide
          .attr("x1", u)
          .attr("x2", u)
          .attr("y1", top)
          .attr("y2", h - 40)
          .attr("opacity", 0.36);
        info.textContent = items
          .filter((s) => !s.off)
          .map((s) => {
            const [a, b] = s.points[nearest(s.points, xx.invert(u))];
            return s.name + " (" + (names?.[a] ?? a) + ", " + b + ")";
          })
          .join("   ·   ");
      })
      .on("pointerleave", () => {
        guide.attr("opacity", 0);
        info.textContent = hint;
      });
    function layout(width) {
      w = Math.round(width);
      if (w < 110) {
        w = 0;
        return;
      }
      h = Math.round(Math.min(380, Math.max(230, 0.52 * w)));
      const r = Math.min(2, win.devicePixelRatio || 1);
      canvas.width = w * r;
      canvas.height = h * r;
      canvas.style.width = w + "px";
      canvas.style.height = h + "px";
      ctx.setTransform(r, 0, 0, r, 0, 0);
      svg.attr("viewBox", [0, 0, w, h].join(" ")).attr("height", h);
      X.range([left, w - 13]);
      Y.range([h - 40, top]);
      z.extent([
        [left, 0],
        [w - 13, h],
      ]).translateExtent([
        [left, 0],
        [w - 13, h],
      ]);
      draw();
    }
    layout(Math.max(120,get("article").clientWidth || 480));
    const resize = new win.ResizeObserver(([e]) => {
      if (Math.round(e.contentRect.width) !== w) layout(e.contentRect.width);
    });
    resize.observe(get("article"));
    // Electron can suspend the first ResizeObserver delivery for a background window.
    const initial = win.setTimeout(() => {
      if (!w) layout(get("article").clientWidth);
    }, 100);
    return () => {
      win.clearTimeout(initial);
      resize.disconnect();
      win.cancelAnimationFrame(frame);
      svg.on(".zoom", null);
    };
  } catch (error) {
    root.textContent = "Fieldcharts · " + error.message;
    return () => {};
  }
}
