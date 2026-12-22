## Skeleton Layout Example

This example demonstrates a typical skeleton (placeholder) layout that is displayed while content loads, then replaced with full fidelity content after 5 seconds. The placeholder blocks are CSS gradients, which are not contentful, so Container Timing does not report them.

### Behavior

1. Initial paint: A card-like container (with `containertiming="article"`) renders shimmering gray blocks (image slot + text lines).
2. A `PerformanceObserver` listens for `container` entries.
3. After 5 seconds, real content (image + heading + paragraphs) replaces the skeleton.
4. New timing entries report the real content (`<h2>`, `<p>`, `<img>`), not the placeholder blocks.

### What To Look For

Open DevTools console and watch the logged entries. Before the swap there should be no entries for the placeholder blocks. The page heading is outside the container, so it does not produce entries either.

After real content appears you should see entries whose `largestNewElementPaint.element` and `largestContentfulPaint.element` are the real content (for example the `<img>` or a `<p>`), and whose `firstContentfulPaint` is after the swap.

### Running

Open `index.html` in a browser or serve the repo and visit:

```
/examples/skeleton-layout/index.html
```

### Tweaks

- Adjust the delay in `index.js` (currently 5000 ms) to simulate different loading times.
- Replace the gradient blocks with solid-colour placeholder images. Those are contentful, so they grow `size` and produce entries, but they are low-entropy, so `largestContentfulPaint` stays `null` until the real content paints.
- Swap the `picsum.photos` image URL with a locally provided asset if offline testing is desired.
