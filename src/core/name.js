// A player's name on the tables: 1 to 12 characters of plain text, kept letter
// for letter. The server and the page judge it alike.
export const LONGEST_NAME = 12;
export const HOUSE_NAME = 'Aunt Nettle'; // who the walkthroughs belong to

const UNPRINTABLE = /[\p{Cc}\p{Cs}\p{Zl}\p{Zp}\p{Bidi_Control}]/u;
const VISIBLE = /[^\s\p{C}]/u;

// Why a name is not taken, or null if it is.
export function nameFault(name) {
  if (typeof name !== 'string' || !VISIBLE.test(name)) return 'Type a name first.';
  if ([...name].length > LONGEST_NAME) return `At most ${LONGEST_NAME} characters.`;
  if (UNPRINTABLE.test(name)) return 'Plain text only, please.';
  if (name.trim().toLowerCase() === HOUSE_NAME.toLowerCase()) return 'That one is the house’s own name.';
  return null;
}
