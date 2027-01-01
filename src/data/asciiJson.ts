// JSON with every letter outside ASCII written as \u…, which JSON.parse reads back the same. In
// Safari, and every browser on an iPhone, one Chinese character makes a whole saved text take twice
// the room, and there is only about 5 MB.

const escape = (c: string) => `\\u${c.charCodeAt(0).toString(16).padStart(4, "0")}`;

export function asciiJson(value: unknown): string {
  const text = JSON.stringify(value);
  const ascii = text.replace(/[\u0080-\uffff]/g, escape);
  // Safari still counts the new text double, as it is made from the old one, unless it is read anew.
  return ascii === text ? text : new TextDecoder().decode(new TextEncoder().encode(ascii));
}
