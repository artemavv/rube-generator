// Plain 2D geometry. Points are [x, y]; y points up.

/** Points along an arc; angles in degrees, counter-clockwise from +x. */
export function arc(cx, cy, r, from, to) {
  const n = Math.max(2, Math.ceil(Math.abs(to - from) / 5));
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = ((from + ((to - from) * i) / n) * Math.PI) / 180;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  });
}

/** Shifts a polyline sideways, mitring the joints. side: +1 left, -1 right. */
export function offset(points, distance, side) {
  const normals = [];
  for (let i = 0; i < points.length - 1; i++) {
    const dx = points[i + 1][0] - points[i][0];
    const dy = points[i + 1][1] - points[i][1];
    const len = Math.hypot(dx, dy);
    normals.push([(-dy / len) * side, (dx / len) * side]);
  }
  return points.map(([x, y], i) => {
    const a = normals[Math.max(i - 1, 0)];
    const b = normals[Math.min(i, normals.length - 1)];
    const k = distance / (1 + a[0] * b[0] + a[1] * b[1]);
    return [x + (a[0] + b[0]) * k, y + (a[1] + b[1]) * k];
  });
}

export function boundsOf(points) {
  const b = { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity };
  for (const [x, y] of points) {
    b.minX = Math.min(b.minX, x);
    b.maxX = Math.max(b.maxX, x);
    b.minY = Math.min(b.minY, y);
    b.maxY = Math.max(b.maxY, y);
  }
  return b;
}

function pointToSegment([px, py], [ax, ay], [bx, by]) {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  const t = len2 ? Math.min(1, Math.max(0, ((px - ax) * dx + (py - ay) * dy) / len2)) : 0;
  return Math.hypot(px - ax - t * dx, py - ay - t * dy);
}

function segmentsCross(a, b, c, d) {
  const turn = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  return turn(a, b, c) * turn(a, b, d) < 0 && turn(c, d, a) * turn(c, d, b) < 0;
}

/** True if two polylines come closer to each other than `gap`. */
export function closerThan(p, q, gap) {
  const a = boundsOf(p);
  const b = boundsOf(q);
  if (
    a.minX - gap > b.maxX || b.minX - gap > a.maxX ||
    a.minY - gap > b.maxY || b.minY - gap > a.maxY
  ) return false;
  for (let i = 0; i < p.length - 1; i++) {
    for (let j = 0; j < q.length - 1; j++) {
      const [s, e, t, f] = [p[i], p[i + 1], q[j], q[j + 1]];
      if (
        segmentsCross(s, e, t, f) ||
        pointToSegment(s, t, f) < gap || pointToSegment(e, t, f) < gap ||
        pointToSegment(t, s, e) < gap || pointToSegment(f, s, e) < gap
      ) return true;
    }
  }
  return false;
}
