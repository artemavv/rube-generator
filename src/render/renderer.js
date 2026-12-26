import { BELL } from '../sim/parts.js';
import { STEP_HZ } from '../sim/simulation.js';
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
    for (const overlay of sim.overlays) this[overlay.kind](overlay, sim, frame);
    for (const event of sim.events) {
      const age = (frame - event.step) / STEP_HZ;
      if (event.type === 'ring' && age >= 0 && age < 1) this.soundWaves(event, age);
    }
  }

  /** World position of a point fixed to a moving body. */
  anchor(sim, frame, { mover, local: [lx, ly] }) {
    const { x, y, angle } = sim.recorder.pose(mover, frame, this.pose);
    const [c, s] = [Math.cos(angle), Math.sin(angle)];
    return [x + lx * c - ly * s, y + lx * s + ly * c];
  }

  // Overlays connect or decorate bodies, and are drawn in world coordinates.

  rope({ wheels, from, to }, sim, frame) {
    const { g } = this;
    const [ax, ay] = this.anchor(sim, frame, from);
    const [bx, by] = this.anchor(sim, frame, to);
    const first = wheels[0];
    const last = wheels[wheels.length - 1];
    for (const { x, y, r } of wheels) this.pulleyWheel(x, y, r);
    g.beginPath();
    g.moveTo(ax, ay);
    g.lineTo(from.topX, first.y);
    // Over the top of the wheels, from one side to the other.
    const ltr = to.topX > from.topX;
    const quarter = Math.PI / 2;
    g.arc(first.x, first.y, first.r, ltr ? Math.PI : 0, quarter, ltr);
    g.arc(last.x, last.y, last.r, quarter, ltr ? 0 : Math.PI, ltr);
    g.lineTo(bx, by);
    g.strokeStyle = '#5b4a36';
    g.lineWidth = 0.035;
    g.stroke();
  }

  pulleyWheel(x, y, r) {
    const { g } = this;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fillStyle = '#d3d8dc';
    g.fill();
    g.strokeStyle = '#5f6970';
    g.lineWidth = 0.03;
    g.stroke();
    this.pin({ x, y });
  }

  pin({ x, y }) {
    const { g } = this;
    g.beginPath();
    g.arc(x, y, 0.05, 0, Math.PI * 2);
    g.fillStyle = '#4a5258';
    g.fill();
  }

  coil({ x, y, to }, sim, frame) {
    const { g } = this;
    const [end] = this.anchor(sim, frame, to);
    const turns = 7;
    g.beginPath();
    g.moveTo(x, y);
    for (let i = 0; i < turns * 2; i++) {
      g.lineTo(x + ((end - x) * (i + 0.5)) / (turns * 2), y + (i % 2 ? 0.12 : -0.12));
    }
    g.lineTo(end, y);
    g.strokeStyle = '#7b858c';
    g.lineWidth = 0.035;
    g.lineJoin = 'round';
    g.stroke();
    g.fillStyle = '#4a5258';
    g.fillRect(x - 0.03, y - 0.18, 0.06, 0.36);
  }

  soundWaves({ x, y }, age) {
    const { g } = this;
    g.strokeStyle = `rgba(176, 128, 20, ${0.8 * (1 - age)})`;
    g.lineWidth = 0.04;
    for (const lag of [0, 0.3, 0.6]) {
      const r = 0.55 + age * 0.9 - lag * 0.6;
      if (r < 0.5) continue;
      for (const side of [0, Math.PI]) {
        g.beginPath();
        g.arc(x, y, r, side - 0.6, side + 0.6);
        g.stroke();
      }
    }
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

  // Material is 'wood', 'metal' or a plain colour.
  shape({ polygons, material }) {
    const { g } = this;
    const fill = { wood: this.wood, metal: '#a9b3ba' }[material] ?? material;
    const line = { wood: '#7a4a21', metal: '#5f6970' }[material] ?? '#2b2b2b';
    const trace = () => {
      g.beginPath();
      for (const points of polygons) {
        points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
        g.closePath();
      }
    };
    trace();
    // Outline first, fill on top, so that no seams show between the pieces.
    g.strokeStyle = line;
    g.lineWidth = 0.05;
    g.lineJoin = 'round';
    g.stroke();
    for (const points of polygons) {
      g.beginPath();
      for (const [x, y] of points) g.lineTo(x, y);
      g.fillStyle = fill;
      g.fill();
    }
  }

  wheel({ radius }) {
    const { g } = this;
    g.beginPath();
    g.arc(0, 0, radius, 0, Math.PI * 2);
    g.fillStyle = '#26282a';
    g.fill();
    g.beginPath();
    g.arc(0, 0, radius * 0.5, 0, Math.PI * 2);
    g.fillStyle = '#d3d8dc';
    g.fill();
    g.fillStyle = '#5f6970'; // off-centre, so the turning shows
    g.fillRect(-radius * 0.08, 0, radius * 0.16, radius * 0.48);
  }

  domino({ width, height }) {
    const { g } = this;
    const [x, y] = [-width / 2, -height / 2];
    g.fillStyle = '#1b1b1d';
    g.beginPath();
    g.roundRect(x, y, width, height, 0.025);
    g.fill();
    // A soft streak, as on glossy plastic.
    g.fillStyle = 'rgba(255, 255, 255, 0.22)';
    g.fillRect(x + width * 0.2, y + 0.06, width * 0.18, height - 0.12);
  }

  bell() {
    const { g } = this;
    g.fillStyle = '#7d5a10';
    g.beginPath();
    g.arc(0, -0.8, 0.08, 0, Math.PI * 2); // clapper
    g.fill();
    const metal = g.createLinearGradient(-0.36, 0, 0.36, 0);
    metal.addColorStop(0, '#b07d12');
    metal.addColorStop(0.35, '#ffe28a');
    metal.addColorStop(1, '#a06c0c');
    g.beginPath();
    for (const [x, y] of BELL) g.lineTo(x, y);
    g.closePath();
    g.fillStyle = metal;
    g.fill();
    g.strokeStyle = '#7d5a10';
    g.lineWidth = 0.025;
    g.lineJoin = 'round';
    g.stroke();
    g.beginPath();
    g.moveTo(0, -0.08);
    g.lineTo(0, 0.05);
    g.lineWidth = 0.05;
    g.stroke();
  }

  frame({ points }) {
    const { g } = this;
    g.beginPath();
    for (const [x, y] of points) g.lineTo(x, y);
    g.strokeStyle = '#7a4a21';
    g.lineWidth = 0.1;
    g.lineJoin = 'round';
    g.stroke();
  }
}
