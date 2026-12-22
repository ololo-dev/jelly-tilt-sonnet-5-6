// Where each level stands on the map, for any number of levels and any screen.
// The path climbs from the first: up the page on a narrow screen, along a strip
// on a short one, and to and fro in rows on a wide one. In CSS pixels.
// Each place has `mark`, where its landmark stands, and `banner`, where a
// ribbon fits if a region starts there; both clear of its label.

function column(count, width) {
  const step = 178;
  const height = count * step + 120;
  const places = Array.from({ length: count }, (_, i) => {
    const side = i % 2 ? 1 : -1;
    const x = width / 2 + side * width * 0.22;
    const y = height - 140 - i * step;
    return { x, y, mark: { x: width / 2 - side * width * 0.27, y: y - 6 }, banner: { x, y: y + 96 } };
  });
  return { width, height, places };
}

function strip(count, width, height) {
  const step = 190;
  const places = Array.from({ length: count }, (_, i) => {
    const x = 110 + i * step;
    const y = height * 0.56 + (i % 2 ? 1 : -1) * height * 0.04;
    return { x, y, mark: { x, y: y - 80 }, banner: { x, y: y + 100 } };
  });
  return { width: Math.max(width, count * step + 40), height, places };
}

function rows(count, width, height) {
  const columns = width >= 900 ? 4 : 3;
  const lines = Math.ceil(count / columns);
  const top = 66; // kept clear for the title and the star count
  const row = Math.max(200, (height - top) / lines);
  const places = Array.from({ length: count }, (_, i) => {
    const line = Math.floor(i / columns);
    const at = line % 2 ? columns - 1 - (i % columns) : i % columns;
    const x = (width * (at + 0.5)) / columns;
    const y = top + lines * row - row * (line + 0.5) + 6 + (at % 2 ? -9 : 9);
    const side = at % 2 ? 1 : -1;
    return { x, y, mark: { x: x + side * 22, y: y - 74 }, banner: { x: x - side * 92, y: y - 56 } };
  });
  return { width, height: top + lines * row, places };
}

export function layout(count, width, height) {
  if (width < 640 && height >= width) return column(count, width);
  if (height < 520) return strip(count, width, height);
  return rows(count, width, height);
}

// Points along a smooth curve through the places, from one to the next
// (Catmull-Rom), `steps` of them.
export function leg(places, from, steps) {
  const at = (i) => places[Math.max(0, Math.min(places.length - 1, i))];
  const [a, b, c, d] = [at(from - 1), at(from), at(from + 1), at(from + 2)];
  const spline = (p0, p1, p2, p3, t) =>
    0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t * t * t);
  return Array.from({ length: steps }, (_, k) => {
    const t = (k + 0.5) / steps;
    return { x: spline(a.x, b.x, c.x, d.x, t), y: spline(a.y, b.y, c.y, d.y, t) };
  });
}
