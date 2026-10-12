import bs58 from "bs58";

// Solana addresses are base58: no 0, O, I or l, so an EVM "0x…" address can never match.
const BASE58_CHARS = /^[1-9A-HJ-NP-Za-km-z]*$/;
export const SOLANA_ADDRESS_MAX_LENGTH = 44;

/** Characters a Solana address could still be typed with (used while the merchant types). */
export function couldBeSolanaAddress(text: string): boolean {
  return text.length <= SOLANA_ADDRESS_MAX_LENGTH && BASE58_CHARS.test(text);
}

/** A complete Solana address: 32 to 44 base58 characters that decode to 32 bytes. */
export function isSolanaAddress(text: string): boolean {
  if (text.length < 32 || !couldBeSolanaAddress(text)) return false;
  try {
    return bs58.decode(text).length === 32;
  } catch {
    return false;
  }
}
