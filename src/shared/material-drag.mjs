export function canvasDropPoint(event, rect, viewport) {
  if (![event.clientX,event.clientY,rect.left,rect.top,rect.width,rect.height,viewport.width,viewport.height].every(Number.isFinite)) return null;
  if (rect.width <= 0 || rect.height <= 0 || viewport.width <= 0 || viewport.height <= 0) return null;
  const x = event.clientX - rect.left, y = event.clientY - rect.top;
  if (x < 0 || y < 0 || x >= rect.width || y >= rect.height) return null;
  return {x:x * viewport.width / rect.width, y:y * viewport.height / rect.height};
}
