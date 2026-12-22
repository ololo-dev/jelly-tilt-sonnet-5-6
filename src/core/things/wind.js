// A column of moving air. It pushes on a blob's outline, which grows with √size,
// while the weight grows with size: so a single flies and a big one only bobs.
export default {
  place({ x, width, height, y, force, drag = 1.8 }, floorAt) {
    const low = y ?? floorAt(x + width / 2);
    return { x, width, height, y: low, fx: force[0], fy: force[1], drag };
  },
  blow(zone, blob, dt) {
    const share = dt / Math.sqrt(blob.size);
    const { n, x, y, vx, vy } = blob;
    for (let i = 0; i < n; i++) {
      if (x[i] < zone.x || x[i] > zone.x + zone.width || y[i] < zone.y - 0.1 || y[i] > zone.y + zone.height) continue;
      // Air also slows whatever moves fast along its own direction: it carries, not flings.
      vx[i] += (zone.fx - (zone.fx ? zone.drag * vx[i] : 0)) * share;
      vy[i] += (zone.fy - (zone.fy ? zone.drag * vy[i] : 0)) * share;
    }
  },
};
