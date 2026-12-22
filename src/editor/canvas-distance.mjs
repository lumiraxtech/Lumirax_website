export function enclosingBounds(rectangles) {
  return {
    left: Math.min(...rectangles.map(rect => rect.left)),
    right: Math.max(...rectangles.map(rect => rect.right)),
    top: Math.min(...rectangles.map(rect => rect.top)),
    bottom: Math.max(...rectangles.map(rect => rect.bottom)),
  };
}

function gap(axis, a, b, scale) {
  const [start, end, near, far] = axis === "x"
    ? ["left", "right", "top", "bottom"]
    : ["top", "bottom", "left", "right"];
  const [first, second] = a[start] <= b[start] ? [a, b] : [b, a];
  if (first[end] > second[start]) return null;

  // Use the shared span when available, otherwise project from the nearest corners.
  const nearEdge = Math.max(first[near], second[near]);
  const farEdge = Math.min(first[far], second[far]);
  const cross = (nearEdge + farEdge) / 2;
  const clampToEdge = rect => Math.min(rect[far], Math.max(rect[near], cross));
  return {
    axis,
    start: first[end],
    end: second[start],
    cross,
    fromEdge: clampToEdge(first),
    toEdge: clampToEdge(second),
    pixels: (second[start] - first[end]) / scale,
  };
}

export function spacingBetween(a, b, scale = 1) {
  return [gap("x", a, b, scale), gap("y", a, b, scale)].filter(line => line !== null);
}

export function nearestSpacing(source, candidates, scale = 1) {
  const nearest = new Map();
  let diagonal = null;
  let diagonalDistance = Infinity;
  for (const target of candidates) {
    const lines = spacingBetween(source, target, scale);
    if (lines.length === 1) {
      const [line] = lines;
      const previous = nearest.get(line.axis);
      if (!previous || line.pixels < previous.pixels) nearest.set(line.axis, line);
    } else if (lines.length === 2) {
      const distance = Math.hypot(lines[0].pixels, lines[1].pixels);
      if (distance < diagonalDistance) {
        diagonal = lines;
        diagonalDistance = distance;
      }
    }
  }
  return nearest.size ? [...nearest.values()] : diagonal || [];
}
