// Optional Web Crypto AES-GCM + PBKDF2 passphrase encryption for local IndexedDB and JSON exports.

export interface EncryptedEnvelope {
  mvplannerEncrypted: true;
  version: 1;
  alg: 'AES-GCM';
  kdf: 'PBKDF2-SHA256';
  iterations: number;
  salt: string; // base64
  iv: string; // base64
  ciphertext: string; // base64
}

const PBKDF2_ITERATIONS = 150_000;

function toBase64(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

function fromBase64(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/**
 * Making the key from a passphrase is slow on purpose (about 0.1 s). This tab keeps the keys it has
 * made in memory, and locks with the same salt again, so a locked save is as quick as an unlocked
 * one and still finishes when the tab closes just after an edit. Every save gets a new random iv.
 */
const keys = new Map<string, Promise<CryptoKey>>();
const salts = new Map<string, string>();
const MAX_KEYS = 50;

/** Forgets the keys (when this tab locks, or the lock is removed). */
export function forgetKeys(): void {
  keys.clear();
  salts.clear();
}

function keyFor(passphrase: string, salt: string, iterations: number): Promise<CryptoKey> {
  const id = JSON.stringify([passphrase, salt, iterations]);
  let key = keys.get(id);
  if (!key) {
    if (keys.size >= MAX_KEYS) keys.clear();
    key = deriveKey(passphrase, fromBase64(salt), iterations);
    keys.set(id, key);
    key.catch(() => keys.delete(id));
  }
  return key;
}

async function deriveKey(passphrase: string, salt: Uint8Array, iterations: number): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    enc.encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey'],
  );
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt as BufferSource,
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

export function isEncryptedEnvelope(value: unknown): value is EncryptedEnvelope {
  return (
    typeof value === 'object' &&
    value !== null &&
    (value as Record<string, unknown>).mvplannerEncrypted === true &&
    typeof (value as Record<string, unknown>).ciphertext === 'string'
  );
}

export async function encryptJSON(data: unknown, passphrase: string): Promise<EncryptedEnvelope> {
  const salt = salts.get(passphrase) ?? toBase64(crypto.getRandomValues(new Uint8Array(16)));
  salts.set(passphrase, salt);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await keyFor(passphrase, salt, PBKDF2_ITERATIONS);
  const plaintext = new TextEncoder().encode(JSON.stringify(data));
  const cipherBuf = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: iv as BufferSource },
    key,
    plaintext,
  );
  return {
    mvplannerEncrypted: true,
    version: 1,
    alg: 'AES-GCM',
    kdf: 'PBKDF2-SHA256',
    iterations: PBKDF2_ITERATIONS,
    salt,
    iv: toBase64(iv),
    ciphertext: toBase64(new Uint8Array(cipherBuf)),
  };
}

export async function decryptJSON<T = unknown>(
  envelope: EncryptedEnvelope,
  passphrase: string,
): Promise<T> {
  const iv = fromBase64(envelope.iv);
  const ciphertext = fromBase64(envelope.ciphertext);
  const iterations = envelope.iterations || PBKDF2_ITERATIONS;
  const key = await keyFor(passphrase, envelope.salt, iterations);
  const plainBuf = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: iv as BufferSource },
    key,
    ciphertext as BufferSource,
  );
  // The passphrase is right: lock with the same key from now on
  if (iterations === PBKDF2_ITERATIONS && !salts.has(passphrase)) salts.set(passphrase, envelope.salt);
  const text = new TextDecoder().decode(plainBuf);
  return JSON.parse(text) as T;
}
