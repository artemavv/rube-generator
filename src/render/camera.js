// Maps world units (y up) to CSS pixels (y down).
const MIN_SCALE = 8;
const MAX_SCALE = 600;

export class Camera {
  constructor() {
    this.x = 0;
    this.y = 0;
    this.scale = 50;
    this.width = 1;
    this.height = 1;
  }

  resize(width, height) {
    this.width = width;
    this.height = height;
  }

  /** Shows the whole box, below a header that ends `headerBottom` pixels down. */
  fit({ minX, maxX, minY, maxY }, headerBottom) {
    const inset = { top: headerBottom + 20, bottom: 32, side: 32 };
    const w = Math.max(this.width - inset.side * 2, 50);
    const h = Math.max(this.height - inset.top - inset.bottom, 50);
    this.scale = Math.min(w / (maxX - minX), h / (maxY - minY));
    this.x = (minX + maxX) / 2;
    this.y = (minY + maxY) / 2 + (inset.top - inset.bottom) / 2 / this.scale;
  }

  pan(dx, dy) {
    this.x -= dx / this.scale;
    this.y += dy / this.scale;
  }

  /** Zooms while keeping the world point under the cursor in place. */
  zoomAt(px, py, factor) {
    const before = this.scale;
    this.scale = Math.min(Math.max(before * factor, MIN_SCALE), MAX_SCALE);
    const k = 1 / before - 1 / this.scale;
    this.x += (px - this.width / 2) * k;
    this.y -= (py - this.height / 2) * k;
  }

  apply(g, pixelRatio) {
    const s = this.scale * pixelRatio;
    g.setTransform(
      s, 0, 0, -s,
      (this.width / 2) * pixelRatio - this.x * s,
      (this.height / 2) * pixelRatio + this.y * s,
    );
  }
}
