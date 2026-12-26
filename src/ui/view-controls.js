/** Drag to pan, wheel to zoom around the cursor. */
export function attachViewControls(canvas, camera) {
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button > 1) return;
    e.preventDefault();
    document.activeElement?.blur(); // so shortcuts work after using a field
    canvas.setPointerCapture(e.pointerId);
    canvas.classList.add('dragging');
  });
  canvas.addEventListener('pointermove', (e) => {
    if (canvas.hasPointerCapture(e.pointerId)) camera.pan(e.movementX, e.movementY);
  });
  canvas.addEventListener('lostpointercapture', () => canvas.classList.remove('dragging'));
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      const pixels = e.deltaMode === WheelEvent.DOM_DELTA_LINE ? e.deltaY * 33 : e.deltaY;
      camera.zoomAt(e.offsetX, e.offsetY, Math.exp(-pixels * 0.0015));
    },
    { passive: false },
  );
}
