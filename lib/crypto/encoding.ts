const BASE64_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

export function encodeBase64Url(bytes: Uint8Array): string {
  let output = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i];
    const b = bytes[i + 1];
    const c = bytes[i + 2];
    const triplet = (a << 16) | ((b ?? 0) << 8) | (c ?? 0);
    output += BASE64_ALPHABET[(triplet >> 18) & 63];
    output += BASE64_ALPHABET[(triplet >> 12) & 63];
    output += i + 1 < bytes.length ? BASE64_ALPHABET[(triplet >> 6) & 63] : "";
    output += i + 2 < bytes.length ? BASE64_ALPHABET[triplet & 63] : "";
  }
  return output.replace(/\+/g, "-").replace(/\//g, "_");
}

export function decodeBase64Url(value: string): Uint8Array {
  const input = value.replace(/-/g, "+").replace(/_/g, "/");
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(input) || input.length % 4 === 1) {
    throw new Error("Invalid base64url value");
  }
  const padded = input + "=".repeat((4 - (input.length % 4)) % 4);
  const bytes: number[] = [];
  for (let i = 0; i < padded.length; i += 4) {
    const indexes = [0, 1, 2, 3].map((offset) => {
      const char = padded[i + offset];
      return char === "=" ? 0 : BASE64_ALPHABET.indexOf(char);
    });
    if (indexes.some((index) => index < 0)) throw new Error("Invalid base64url value");
    const triplet = (indexes[0] << 18) | (indexes[1] << 12) | (indexes[2] << 6) | indexes[3];
    bytes.push((triplet >> 16) & 255);
    if (padded[i + 2] !== "=") bytes.push((triplet >> 8) & 255);
    if (padded[i + 3] !== "=") bytes.push(triplet & 255);
  }
  return new Uint8Array(bytes);
}

export function utf8ToBytes(value: string): Uint8Array {
  return new TextEncoder().encode(value);
}

export function bytesToUtf8(bytes: Uint8Array): string {
  return new TextDecoder().decode(bytes);
}

export function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function hexToBytes(value: string): Uint8Array {
  if (!/^(?:[0-9a-fA-F]{2})+$/.test(value)) throw new Error("Invalid hex value");
  const bytes = new Uint8Array(value.length / 2);
  for (let i = 0; i < bytes.length; i += 1) bytes[i] = Number.parseInt(value.slice(i * 2, i * 2 + 2), 16);
  return bytes;
}
