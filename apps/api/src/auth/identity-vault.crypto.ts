import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';

const IV_LENGTH = 12;
const TAG_LENGTH = 16;

export interface EncryptedStaffContact {
  emailEncHex: string | null;
  mobileEncHex: string | null;
  dekWrappedHex: string;
  encryptionKeyId: string;
  encryptionKeyVersion: number;
  encryptionAlg: 'aes-256-gcm';
}

export interface EncryptedOrganizationContact {
  contactPersonEncHex: string;
  contactEmailEncHex: string;
  contactPhoneEncHex: string;
  dekWrappedHex: string;
  encryptionKeyId: string;
  encryptionKeyVersion: number;
  encryptionAlg: 'aes-256-gcm';
}

function getMasterKek(): { key: Buffer; keyId: string; version: number } {
  const configured = process.env.IDENTITY_VAULT_MASTER_KEY?.trim();
  const keyId = process.env.IDENTITY_VAULT_KEY_ID?.trim() || 'caredose-vault-kek-v1';
  const version = Math.max(1, Number(process.env.IDENTITY_VAULT_KEY_VERSION ?? 1) || 1);

  if (configured) {
    const isHex = /^[0-9a-fA-F]{64}$/.test(configured);
    const buf = isHex ? Buffer.from(configured, 'hex') : Buffer.from(configured, 'base64');
    if (buf.length !== 32) {
      throw new Error('IDENTITY_VAULT_MASTER_KEY must decode to exactly 32 bytes (256 bits).');
    }
    return { key: buf, keyId, version };
  }

  if (process.env.NODE_ENV === 'production') {
    throw new Error('IDENTITY_VAULT_MASTER_KEY is required in production.');
  }

  const devSeed = process.env.SUPABASE_SERVICE_ROLE_KEY ?? 'caredose-dev-vault-seed';
  const derived = createHash('sha256').update(`caredose-dev-kek:${devSeed}`).digest();
  return { key: derived, keyId: 'dev-local-kek-v1', version: 1 };
}

function aesGcmEncrypt(plaintext: Buffer, key: Buffer): Buffer {
  const iv = randomBytes(IV_LENGTH);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, ciphertext, tag]);
}

function aesGcmDecrypt(packed: Buffer, key: Buffer): Buffer {
  if (packed.length < IV_LENGTH + TAG_LENGTH) {
    throw new Error('Invalid AES-256-GCM payload length.');
  }
  const iv = packed.subarray(0, IV_LENGTH);
  const tag = packed.subarray(packed.length - TAG_LENGTH);
  const ciphertext = packed.subarray(IV_LENGTH, packed.length - TAG_LENGTH);
  const decipher = createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
}

export function toPgByteaHex(buf: Buffer): string {
  return `\\x${buf.toString('hex')}`;
}

export function fromPgByteaHex(value: string | Buffer | null | undefined): Buffer | null {
  if (!value) return null;
  if (Buffer.isBuffer(value)) return value;
  const trimmed = value.trim();
  if (trimmed.startsWith('\\x') || trimmed.startsWith('\\X')) {
    return Buffer.from(trimmed.slice(2), 'hex');
  }
  return Buffer.from(trimmed, 'base64');
}

export function encryptStaffContact(input: {
  email?: string | null;
  mobileNumber?: string | null;
}): EncryptedStaffContact {
  const { key: kek, keyId, version } = getMasterKek();
  const dek = randomBytes(32);
  const dekWrapped = aesGcmEncrypt(dek, kek);

  const emailTrimmed = input.email?.trim() || null;
  const mobileTrimmed = input.mobileNumber?.trim() || null;

  const emailEnc = emailTrimmed ? aesGcmEncrypt(Buffer.from(emailTrimmed, 'utf8'), dek) : null;
  const mobileEnc = mobileTrimmed ? aesGcmEncrypt(Buffer.from(mobileTrimmed, 'utf8'), dek) : null;

  return {
    emailEncHex: emailEnc ? toPgByteaHex(emailEnc) : null,
    mobileEncHex: mobileEnc ? toPgByteaHex(mobileEnc) : null,
    dekWrappedHex: toPgByteaHex(dekWrapped),
    encryptionKeyId: keyId,
    encryptionKeyVersion: version,
    encryptionAlg: 'aes-256-gcm',
  };
}

export function encryptOrganizationContact(input: {
  contactPerson: string;
  contactEmail: string;
  contactPhone: string;
}): EncryptedOrganizationContact {
  const { key: kek, keyId, version } = getMasterKek();
  const dek = randomBytes(32);
  const dekWrapped = aesGcmEncrypt(dek, kek);

  const personEnc = aesGcmEncrypt(Buffer.from(input.contactPerson.trim(), 'utf8'), dek);
  const emailEnc = aesGcmEncrypt(Buffer.from(input.contactEmail.trim().toLowerCase(), 'utf8'), dek);
  const phoneEnc = aesGcmEncrypt(Buffer.from(input.contactPhone.trim(), 'utf8'), dek);

  return {
    contactPersonEncHex: toPgByteaHex(personEnc),
    contactEmailEncHex: toPgByteaHex(emailEnc),
    contactPhoneEncHex: toPgByteaHex(phoneEnc),
    dekWrappedHex: toPgByteaHex(dekWrapped),
    encryptionKeyId: keyId,
    encryptionKeyVersion: version,
    encryptionAlg: 'aes-256-gcm',
  };
}

export function decryptStaffContact(row: {
  email_enc?: string | Buffer | null;
  mobile_enc?: string | Buffer | null;
  dek_wrapped: string | Buffer;
}): { email: string | null; mobileNumber: string | null } {
  const { key: kek } = getMasterKek();
  const dekWrappedBuf = fromPgByteaHex(row.dek_wrapped);
  if (!dekWrappedBuf) {
    return { email: null, mobileNumber: null };
  }
  const dek = aesGcmDecrypt(dekWrappedBuf, kek);

  const emailBuf = fromPgByteaHex(row.email_enc);
  const mobileBuf = fromPgByteaHex(row.mobile_enc);

  return {
    email: emailBuf ? aesGcmDecrypt(emailBuf, dek).toString('utf8') : null,
    mobileNumber: mobileBuf ? aesGcmDecrypt(mobileBuf, dek).toString('utf8') : null,
  };
}

export interface EncryptedVaultEnvelope<K extends string> {
  encrypted: Record<K, string | null>;
  dekWrappedHex: string;
  encryptionKeyId: string;
  encryptionKeyVersion: number;
  encryptionAlg: 'aes-256-gcm';
}

export function encryptVaultFields<K extends string>(
  fields: Record<K, string | null | undefined>,
): EncryptedVaultEnvelope<K> {
  const { key: kek, keyId, version } = getMasterKek();
  const dek = randomBytes(32);
  const dekWrapped = aesGcmEncrypt(dek, kek);

  const encrypted = {} as Record<K, string | null>;
  for (const key of Object.keys(fields) as K[]) {
    const raw = fields[key];
    const trimmed = typeof raw === 'string' ? raw.trim() : '';
    encrypted[key] = trimmed.length > 0 ? toPgByteaHex(aesGcmEncrypt(Buffer.from(trimmed, 'utf8'), dek)) : null;
  }

  return {
    encrypted,
    dekWrappedHex: toPgByteaHex(dekWrapped),
    encryptionKeyId: keyId,
    encryptionKeyVersion: version,
    encryptionAlg: 'aes-256-gcm',
  };
}

export function decryptVaultFields<K extends string>(
  fields: Record<K, string | Buffer | null | undefined>,
  dekWrapped: string | Buffer,
): Record<K, string | null> {
  const { key: kek } = getMasterKek();
  const dekWrappedBuf = fromPgByteaHex(dekWrapped);
  const out = {} as Record<K, string | null>;

  if (!dekWrappedBuf) {
    for (const key of Object.keys(fields) as K[]) {
      out[key] = null;
    }
    return out;
  }

  const dek = aesGcmDecrypt(dekWrappedBuf, kek);
  for (const key of Object.keys(fields) as K[]) {
    const buf = fromPgByteaHex(fields[key]);
    out[key] = buf ? aesGcmDecrypt(buf, dek).toString('utf8') : null;
  }
  return out;
}
