// 32 characters without the look-alikes 0/O and 1/I, so a byte maps evenly onto them.
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
const FAMILY_CODE_LENGTH = 8

// A family code reveals the children's names, so it has to be unguessable.
export function generateFamilyCode(): string {
  return Array.from(
    crypto.getRandomValues(new Uint8Array(FAMILY_CODE_LENGTH)),
    (byte) => ALPHABET[byte % ALPHABET.length],
  ).join("")
}
