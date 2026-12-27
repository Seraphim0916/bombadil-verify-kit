import { always, next } from "@antithesishq/bombadil";
import { actions, extract, registerCustomAction } from "@antithesishq/bombadil/browser";
import * as property from "./properties.mjs";

const ui = extract(({ document: doc, errors, lastAction }) => {
  const perf = doc.defaultView!.performance;
  const resources = [...perf.getEntriesByType("navigation"), ...perf.getEntriesByType("resource")];
  return {
    count: doc.querySelector("#count")?.textContent ?? "",
    action: lastAction && typeof lastAction === "object" && "Custom" in lastAction
      ? String(lastAction.Custom.args[0]) : "",
    exceptions: errors.uncaughtExceptions.length,
    statuses: resources.map(entry => (entry as PerformanceResourceTiming).responseStatus),
  };
});

const press = registerCustomAction("press", async (doc, _win, id: string) => {
  const button = doc.querySelector<HTMLButtonElement>("#" + id);
  if (!button || button.disabled || !button.getClientRects().length) throw Error("Missing control: " + id);
  button.click();
});

export const journey = actions(() => [press("advance")]);
export const noUncaughtError = always(() => property.noUncaughtError(ui.current));
export const noHttp5xx = always(() => property.noHttp5xx(ui.current));
export const bounded = always(() => property.bounded(ui.current));
export const advances = always(() => {
  const before = ui.current;
  return next(() => property.advances(before, ui.current));
});
