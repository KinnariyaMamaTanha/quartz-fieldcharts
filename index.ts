import type { QuartzTransformerPlugin } from "../types";
import type { Root, RootContent } from "hast";

// Quartz serializes this bootstrap once. Load D3 only near a chart.
import script from "./loader.json";
function transform(node: Root | RootContent) {
  if (!("children" in node)) return;
  const code = node.children[0];
  if (
    node.type === "element" &&
    node.tagName === "pre" &&
    code?.type === "element" &&
    String(code.properties.className).split(/[,\s]/).includes("language-chart")
  ) {
    const source = code.children
      .map((n) => (n.type === "text" ? n.value : ""))
      .join("");
    node.tagName = "div";
    node.properties = { className: ["fieldchart-slot"], dataChart: source };
    node.children = [];
  } else node.children.forEach(transform);
}
export const Fieldcharts: QuartzTransformerPlugin = () => ({
  name: "Fieldcharts",
  htmlPlugins: () => [() => transform],
  externalResources: () => ({
    js: [
      {
        loadTime: "afterDOMReady",
        spaPreserve: true,
        contentType: "inline",
        script,
      },
    ],
  }),
});
