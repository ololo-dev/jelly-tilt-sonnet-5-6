// A canvas that only records: every call is counted, and every number drawn
// with must be a finite one.
import assert from 'node:assert/strict';

export const drawn = { calls: 0 };

export const nothing = () => new Proxy(function () {}, {
  get: (target, key) => (key in target ? target[key] : (target[key] = nothing())),
  apply: (target, self, args) => {
    for (const value of args) if (typeof value === 'number') assert.ok(Number.isFinite(value), 'drew at a finite place');
    drawn.calls++;
    return nothing();
  },
});
