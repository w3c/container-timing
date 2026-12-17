// Draws Container Timing entries on top of the page:
// - "root": the container root, labelled with its size, the time of its
//   first contentful paint, and whether it has a largest contentful paint yet.
// - "new": the element that added the most new area in the update.
// - "LCP": the container's largest contentful paint so far.
// The boxes of an entry fade out after a few seconds; a newer entry of the same
// container replaces its root and LCP boxes straight away.
// Each container root gets its own colour. The boxes are the elements'
// bounding boxes, not the areas that were actually painted.
//
// Entries with the origin trial shape (lastPaintedElement, firstRenderTime and
// no largestContentfulPaint), still exposed by some engines, are drawn too: the
// "new" box is then the last painted element, and there is no LCP box. A notice
// at the bottom of the page says so.

interface ContentfulPaintLike {
  readonly startTime: number;
  readonly size: number;
  readonly element: Element | null;
}

export interface ContainerTimingEntry extends PerformanceEntry {
  readonly identifier: string;
  readonly rootElement: Element | null;
  readonly size: number;
  readonly firstContentfulPaint?: PerformanceEntry;
  readonly largestNewElementPaint?: ContentfulPaintLike;
  readonly largestContentfulPaint?: ContentfulPaintLike | null;
  // Origin trial shape.
  readonly firstRenderTime?: number;
  readonly lastPaintedElement?: Element | null;
}

type Kind = "root" | "new" | "lcp";
// A container is its root element, or its identifier once the root is gone.
type ContainerKey = Element | string;

const BOX_LIFETIME_MS = 3000;
const LABEL_HEIGHT_PX = 18;

let originTrialNoticeShown = false;

const containerIndex = new Map<ContainerKey, number>();
const rootBoxes = new Map<ContainerKey, HTMLElement>();
const lcpBoxes = new Map<ContainerKey, HTMLElement>();

function indexOf(key: ContainerKey): number {
  let index = containerIndex.get(key);
  if (index === undefined) {
    index = containerIndex.size;
    containerIndex.set(key, index);
  }
  return index;
}

function colorOf(index: number): string {
  // Spread the hues so that consecutive containers look different.
  return `hsl(${(index * 137 + 120) % 360} 80% 33%)`;
}

function drawBox(
  kind: Kind,
  key: ContainerKey,
  element: Element,
  text: string,
): HTMLElement {
  const rect = element.getBoundingClientRect();
  const top = rect.top + window.scrollY;
  const box = document.createElement("div");
  // Keep the overlays out of the measurements.
  box.setAttribute("containertimingignore", "");
  box.classList.add("ct-box", `ct-${kind}`);
  box.style.left = `${rect.left + window.scrollX}px`;
  box.style.top = `${top}px`;
  box.style.width = `${rect.width}px`;
  box.style.height = `${rect.height}px`;
  box.style.setProperty("--ct-color", colorOf(indexOf(key)));

  const label = document.createElement("span");
  label.classList.add("ct-label");
  label.textContent = text;
  // LCP labels go above the element, the others below it. An LCP label that
  // would be off the page goes inside instead.
  const above = kind === "lcp" && top >= LABEL_HEIGHT_PX;
  if (above) {
    label.style.top = `${-LABEL_HEIGHT_PX}px`;
  } else {
    label.style.top = kind === "lcp" ? "0" : "100%";
  }
  box.appendChild(label);
  document.body.appendChild(box);
  moveClearOfOtherLabels(label, above ? -1 : 1);

  setTimeout(() => box.classList.add("ct-fading"), BOX_LIFETIME_MS);
  box.addEventListener("transitionend", () => box.remove());
  return box;
}

function overlaps(a: DOMRect, b: DOMRect): boolean {
  return (
    a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom
  );
}

// Moves the label away from its element until it overlaps no other label.
function moveClearOfOtherLabels(label: HTMLElement, direction: number): void {
  const others = Array.from(document.querySelectorAll<HTMLElement>(".ct-label"))
    .filter((other) => other !== label)
    .map((other) => other.getBoundingClientRect());
  for (let i = 0; i < 100; i++) {
    const rect = label.getBoundingClientRect();
    if (!others.some((other) => overlaps(rect, other))) {
      return;
    }
    label.style.top = `${label.offsetTop + direction * 2}px`;
  }
}

function ms(time: number): string {
  return `${Math.round(time)} ms`;
}

function px2(area: number): string {
  return `${Math.round(area).toLocaleString()} px²`;
}

function showOriginTrialNotice(): void {
  if (originTrialNoticeShown) {
    return;
  }
  originTrialNoticeShown = true;
  const notice = document.createElement("div");
  notice.setAttribute("containertimingignore", "");
  notice.classList.add("ct-notice");
  notice.textContent =
    "This browser reports the origin trial entry shape (lastPaintedElement, " +
    "firstRenderTime): the overlays show the last painted element, and no LCP.";
  document.body.appendChild(notice);
}

export function showContainerTimingEntry(entry: ContainerTimingEntry): void {
  const id = entry.identifier || "(no identifier)";
  const key = entry.rootElement ?? id;
  const isOriginTrialShape = !("largestNewElementPaint" in entry);
  const lcp = entry.largestContentfulPaint ?? null;
  if (isOriginTrialShape) {
    showOriginTrialNotice();
  }

  rootBoxes.get(key)?.remove();
  rootBoxes.delete(key);
  if (entry.rootElement) {
    const first = isOriginTrialShape
      ? `first render ${ms(entry.firstRenderTime ?? 0)}`
      : `FCP ${ms(entry.firstContentfulPaint?.startTime ?? 0)}`;
    const noLcp = isOriginTrialShape || lcp ? "" : " · no LCP yet";
    const text = `${id} · ${px2(entry.size)} · ${first}${noLcp}`;
    rootBoxes.set(key, drawBox("root", key, entry.rootElement, text));
  }

  const newElement = isOriginTrialShape
    ? entry.lastPaintedElement
    : entry.largestNewElementPaint?.element;
  if (newElement) {
    const what = isOriginTrialShape ? "last painted" : "new";
    const text = `${id} · ${what} · ${ms(entry.startTime)}`;
    drawBox("new", key, newElement, text);
  }

  lcpBoxes.get(key)?.remove();
  lcpBoxes.delete(key);
  if (lcp?.element) {
    const text = `${id} · LCP · ${px2(lcp.size)} · ${ms(lcp.startTime)}`;
    lcpBoxes.set(key, drawBox("lcp", key, lcp.element, text));
  }
}
