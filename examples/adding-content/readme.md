## Adding Content

This example shows how Container Timing works when nodes are added to a component after it has rendered.

The page has two container roots: `wrapper`, and `inner` nested inside it. A paragraph is added to `wrapper` after 5 seconds, and another one to `inner` after 10 seconds. Each paragraph paints new area, so it produces a new entry. The paragraph added to `inner` also produces an entry for `wrapper`, because paints in a nested container root also count for its ancestors.

In each entry:

- `largestNewElementPaint.element` is the new paragraph, as it is the element that added the most new area in that update.
- `size` grows by the area of the new paragraph.
- `firstContentfulPaint` stays the same as in the first entry.
- `largestContentfulPaint` changes only if the new paragraph is larger than the container's previous largest contentful paint.

The example draws each entry on the page, with one colour per container:

- a dashed outline of the container root, labelled with `size`, the `firstContentfulPaint` time, and "no LCP yet" while `largestContentfulPaint` is `null`;
- a solid outline labelled "new" around `largestNewElementPaint.element`;
- a thick, filled outline labelled "LCP" around `largestContentfulPaint.element`.

The outlines fade out after a few seconds. They are the elements' bounding boxes, not the areas that were actually painted.

In a browser that still reports the origin trial entry shape, a notice at the bottom of the page says so. The "new" outline is then `lastPaintedElement`, labelled "last painted", and there is no LCP outline.
