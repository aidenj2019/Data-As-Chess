import { CodecError } from './errors';

export function textToBytes(text: string): Uint8Array {
  return new TextEncoder().encode(text);
}

/** Bytes to a bit string, each byte most significant bit first. */
export function bytesToBits(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(2).padStart(8, '0');
  }
  return out;
}

export function textToBits(text: string): string {
  return bytesToBits(textToBytes(text));
}

export function isBitString(s: string): boolean {
  return /^[01]*$/.test(s);
}

/** Bit string (length must be a multiple of 8) to bytes. */
export function bitsToBytes(bits: string): Uint8Array {
  if (bits.length % 8 !== 0) {
    throw new CodecError('Bit string length is not a multiple of 8.');
  }
  const out = new Uint8Array(bits.length / 8);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(bits.slice(i * 8, i * 8 + 8), 2);
  }
  return out;
}

/** Strict UTF-8 decoding. A leading BOM is preserved rather than stripped. */
export function decodeUtf8Strict(bytes: Uint8Array): string {
  try {
    return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
  } catch {
    throw new CodecError('The recovered bytes are not valid UTF-8.');
  }
}

export function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join(' ');
}
