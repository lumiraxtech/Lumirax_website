// Measure the complete visible journey against an untransformed container.
// A hero already above the usual entrance threshold must still respond to scroll.
export function visibleScrollProgress(top, height, viewportHeight) {
  const distance = Math.max(1, Math.max(0, height) + Math.max(1, viewportHeight));
  return Math.max(0, Math.min(1, (viewportHeight - top) / distance));
}
