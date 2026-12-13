const ENCRYPTED_FORMAT_ID = 'expensepro-encrypted-v1';
const DEFAULT_ITERATIONS = 120000;

export interface EncryptedBackupEnvelope {
  format: typeof ENCRYPTED_FORMAT_ID;
  kdf: 'PBKDF2-SHA256';
  iterations: number;
  salt: string;
  iv: string;
  ciphertext: string;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(b64);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function deriveAesKey(
  passphrase: string,
  salt: Uint8Array<ArrayBuffer>,
  iterations: number,
  usage: 'encrypt' | 'decrypt'
): Promise<CryptoKey> {
  const keyMaterial = await globalThis.crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  return globalThis.crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt,
      iterations,
      hash: 'SHA-256'
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    [usage]
  );
}

/**
 * Encrypts serialized JSON backup text using PBKDF2-SHA256 + AES-256-GCM.
 */
export async function encryptBackupText(plainJson: string, passphrase: string): Promise<string> {
  const trimmed = passphrase.trim();
  if (trimmed.length < 4) {
    throw new Error('Passphrase must be at least 4 characters.');
  }
  const salt = new Uint8Array(new ArrayBuffer(16));
  const iv = new Uint8Array(new ArrayBuffer(12));
  globalThis.crypto.getRandomValues(salt);
  globalThis.crypto.getRandomValues(iv);

  const key = await deriveAesKey(trimmed, salt, DEFAULT_ITERATIONS, 'encrypt');
  const encoded = new TextEncoder().encode(plainJson);
  const encrypted = await globalThis.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    encoded
  );

  const envelope: EncryptedBackupEnvelope = {
    format: ENCRYPTED_FORMAT_ID,
    kdf: 'PBKDF2-SHA256',
    iterations: DEFAULT_ITERATIONS,
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(new Uint8Array(encrypted))
  };

  return JSON.stringify(envelope, null, 2);
}

export function isEncryptedBackupEnvelope(parsed: unknown): parsed is EncryptedBackupEnvelope {
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return false;
  const obj = parsed as Record<string, unknown>;
  return (
    obj.format === ENCRYPTED_FORMAT_ID &&
    obj.kdf === 'PBKDF2-SHA256' &&
    typeof obj.iterations === 'number' &&
    typeof obj.salt === 'string' &&
    typeof obj.iv === 'string' &&
    typeof obj.ciphertext === 'string'
  );
}

/**
 * Decrypts an `.epbackup` envelope string back into raw JSON backup text.
 */
export async function decryptBackupText(envelopeText: string, passphrase: string): Promise<string> {
  const parsed = JSON.parse(envelopeText) as unknown;
  if (!isEncryptedBackupEnvelope(parsed)) {
    throw new Error('Not a valid ExpensePro encrypted backup file.');
  }
  const trimmed = passphrase.trim();
  if (!trimmed) {
    throw new Error('Passphrase is required.');
  }

  const salt = base64ToBytes(parsed.salt);
  const iv = base64ToBytes(parsed.iv);
  const ciphertext = base64ToBytes(parsed.ciphertext);
  const key = await deriveAesKey(trimmed, salt, parsed.iterations || DEFAULT_ITERATIONS, 'decrypt');

  const decrypted = await globalThis.crypto.subtle.decrypt(
    { name: 'AES-GCM', iv },
    key,
    ciphertext
  );

  return new TextDecoder().decode(decrypted);
}
