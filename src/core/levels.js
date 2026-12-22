// Levels are data: levels/index.json lists one file per level, in playing order.
// `read` fetches and parses a file of that folder.
export async function loadLevels(read) {
  const names = await read('index.json');
  const levels = await Promise.all(names.map(read));
  return levels.map((level, i) => ({ id: i + 1, ...level }));
}
