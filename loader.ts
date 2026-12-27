function bootstrap() {
  const active = new Map<HTMLElement, { source: string; stop: () => void }>();
  let pending = false;
  const io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const el = entry.target as HTMLElement;
        io.unobserve(el);
        const path =
          (document.body.dataset.basepath || "") + "/static/fieldcharts.js";
        import(path)
          .then(({ mount }) => {
            if (!el.isConnected || el.shadowRoot) return;
            const source = el.dataset.chart ?? "";
            active.set(el, { source, stop: mount(el, source) });
          })
          .catch(() => {
            if (el.textContent !== "图表加载失败")
              el.textContent = "图表加载失败";
          });
      }
    },
    { rootMargin: "320px" },
  );
  function scan() {
    pending = false;
    for (const [el, chart] of active) {
      if (!el.isConnected || el.dataset.chart !== chart.source) {
        chart.stop();
        active.delete(el);
        if (el.isConnected && el.classList.contains("fieldchart-slot"))
          el.replaceWith(el.cloneNode(false));
      }
    }
    document.querySelectorAll(".fieldchart-slot").forEach((el) => {
      if (!el.shadowRoot) io.observe(el);
    });
  }
  function request() {
    if (!pending) {
      pending = true;
      requestAnimationFrame(scan);
    }
  }
  const observer = new MutationObserver((records) => {
    for (const r of records)
      if (
        r.type === "attributes" ||
        [...r.addedNodes, ...r.removedNodes].some(
          (n) =>
            n instanceof Element &&
            (n.matches(".fieldchart-slot") ||
              n.querySelector(".fieldchart-slot")),
        )
      ) {
        request();
        break;
      }
  });
  function start() {
    observer.disconnect();
    io.disconnect();
    request();
    observer.observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["data-chart"],
    });
  }
  document.addEventListener("nav", start);
  start();
}
bootstrap()
