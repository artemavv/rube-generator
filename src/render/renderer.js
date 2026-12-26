import { marbleTexture, woodTexture, WOOD_PIXELS_PER_UNIT } from './textures.js';

export class Renderer {
  constructor(canvas, camera) {
    this.canvas = canvas;
    this.camera = camera;
    this.g = canvas.getContext('2d');
    this.marbles = new Map();
    this.wood = this.g.createPattern(woodTexture(), 'repeat');
    this.wood.setTransform(new DOMMatrix().scale(1 / WOOD_PIXELS_PER_UNIT));
    this.pose = {};
  }

  resize() {
    this.pixelRatio = window.devicePixelRatio || 1;
    const { clientWidth, clientHeight } = this.canvas;
    this.canvas.width = Math.round(clientWidth * this.pixelRatio);
    this.canvas.height = Math.round(clientHeight * this.pixelRatio);
    this.camera.resize(clientWidth, clientHeight);
  }

  draw(sim, frame) {
    const { g } = this;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = '#fff';
    g.fillRect(0, 0, this.canvas.width, this.canvas.height);
    this.camera.apply(g, this.pixelRatio);

    for (const look of sim.statics) this[look.kind](look);
    sim.movers.forEach(({ look }, i) => {
      const { x, y, angle } = sim.recorder.pose(i, frame, this.pose);
      g.save();
      g.translate(x, y);
      g.rotate(angle);
      this[look.kind](look);
      g.restore();
    });
  }

  // One method per look.kind, drawing in the object's own coordinates.

  track({ outline }) {
    const { g } = this;
    g.beginPath();
    for (const [x, y] of outline) g.lineTo(x, y);
    g.closePath();
    g.fillStyle = this.wood;
    g.fill();
    g.strokeStyle = '#7a4a21';
    g.lineWidth = 0.025;
    g.lineJoin = 'round';
    g.stroke();
  }

  marble({ radius, color }) {
    const { g } = this;
    if (!this.marbles.has(color)) this.marbles.set(color, marbleTexture(color));
    g.drawImage(this.marbles.get(color), -radius, -radius, radius * 2, radius * 2);
    g.beginPath();
    g.arc(0, 0, radius - 0.01, 0, Math.PI * 2);
    g.strokeStyle = 'rgba(0, 0, 0, 0.55)';
    g.lineWidth = 0.02;
    g.stroke();
  }
}
