// Is any point of the blob inside the box?
export function inBox({ n, x, y }, left, right, low, high) {
  for (let i = 0; i < n; i++) {
    if (x[i] >= left && x[i] <= right && y[i] >= low && y[i] <= high) return true;
  }
  return false;
}
