const PBKDF2_ITERATIONS = 210_000;
const VERIFIER_SENTINEL = 'SIDDHANTA_VAULT_VERIFIED_V1';

export interface VaultMetadata {
  vaultSalt: string;
  vaultVerifier: string;
  vaultIv: string;
  vaultIterations: number;
}

export interface EncryptedBlob {
  ciphertext: string;
  iv: string;
}

function getSubtle(): SubtleCrypto {
  if (typeof globalThis.crypto === 'undefined' || !globalThis.crypto.subtle) {
    throw new Error('Web Crypto API is unavailable in this environment.');
  }
  return globalThis.crypto.subtle;
}

function toBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes).toString('base64');
  }
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function fromBase64(b64: string): Uint8Array {
  if (typeof Buffer !== 'undefined') {
    return new Uint8Array(Buffer.from(b64, 'base64'));
  }
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function randomBytes(length: number): Uint8Array {
  const bytes = new Uint8Array(length);
  globalThis.crypto.getRandomValues(bytes);
  return bytes;
}

export function generateRecoveryKey(): string {
  const raw = randomBytes(18);
  const hex = Array.from(raw, (b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
  return hex.match(/.{1,6}/g)?.join('-') ?? hex;
}

export async function deriveAesKey(
  passphrase: string,
  saltBase64: string,
  iterations: number = PBKDF2_ITERATIONS,
): Promise<CryptoKey> {
  if (!passphrase || passphrase.length < 8) {
    throw new Error('Vault passphrase must be at least 8 characters.');
  }
  const subtle = getSubtle();
  const encoder = new TextEncoder();
  const keyMaterial = await subtle.importKey(
    'raw',
    encoder.encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey'],
  );
  const saltBytes = fromBase64(saltBase64);
  return subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: saltBytes as BufferSource,
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

export async function encryptText(key: CryptoKey, plaintext: string): Promise<EncryptedBlob> {
  const subtle = getSubtle();
  const iv = randomBytes(12);
  const encoded = new TextEncoder().encode(plaintext);
  const encrypted = await subtle.encrypt(
    { name: 'AES-GCM', iv: iv as BufferSource },
    key,
    encoded,
  );
  return {
    ciphertext: toBase64(new Uint8Array(encrypted)),
    iv: toBase64(iv),
  };
}

export async function decryptText(key: CryptoKey, blob: EncryptedBlob): Promise<string> {
  const subtle = getSubtle();
  const iv = fromBase64(blob.iv);
  const data = fromBase64(blob.ciphertext);
  const decrypted = await subtle.decrypt(
    { name: 'AES-GCM', iv: iv as BufferSource },
    key,
    data as BufferSource,
  );
  return new TextDecoder().decode(decrypted);
}

export async function encryptJson<T>(key: CryptoKey, value: T): Promise<EncryptedBlob> {
  return encryptText(key, JSON.stringify(value));
}

export async function decryptJson<T>(key: CryptoKey, blob: EncryptedBlob): Promise<T> {
  const text = await decryptText(key, blob);
  return JSON.parse(text) as T;
}

export async function createVaultMetadata(passphrase: string): Promise<{
  key: CryptoKey;
  metadata: VaultMetadata;
}> {
  const salt = toBase64(randomBytes(16));
  const key = await deriveAesKey(passphrase, salt, PBKDF2_ITERATIONS);
  const verifierBlob = await encryptText(key, VERIFIER_SENTINEL);
  return {
    key,
    metadata: {
      vaultSalt: salt,
      vaultVerifier: verifierBlob.ciphertext,
      vaultIv: verifierBlob.iv,
      vaultIterations: PBKDF2_ITERATIONS,
    },
  };
}

export async function unlockVaultWithMetadata(
  passphrase: string,
  metadata: VaultMetadata,
): Promise<CryptoKey> {
  const key = await deriveAesKey(passphrase, metadata.vaultSalt, metadata.vaultIterations);
  try {
    const sentinel = await decryptText(key, {
      ciphertext: metadata.vaultVerifier,
      iv: metadata.vaultIv,
    });
    if (sentinel !== VERIFIER_SENTINEL) {
      throw new Error('Incorrect vault passphrase.');
    }
    return key;
  } catch {
    throw new Error('Incorrect vault passphrase. Unable to decrypt vault.');
  }
}
