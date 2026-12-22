// The tables on disk, so they survive a restart. With no file, nothing is kept.
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

export function createStore(file) {
  return {
    load() {
      if (!file) return [];
      let text;
      try {
        text = readFileSync(file, 'utf8');
      } catch (error) {
        if (error.code === 'ENOENT') return [];
        throw error;
      }
      try {
        const runs = JSON.parse(text);
        if (Array.isArray(runs)) return runs;
      } catch {
        // Not readable as tables: set it aside below.
      }
      renameSync(file, `${file}.broken`);
      return [];
    },
    // Written whole beside the file, then moved over it.
    save(runs) {
      if (!file) return;
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(`${file}.new`, JSON.stringify(runs));
      renameSync(`${file}.new`, file);
    },
  };
}
