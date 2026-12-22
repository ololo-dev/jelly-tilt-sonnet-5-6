// Stand-ins for the two Node globals the leaderboard uses.
export const setImmediate = (resume) => setTimeout(resume);
export const Buffer = {
  concat: (parts) => ({ toString: () => parts.map((part) => new TextDecoder().decode(part)).join('') }),
};
