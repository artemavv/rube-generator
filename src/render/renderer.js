import { BELL } from '../sim/parts.js';
import { STEP_HZ } from '../sim/simulation.js';
import { billiardTexture, marbleTexture, woodTexture, WOOD_PIXELS_PER_UNIT } from './textures.js';

export class Renderer {
  constructor(canvas, camera) {
    this.canvas = canvas;
    this.camera = camera;
    this.g = canvas.getContext('2d');
    this.balls = new Map(); // painted textures by colour or number
    this.wood = this.g.createPattern(woodTexture(), 'repeat');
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
    this.alignGrain(0, 0, 0);

    for (const look of sim.statics) this[look.kind](look, sim, frame);
    sim.movers.forEach(({ look }, i) => {
      const { x, y, angle } = sim.recorder.pose(i, frame, this.pose);
      g.save();
      g.translate(x, y);
      g.rotate(angle);
      this[look.kind](look, sim, frame, angle);
      g.restore();
    });
    for (const overlay of sim.overlays) this[overlay.kind](overlay, sim, frame);
    for (const event of sim.events) {
      const age = (frame - event.step) / STEP_HZ;
      if (age < 0 || age >= 1) continue;
      if (event.type === 'ring') this.soundWaves(event, age, 1);
      if (event.type === 'chime') this.soundWaves(event, age, 0.5);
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
    const [endX, endY] = this.anchor(sim, frame, to);
    const length = Math.hypot(endX - x, endY - y);
    const turns = 7;
    g.save();
    g.translate(x, y);
    g.rotate(Math.atan2(endY - y, endX - x));
    g.beginPath();
    g.moveTo(0, 0);
    for (let i = 0; i < turns * 2; i++) {
      g.lineTo((length * (i + 0.5)) / (turns * 2), i % 2 ? 0.12 : -0.12);
    }
    g.lineTo(length, 0);
    g.strokeStyle = '#7b858c';
    g.lineWidth = 0.035;
    g.lineJoin = 'round';
    g.stroke();
    g.fillStyle = '#4a5258';
    g.fillRect(-0.03, -0.18, 0.06, 0.36);
    g.restore();
  }

  soundWaves({ x, y }, age, size) {
    const { g } = this;
    g.strokeStyle = `rgba(176, 128, 20, ${0.8 * (1 - age)})`;
    g.lineWidth = 0.04;
    for (const lag of [0, 0.3, 0.6]) {
      const r = size * (0.55 + age * 0.9 - lag * 0.6);
      if (r < size * 0.5) continue;
      for (const side of [0, Math.PI]) {
        g.beginPath();
        g.arc(x, y, r, side - 0.6, side + 0.6);
        g.stroke();
      }
    }
  }

  // One method per look.kind, drawing in the object's own coordinates.

  /** Points the wood grain along a direction, starting at (x, y). */
  alignGrain(x, y, angle, along = 0) {
    this.wood.setTransform(
      new DOMMatrix()
        .translate(x, y)
        .rotate((angle * 180) / Math.PI)
        .scale(1 / WOOD_PIXELS_PER_UNIT)
        .translate(-along * WOOD_PIXELS_PER_UNIT, 0),
    );
  }

  tracePath(points) {
    const { g } = this;
    g.beginPath();
    for (const [x, y] of points) g.lineTo(x, y);
    g.closePath();
  }

  // An outline is the rolling surface followed by the back edge, reversed.
  track({ outline }) {
    const { g } = this;
    this.tracePath(outline);
    g.fillStyle = '#c98f52';
    g.fill();
    // Each piece is filled on its own so that the grain follows the curves.
    let along = Math.abs(outline[0][0] * 7 + outline[0][1] * 3) % 5; // vary the start
    for (let i = 0; i < outline.length / 2 - 1; i++) {
      const [p, q] = [outline[i], outline[i + 1]];
      const [r, s] = [outline[outline.length - 2 - i], outline[outline.length - 1 - i]];
      this.alignGrain(p[0], p[1], Math.atan2(q[1] - p[1], q[0] - p[0]), along);
      along += Math.hypot(q[0] - p[0], q[1] - p[1]);
      this.tracePath([p, q, r, s]);
      g.fillStyle = this.wood;
      g.fill();
    }
    this.alignGrain(0, 0, 0);
    this.tracePath(outline);
    g.strokeStyle = '#7a4a21';
    g.lineWidth = 0.025;
    g.lineJoin = 'round';
    g.stroke();
  }

  barrel({ outline }) {
    const { g } = this;
    this.tracePath(outline);
    g.fillStyle = '#5f6970';
    g.fill();
    g.strokeStyle = '#2f363b';
    g.lineWidth = 0.03;
    g.lineJoin = 'round';
    g.stroke();
  }

  cup({ outline }) {
    const { g } = this;
    this.tracePath(outline);
    g.fillStyle = '#e9f1f6';
    g.fill();
    g.strokeStyle = '#3f7396';
    g.lineWidth = 0.035;
    g.lineJoin = 'round';
    g.stroke();
    // A painted band under the rim, on both walls.
    const last = outline.length - 1;
    const mid = outline.length / 2;
    const mix = ([ax, ay], [bx, by], t) => [ax + (bx - ax) * t, ay + (by - ay) * t];
    for (const [top, bottom, backTop, backBottom] of [
      [outline[0], outline[1], outline[last], outline[last - 1]],
      [outline[mid - 1], outline[mid - 2], outline[mid], outline[mid + 1]],
    ]) {
      this.tracePath([
        mix(top, bottom, 0.15), mix(top, bottom, 0.35),
        mix(backTop, backBottom, 0.35), mix(backTop, backBottom, 0.15),
      ]);
      g.fillStyle = '#3f7396';
      g.fill();
    }
  }

  marble({ radius, color }, sim, frame, angle) {
    this.ball(radius, color, marbleTexture, angle);
  }

  billiard({ radius, number }, sim, frame, angle) {
    this.ball(radius, number, billiardTexture, angle);
  }

  ball(radius, key, paint, angle) {
    const { g } = this;
    if (!this.balls.has(key)) this.balls.set(key, paint(key));
    g.save();
    g.scale(1, -1); // images are drawn y down
    g.drawImage(this.balls.get(key), -radius, -radius, radius * 2, radius * 2);
    g.restore();
    g.beginPath();
    g.arc(0, 0, radius - 0.01, 0, Math.PI * 2);
    g.strokeStyle = 'rgba(0, 0, 0, 0.55)';
    g.lineWidth = 0.02;
    g.stroke();
    // The shine stays at the top left while the ball rolls.
    g.rotate(-angle);
    g.beginPath();
    g.ellipse(-radius * 0.38, radius * 0.45, radius * 0.26, radius * 0.15, 0.7, 0, Math.PI * 2);
    g.fillStyle = 'rgba(255, 255, 255, 0.6)';
    g.fill();
  }

  lamp({ x, y, base, wireX }, sim, frame) {
    const { g } = this;
    const event = sim.events.find((e) => e.type === 'light' && e.x === x && e.y === y);
    const lit = event && event.step <= frame;
    if (lit) {
      const reach = 2.6 * Math.min(1, (frame - event.step) / STEP_HZ / 0.25);
      const glow = g.createRadialGradient(x, y, 0.05, x, y, Math.max(reach, 0.1));
      glow.addColorStop(0, 'rgba(255, 205, 90, 0.85)');
      glow.addColorStop(0.35, 'rgba(255, 205, 90, 0.35)');
      glow.addColorStop(1, 'rgba(255, 205, 90, 0)');
      g.fillStyle = glow;
      g.fillRect(x - 3, y - 3, 6, 6);
    }
    g.strokeStyle = '#4a5258';
    g.lineCap = 'round';
    // The wire from the switch, the foot and the stand.
    g.lineWidth = 0.03;
    g.beginPath();
    g.moveTo(wireX, base + 0.42);
    g.quadraticCurveTo((x + wireX) / 2, base - 0.1, x, base + 0.02);
    g.stroke();
    g.lineWidth = 0.07;
    g.beginPath();
    g.moveTo(x - 0.25, base);
    g.lineTo(x + 0.25, base);
    g.moveTo(x, base);
    g.lineTo(x, y - 0.2);
    g.stroke();
    g.fillStyle = '#7b858c';
    g.fillRect(x - 0.09, y - 0.28, 0.18, 0.16);
    g.beginPath();
    g.arc(x, y + 0.05, 0.22, 0, Math.PI * 2);
    g.fillStyle = lit ? '#fff0b3' : '#eef1f3';
    g.fill();
    g.strokeStyle = lit ? '#d99a1c' : '#7b858c';
    g.lineWidth = 0.03;
    g.stroke();
    g.beginPath(); // filament
    g.moveTo(x - 0.06, y - 0.13);
    g.lineTo(x - 0.06, y + 0.06);
    g.lineTo(x, y);
    g.lineTo(x + 0.06, y + 0.06);
    g.lineTo(x + 0.06, y - 0.13);
    g.stroke();
    g.lineCap = 'butt';
  }

  balloon({ color, string }) {
    const { g } = this;
    g.strokeStyle = '#6b6b6b';
    g.lineWidth = 0.02;
    g.beginPath();
    g.moveTo(0, -0.46);
    g.bezierCurveTo(0.12, -0.8, -0.12, -1.2, 0, -string);
    g.stroke();
    g.fillStyle = color;
    g.beginPath();
    g.ellipse(0, 0, 0.37, 0.44, 0, 0, Math.PI * 2);
    g.moveTo(-0.06, -0.52);
    g.lineTo(0.06, -0.52);
    g.lineTo(0, -0.42);
    g.fill();
    g.fillStyle = 'rgba(255, 255, 255, 0.45)';
    g.beginPath();
    g.ellipse(-0.14, 0.17, 0.06, 0.12, -0.5, 0, Math.PI * 2);
    g.fill();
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

  car({ dir, color }) {
    const { g } = this;
    g.save();
    g.scale(dir, 1);
    g.beginPath();
    g.roundRect(-0.36, -0.08, 0.72, 0.21, 0.05);
    for (const [i, [x, y]] of [[-0.28, 0.12], [0.15, 0.12], [0.07, 0.36], [-0.23, 0.36]].entries()) {
      if (i) g.lineTo(x, y);
      else g.moveTo(x, y);
    }
    g.closePath();
    g.strokeStyle = '#2b2b2b';
    g.lineWidth = 0.05;
    g.lineJoin = 'round';
    g.stroke();
    g.fillStyle = color;
    g.fill();
    g.fillStyle = '#d8ecf5';
    for (const pane of [
      [[-0.22, 0.15], [-0.09, 0.15], [-0.09, 0.31], [-0.19, 0.31]],
      [[-0.05, 0.15], [0.1, 0.15], [0.045, 0.31], [-0.05, 0.31]],
    ]) {
      this.tracePath(pane);
      g.fill();
    }
    g.fillStyle = '#ffe28a';
    g.fillRect(0.3, 0.02, 0.06, 0.07);
    g.restore();
  }

  flag({ dir, color }, sim, frame) {
    const { g } = this;
    const wave = (x) => 0.035 * (x / 0.35) * Math.sin(x * 9 - (frame / STEP_HZ) * 5);
    const edge = (y, from, to) => {
      for (let i = 0; i <= 8; i++) {
        const x = from + ((to - from) * i) / 8;
        g.lineTo(dir * x, y + wave(x));
      }
    };
    g.beginPath();
    edge(0.46, 0, 0.7);
    g.lineTo(dir * 0.5, 0.23 + wave(0.5));
    edge(0, 0.7, 0);
    g.closePath();
    g.fillStyle = color;
    g.fill();
    g.strokeStyle = '#2b2b2b';
    g.lineWidth = 0.025;
    g.lineJoin = 'round';
    g.stroke();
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
