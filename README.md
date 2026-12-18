# Container Timing: Explainer

## Authors

- Jason Williams (Bloomberg)
- José Dapena Paz (Igalia)

## Participate

- [Explainer Issues](https://github.com/w3c/container-timing/issues)
- [Github Repo](https://github.com/w3c/container-timing)
- [Spec](https://w3c.github.io/container-timing/)

## Table Of Contents

1. [Authors](#authors)
1. [Introduction](#introduction)
1. [Goals](#goals)
1. [Objectives](#goals)
1. [Using The API](#using-the-api)
1. [Good practices](#good-practices)
   1. [Skeletons and placeholders](#skeletons-and-placeholders)
   1. [Choosing container roots](#choosing-container-roots)
   1. [Which value to report](#which-value-to-report)
   1. [What Container Timing does not tell you](#what-container-timing-does-not-tell-you)
1. [Life Cycle](#life-cycle)
1. [Non Goals](#non-goals)
   1. [LCP Integration](#lcp-integration)
   1. [Built-in containers](#built-in-containers)
   1. [Shadow DOM](#shadow-dom)
1. [Security and Privacy](#security-and-privacy)
1. [How do we try this?](#how-do-we-try-this-out)
   1. [Chrome Origin Trial](#chrome-origin-trial)
   1. [Running the examples](#running-the-examples)
1. [Performance](#performance)
1. [Considered alternatives](#considered-alternatives)
1. [Questions](#questions)
1. [W3C Specification Meetings](#w3c-specification-meetings)
1. [Standards Positions](#standards-positions)
1. [Glossary](#glossary)
1. [Links](#links--further-reading)
1. [Reference](#references--acknowledgements)

## Introduction

The Container Timing API enables monitoring when annotated sections of the DOM are displayed on screen and have finished their initial paint.
A developer will have the ability to mark subsections of the DOM with the `containertiming` attribute and receive performance entries when that section has been painted for the first time. This API will allow developers to measure the timing of various components in their pages.

It is not possible for the renderer to know when a section of the DOM has finished painting (there could be future changes, asynchronous requests for new images, slow loading buttons, etc.). This API will produce [`PerformanceEntry`](https://developer.mozilla.org/en-US/docs/Web/API/PerformanceEntry) objects when there has been an update to the `containertiming` region. Updates are defined as paints in new areas as-yet unpainted, these entries will have details such as "what is the largest element newly painted in this update", "what is the container's largest contentful paint so far" and "what is the total area of paints so far".

See also: https://blogs.igalia.com/dape/2026/02/10/container-timing-measuring-web-components-performance/

## Motivation

As developers increasingly organise their applications into components, there's growing demand to measure performance of subsections of an application or web page. For instance, [a developer may want to know](https://groups.google.com/g/web-vitals-feedback/c/TaQm0qq_kjs/m/z1AGXE0MBQAJ?utm_medium=email&utm_source=footer) when a subsection of the DOM has been painted, like a table or a widget, so they can mark the paint time and submit it to their analytics.

Current Web APIs don't help with this. Element Timing is [limited](https://w3c.github.io/paint-timing/#timing-eligible) due to what it can mark, so it can't be used for whole sections. The polyfill referenced below attempts to provide a userspace solution by adding Element Timing to all elements within a container and using the data from those performance entries to know when painting has finished. This approach has several drawbacks though:

- Marking elements with the `elementtiming` attribute needs to happen as early as possible before painting happens; this will require server-side changes or blocking rendering until all elements are marked (degrading performance)
- A [MutationObserver](https://developer.mozilla.org/en-US/docs/Web/API/MutationObserver) needs to be utilised to catch new elements being injected into the DOM (with `elementtiming` being set)
- The polyfill will need to run and perform set up in the page header, increasing the time to first paint
- Tracking of rectangles will need to be performed in userspace rather then the browser's built in 2D engine, making it much less efficient

Developers know their domain better than anyone else and they would like to be able to communicate the performance of their own blocks of content in a way that their users or organisation would understand, for example ["time to first tweet"](https://youtu.be/1jGaov-4ZcQ?si=lwk3mIRuwvxxWCDQ&t=2907).

Being able to mark a segment of content and asking the rendering engine to identify when that has been painted is a growing request by developers.

## Goals

1. Inform developers when sections of the DOM are first displayed on the screen. To keep the first version of this spec simpler, we are not including shadow DOM in this version (see [Shadow DOM](#shadow-dom)).
2. Inform developers when those same sections of the DOM have finished their initial paint activity (indicating this section is ready for viewing or interacting with).

## Non-Goals

### LCP Integration

This is not intended to provide changes to the [Largest Contentful Paint](https://developer.mozilla.org/en-US/docs/Web/API/LargestContentfulPaint) algorithm. Although LCP could benefit in the future from user-marks of content which are containers and receiving paint times from those to choose better candidates, it's not currently in scope whether this will have any affect on existing browser metrics.

### Built-in containers

The changes here are also not going to add support to built-in composite elements such as MathML or SVG. It's possible for a follow-up proposal in the future to mark those elements as containers so they can be counted for higher-level metrics, such as LCP, and added to the results when observing container timing.

### Shadow DOM

Paints inside shadow trees are not reported to container roots yet. How they should be reported, for example attributed to the shadow host so that the shadow tree's elements are not exposed, is still to be specified ([#14](https://github.com/w3c/container-timing/issues/14)).

## Using the API

Registration is on a per-element basis. An element with a `containertiming` attribute will have itself and its whole sub-tree registered for container timing. There is currently no plan for implicit registration; see [Built-in containers](#built-in-containers).

Example:

```html
<div … containertiming="foobar"></div>
...
<script>
  const observer = new PerformanceObserver((list) => {
    let perfEntries = list.getEntries();
    // Process the entries by iterating over them.
  });
  observer.observe({ entryTypes: ["container"] });
</script>
```

It is strongly encouraged to set the attribute before the element is added to the document (in HTML, or if set in JavaScript, before adding it to the document). Setting the attribute retroactively will only give you subsequent events and any future paints that haven't happened yet.

This is the preferred method of annotating container roots, as it gives developers the power to decide which elements they consider important.

Only HTML elements can be container roots ([#63](https://github.com/w3c/container-timing/issues/63)). The paints of SVG and MathML content count for the nearest HTML container root above them, so to time an inline `<svg>` on its own, wrap it in an element such as a `<div>` with `containertiming`.

### PerformanceContainerTiming

We now describe precisely what information is exposed via the WebPerf API:

```webidl
[Exposed=Window]
interface PerformanceContainerTiming : PerformanceEntry {
  readonly attribute DOMString identifier;
  readonly attribute HTMLElement? rootElement;
  readonly attribute unsigned long long size;

  // Largest element newly painted in this update (raw painted area, no LCP heuristics)
  readonly attribute ContentfulPaint largestNewElementPaint;

  // Overall LCP candidate for this container so far (true LCP semantics and heuristics)
  readonly attribute LargestContentfulPaint? largestContentfulPaint;

  // The container's first contentful paint
  readonly attribute PerformancePaintTiming firstContentfulPaint;

  [Default] object toJSON();
};
PerformanceContainerTiming includes PaintTimingMixin;
```

- `entryType`: `"container"`
- `startTime`: A [DOMHighResTimeStamp](https://developer.mozilla.org/en-US/docs/Web/API/DOMHighResTimeStamp) of the latest container paint time
- `duration`: Always `0`
- `identifier`: The value of the element's `containertiming` attribute (empty string if it does not have it)
- `rootElement`: The container root, or `null` if it is no longer connected
- `size`: The area of the combined region painted so far within this container. This is computed from the raw, viewport-clipped `intersectionRect` of each contentful paint, _not_ from LCP's effective visual size. Every paint of contentful content counts towards it: images, text, canvas, video, SVG and so on, each time it paints, so content that moves into an area not painted before grows it too.
- `largestNewElementPaint`: The element that contributed the largest newly painted area in this update, as a [`ContentfulPaint`](#contentfulpaint). The new area is measured against the area painted by earlier frames, so the order of the paints of a frame does not matter. This uses raw intersection areas and none of the LCP heuristics. It is non-nullable, because an entry is only emitted when the painted region grows. Replaces `lastPaintedElement`.
- `largestContentfulPaint`: The container's overall largest contentful paint candidate so far, as a [`LargestContentfulPaint`](https://w3c.github.io/largest-contentful-paint/#sec-largest-contentful-paint-interface). This uses real LCP semantics and heuristics (effective visual size, low-entropy images, full-viewport exclusion, upscaling penalty, and so on). Putting `containertiming` on `<body>` should give the same value as page-level LCP. It is nullable, because the container region counts paints that LCP ignores: a container that has only painted a low-entropy placeholder or a full-viewport background has no LCP candidate yet. Nested container roots share the same `LargestContentfulPaint` object: an inner root's `largestContentfulPaint` is the same object as its parent's. It is not the entry queued for the page's own LCP.
- `firstContentfulPaint`: A [`PerformancePaintTiming`](https://developer.mozilla.org/en-US/docs/Web/API/PerformancePaintTiming) named `"first-contentful-paint"` for the container's first contentful paint. As with the page's first contentful paint, it can be any contentful content, such as a canvas or a video frame. It stays the same for a given container root. Replaces `firstRenderTime`.

The nested `ContentfulPaint`, `LargestContentfulPaint` and `PerformancePaintTiming` objects are never queued to the performance timeline themselves; they only exist as attributes of a container entry (the same pattern as `InteractionContentfulPaint`).

`intersectionRect` has been removed from the entry, as there was no direct use case for it. It can be added back later if one comes up.

#### ContentfulPaint

`largestNewElementPaint` needs some data about the element that painted: the element itself, its painted size and, for images, the URL, load time and natural size. Container Timing is built on Paint Timing alone, so it defines a small dedicated interface for it:

```webidl
[Exposed=Window]
interface ContentfulPaint : PerformanceEntry {
  readonly attribute DOMHighResTimeStamp loadTime;
  readonly attribute unsigned long long size;
  readonly attribute unsigned long naturalWidth;
  readonly attribute unsigned long naturalHeight;
  readonly attribute DOMString id;
  readonly attribute Element? element;
  readonly attribute USVString url;
  [Default] object toJSON();
};
ContentfulPaint includes PaintTimingMixin;
```

- `paintTime` / `presentationTime`: When the element was painted and presented, from `PaintTimingMixin`. `startTime` is the presentation time, or the paint time if the browser doesn't support presentation time. There is no separate `renderTime`, since the mixin covers it.
- `size`: The area of the element's raw, viewport-clipped painted rect
- `naturalWidth` / `naturalHeight`: The image's intrinsic size, or `0` for text and other content that is not an image, such as a canvas or a video frame
- `url`: The image's URL, or empty string for text and other content that is not an image. `data:` URLs are trimmed to their first 100 characters. `LargestContentfulPaint` doesn't trim them yet ([w3c/largest-contentful-paint#191](https://github.com/w3c/largest-contentful-paint/issues/191)), so for the same image the `url` of `largestContentfulPaint` can be longer.
- `loadTime`: When the image finished loading, or `0` for text and other content that is not an image
- `id` / `element`: The element's ID and the element itself (`null` if it is no longer connected)

There is no `intersectionRect`, as there is no direct use case for it yet; it can be added later if one comes up. Later, this could become a shared base for the contentful paint entries, which already have most of these fields in common (for example `LargestContentfulPaint`). The name is still open (see [#78](https://github.com/w3c/container-timing/issues/78)).

### Getting the latest entry without an observer

The latest entry for a container root can be read directly from `performance`:

```webidl
[Exposed=Window]
partial interface Performance {
  // null unless element is a container root in this document with recorded paints
  PerformanceContainerTiming? getContainerTiming(HTMLElement element);
};
```

This means scripts that load late, or analytics code that only needs the final value, don't have to set up a `PerformanceObserver`. A common use is to send the latest timing when the page is hidden:

```js
addEventListener("visibilitychange", () => {
  if (document.visibilityState !== "hidden") return;
  const roots = document.querySelectorAll("[containertiming]");
  const report = [...roots].map((root) => performance.getContainerTiming(root));
  navigator.sendBeacon("/rum", JSON.stringify(report));
});
```

It returns the latest entry that has already been delivered to observers, so its `presentationTime` is final; a frame that has been painted but not yet presented is not reflected until it is. Call it before the element is removed; afterwards it returns `null`. This follows the same pattern as `PerformanceSoftNavigation.getLargestInteractionContentfulPaint()`.

Along with this, the timeline buffers only one entry per container root, and that entry is replaced each time the container updates. Today each paint adds a new entry up to a limit. With one entry per root, memory grows with the number of roots, not the number of paints.

### Ignoring parts of the DOM

If you want wish to ignore parts of the DOM tree you are monitoring, you can add the `containertimingignore` attribute to the element you want to ignore (plus its children).

```html
<div … containertiming="foobar">
  <main>...</main>
  <!-- We don't want to track paint udpates in the aside -->
  <aside containertimingignore>...</aside>
</div>
```

A container root inside an ignored subtree still gets its own entries, but its paints don't count for the container roots above the ignored element. Likewise, an element with both `containertiming` and `containertimingignore` gets its own entries, but its paints don't count for the container roots above it.

## Good practices

Several of these practices come from early users of the origin trial: see Harry Roberts' [Measuring Component Performance with the Container Timing API](https://csswizardry.com/2026/07/meaasuring-component-performance-with-the-container-timing-api/) and RUMvision's [Container Timing: measuring when components actually appear](https://www.rumvision.com/blog/container-timing-measuring-when-components-actually-appear/). Both describe the origin trial's entry shape; see [the changes after the origin trial](./ORIGIN_TRIAL.md#changes-after-the-origin-trial) for the current names.

### Skeletons and placeholders

Many pages show a skeleton or placeholder while content loads. Whether that counts towards a container depends on what it is made of. Container Timing counts every paint of contentful content: images (including CSS `url()` backgrounds), text, video, canvas, SVG and so on.

- **CSS skeletons are ignored.** Solid colours, gradients (animated or not), borders, outlines and shadows are not contentful. A skeleton built from them produces no entries, so the container's first entry, and its `firstContentfulPaint`, come from the real content. See the [skeleton example](./examples/skeleton-layout/).
- **SVG and canvas skeletons count.** An inline `<svg>` that draws the placeholder shapes, as some skeleton libraries do, or a `<canvas>`, is contentful, so it grows `size` and starts `firstContentfulPaint`. Mark it with `containertimingignore`, or build the skeleton with CSS.
- **Placeholder images count.** Blurred previews, solid-colour images and animated image spinners are images, so they grow `size` and start `firstContentfulPaint`. If the real image later paints in the same place, it adds no new area, so it creates no new entry; only `largestContentfulPaint` changes ([#78](https://github.com/w3c/container-timing/issues/78)). Mark placeholder images with `containertimingignore`:

  ```html
  <div containertiming="article">
    <img containertimingignore class="placeholder" src="preview.jpg" />
  </div>
  ```

  If the placeholder and the real image are the same `<img>`, remove the attribute in the same task that changes `src`, so the real image is not painted while still ignored:

  ```js
  img.removeAttribute("containertimingignore");
  img.src = "full.jpg";
  ```

- **Placeholder text counts.** A "Loading…" message inside the container is text, and is reported. Put it outside the container root, or mark it with `containertimingignore`.

### Choosing container roots

- **Mark a few meaningful regions.** Put one container root around a list of results rather than one on each card, and avoid the whole application root or `<main>`, where unrelated updates mix.
- **Ignore what is not part of the content.** Buttons and other controls, ads and decorative parts can be left out with `containertimingignore`.
- **Ignore animated and moving content.** Every paint into an area not painted before grows the container, so carousels, marquees, content that slides in, and canvas or video animations keep growing `size` and moving `startTime`. Mark them with `containertimingignore`, or keep them outside the container root.
- **Put `containertiming` on an element that stays.** Removing a container root, or changing its identifier, ends its record: `performance.getContainerTiming(root)` returns `null` and a later paint starts a new one. If a skeleton is replaced by a different element, put the attribute on a wrapper that holds both.
- **Set the attribute before the element is inserted.** Paints that happened before the element became a container root are not reported. If that content paints again, it grows `size`, but it never becomes the `largestContentfulPaint`.
- **Use the identifier to label what you report.** While a container root is connected, `rootElement` tells its entries apart. Once it is removed, `rootElement` is `null`, and only `identifier` is left. It is also what analytics can store, as an element cannot be sent in a beacon.
- **Read the result before the user interacts.** Each container root stops recording at the first scroll or input after it first painted, as later paints are likely caused by that input rather than by loading.

### Which value to report

Each entry describes the container so far, so entries are updates rather than separate results: keep the latest one for each container root. It answers three questions:

- **When did the container start showing content?** `firstContentfulPaint.startTime`.
- **When did its main content paint?** `largestContentfulPaint.startTime`. This is the best default. Like Largest Contentful Paint, it only changes when a larger candidate paints, it leaves out low-entropy placeholders, and on `<body>` it has the same value as the page's LCP, unless the user scrolled or interacted before `<body>` first painted. It is `null` until the container paints such a candidate.
- **When did it last grow?** `startTime`. Late lazy-loaded images, ads, moving content and small paints keep moving it, so it is better for diagnosis, together with `largestNewElementPaint`, than as the main metric.

As with LCP, report the values when the page is hidden. A buffered observer also receives the entries queued before it was created, so keep the latest one for each identifier:

```js
const latest = new Map();
new PerformanceObserver((list) => {
  for (const entry of list.getEntries()) latest.set(entry.identifier, entry);
}).observe({ type: "container", buffered: true });

addEventListener("visibilitychange", () => {
  if (document.visibilityState !== "hidden") return;
  const report = [...latest.values()].map((entry) => ({
    identifier: entry.identifier,
    firstContentfulPaint: entry.firstContentfulPaint.startTime,
    largestContentfulPaint: entry.largestContentfulPaint?.startTime ?? null,
    lastPaint: entry.startTime,
  }));
  navigator.sendBeacon("/rum", JSON.stringify(report));
});
```

### What Container Timing does not tell you

- **Whether the container is ready.** A painted container may still be waiting for data, or for its event handlers. Combine it with your own instrumentation, or with Event Timing for responsiveness.
- **When content outside the viewport appears.** Paints are clipped to the viewport. Content just below the fold is often painted while the page loads, outside the viewport. That adds no area, but it starts recording for the container root, and the scroll that later brings it into view stops it. Content further down may only paint after the scroll, and is then recorded until the next scroll or input. So whether a container root below the fold is recorded depends on how far down it is and on how the user scrolls. Use Intersection Observer to know when it is seen.
- **How complete the container is.** `size` is an area in square CSS pixels, not a percentage, as the final size of the container is not known.

## Life Cycle

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/img/life-cycle-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="./docs/img/life-cycle-light.svg">
  <img alt="Diagram showing the life cycle of events when the container is being painted." src="./docs/img/life-cycle-light.svg">
</picture>

## Security and Privacy

The cross-frame boundary is not breached: elements belonging to iframes are not exposed to the parent frames. No timing information is passed to the parent frame unless the developer themselves explicitly passes information via postMessage.

Most of the information provided by this API can already be estimated, even if in tedious ways. Paint Timing and Largest Contentful Paint already expose paint times, and Largest Contentful Paint exposes the same kind of per-element data. The PaintTiming API could be used to compute a related timestamp for all the elements within a container root (see [User-space polyfill in JavaScript](#user-space-polyfill-in-javascript)).

## How do we try this out?

## Chrome Origin Trial

See: [Origin Trial](./ORIGIN_TRIAL.md)

## Chrome Canary and Chrome Beta

Container Timing is now available in Chrome Canary behind a flag. To enable it:

1. Ensure your Chromium is recent enough (v145 and upwards)
1. Open `chrome://flags/#enable-experimental-web-platform-features`
1. Set it to `Enabled`
1. Restart the browser
1. [Optional] You can also launch Chrome with the flag `--enable-blink-features=ContainerTiming`
1. Open DevTools, go to the console and run `PerformanceObserver.supportedEntryTypes`, you should see `container` in the list of supported entry types.
1. See the [Examples](./examples) section for examples on using the Container Timing API

### Running the examples

The examples are published at https://w3c.github.io/container-timing/examples/. Open them in a browser with Container Timing enabled.

To run them locally instead, once you have the browser running with Container Timing enabled, you can run:

- `$ npm i`
- `$ npm run start`

in the root of this repo and it should load up the examples for you to try out.

## Performance

[`perf/`](./perf/README.md) has a benchmark that measures what Container Timing costs a browser, on a stress page with a 35,000-element container. It runs in Chrome, Firefox and Servo and compares each browser with the feature on and off, at page load and while the container keeps gaining new content.

## Considered alternatives

### Element Timing everywhere

Element Timing can be applied to any element by the developer, but it is too limited in what it can support. Developers wanting to measure when a component is ready would need to apply the attribute to every element, which is cumbersome and sometimes infeasible (when the component is not authored by them). On top of this, Element Timing wouldn't take into account new elements coming into the DOM at a later stage.

### Largest Contentful Paint

For the reasons mentioned in the [Motivation](#motivation), Largest Contentful Paint (LCP) isn't useful enough to time when specific parts of the page have loaded. It reports a single element for the whole page, so it cannot time a section of it.

### User-space polyfill in JavaScript

As mentioned in the [Motivation](#motivation), the polyfill would need a few things in place to work properly and can add overhead to the web application.
The polyfill will need to mark elements with `elementtiming` as soon as possible, especially before the browser begins painting. In order to achieve this, the polyfill will need to run in the head, block rendering, and scan the DOM for a `containertiming` attribute and modify the children elements to add the `elementtiming` attributes to all "eligible" child nodes.

After marking elements in the initial DOM, the polyfill will then need to setup a MutationObserver to watch for changes in the tree and tag newly-incoming elements with the `elementtiming` attribute before they are painted. This can lead to a race condition where the element may paint before the attribute is applied and Element Timing is taken into effect.

Finally, tracking of all rectangles in userspace may not be as efficient as the browser's built-in 2D library, and thus can incur memory overhead.

## Questions

- ~~How do we register containers? Can it be done dynamically?~~ Resolved: with the `containertiming` attribute, which can be added at any time. Paints from before it is added are not reported.
- Setting the `containertiming` attribute far up the tree could cause a lot of processing. As the depth is infinite, we may need to have some limit or default depth set.
- ~~We will want to add some way for developers to ignore certain blocks of elements without using an inner container (which would degrade performance).~~
- ~~As most developers will be using this for startup metrics (similar to LCP), do we want to offer an option to stop tracking on user input?~~ Resolved: container timing stops recording for a container once the user scrolls or interacts with the page after it first painted.
- ~~As the browser paints in batches, lastPaintedElement may need to be an array of elements.~~ Replaced by `largestNewElementPaint`, the element with the largest newly painted area in an update. Whether to select it by the new area it adds or by its own painted size is still being discussed in [#53](https://github.com/w3c/container-timing/issues/53).
- ~~Which paints count? Should an element be reported only on its first paint, or should repaints, layout shifts and transforms into new areas also grow the painted region ([#72](https://github.com/w3c/container-timing/issues/72))?~~ Resolved: every paint of any contentful element (images, text, canvas, video, SVG and so on) counts, each time it paints, so content that moves into new areas grows the painted region. Only `largestContentfulPaint` keeps the Largest Contentful Paint rules.
- Should a new `largestContentfulPaint` candidate that doesn't grow the painted region (for example, a real image replacing a same-sized placeholder) emit an entry?

## W3C Specification Meetings

December 7th 23:

- [Minutes](https://docs.google.com/document/d/1Tjm2kvIkdlnxArAMQ5zfqo5OoKFmhYUDG3GZvGlz9Xc/edit#heading=h.tl59px9yt6pi)
- [Recording](https://www.youtube.com/watch?v=MjGVtshDN7U)

February 15th 2024:

- [Minutes](https://docs.google.com/document/u/0/d/1EcAMmI678Wm3JheS61cwoX-hkjPWPbXkg7dX1iFlSOA)
- [Recording](https://www.youtube.com/watch?v=--BqFf6Zxg0)

May 23rd 2024:

- [Minutes](https://docs.google.com/document/d/1EG9MWk8GHHCstIKLAgR6mk118guriEx6LQzx-37Li5c/edit#heading=h.r089wa3vnlz2)
- [Recording](https://www.youtube.com/watch?v=huLJguS24rc)

TPAC 2024:

- [Minutes](https://docs.google.com/document/d/1wL8Re4atVHVpfKTxhFfh8TNkkK4VCBbVJ-U70q5PWjo/edit?tab=t.0#heading=h.bpc0vp4oji3n)
- [Recording](https://www.youtube.com/watch?v=6ZUR41ouOzM)

Discussion around Shadow DOM:

- [Minutes](https://docs.google.com/document/d/11ou0LSZgodO6PIpd0jmgPhAr0HBNIQPwaEkET-FtfG8/edit?tab=t.0#heading=h.4pq5k0px46wq)

TPAC 2025:

- [Minutes](https://docs.google.com/document/d/1EbG3VL27YlzQj8bnWVRI-OUHm6WcUowYoxjYOu4RlXM/edit?tab=t.0#heading=h.lmryijwx1ur8)

TPAC 2026:

- [Recording](https://www.youtube.com/watch?v=5QVRbvzqrNU)

## Standards Positions

- Chromium: Positive. Implemented behind a flag
- Firefox: [Positive](https://github.com/mozilla/standards-positions/issues/1155)
- Webkit: [Waiting on response](https://github.com/WebKit/standards-positions/issues/442)

## Glossary

- **Region**: This is an object which efficiently holds Rects and can calculate overlaps between them plus various other things such as total size etc. In Chromium this would be a [Skia](https://skia.org/) or [SkRegion](https://api.skia.org/classSkRegion.html), Firefox's Moz2D and Webkit's CoreGraphics libraries should have equivalent concepts.
- **Container Root**: This is an element which has the "containertiming" attribute applied

## Links & Further Reading

- [https://tag.w3.org/explainers/](https://tag.w3.org/explainers/)
- [Pushing Pixels | Mark Zeman | performance.now() 2023](https://www.youtube.com/watch?t=2907&v=1jGaov-4ZcQ&feature=youtu.be)
- [Element Timing For Containers](https://www.youtube.com/watch?v=MjGVtshDN7U)
- [Element Timing for Text](https://docs.google.com/document/d/1xhPJnXf0Nqsi8cBFrlzBuHavirOVZBd8TqdD_OyrDGw/edit)
- [Element Timing Implementation Proposal](https://docs.google.com/document/d/1BvHknbj3T-fUuj4RxHF8qGRNxbswtBqUjKiPx7iLXCc/edit#heading=h.sgo0q1rfaa9b)
- [Container Timing: Measuring Web Components Performance](https://blogs.igalia.com/dape/2026/02/10/container-timing-measuring-web-components-performance/)
- [Container Timing origin trial | Chrome for Developers](https://developer.chrome.com/blog/container-timing-origin-trial)
- [Measuring Component Performance with the Container Timing API | Harry Roberts](https://csswizardry.com/2026/07/meaasuring-component-performance-with-the-container-timing-api/)
- [Container Timing: measuring when components actually appear | RUMvision](https://www.rumvision.com/blog/container-timing-measuring-when-components-actually-appear/)

## References & acknowledgements

Many thanks for valuable feedback and advice from:

- [Barry Pollard](https://github.com/tunetheweb)
- [Michael Mocny](https://github.com/mmocny)
- [Scott Haseley](https://github.com/shaseley)
- [Sergey Chernyshev](https://github.com/sergeychernyshev)
- [Bas Schouten](https://hacks.mozilla.org/author/bschoutenmozilla-com)
