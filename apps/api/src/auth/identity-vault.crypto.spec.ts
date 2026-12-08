import { decryptStaffContact, encryptStaffContact } from './identity-vault.crypto';

describe('Identity Vault Staff Contact Envelope Encryption', () => {
  it('encrypts and decrypts email and mobile number with AES-256-GCM', () => {
    const encrypted = encryptStaffContact({
      email: 'admin@anandacare.org',
      mobileNumber: '+91 9876543210',
    });

    expect(encrypted.emailEncHex).toMatch(/^\\x[0-9a-f]+$/);
    expect(encrypted.mobileEncHex).toMatch(/^\\x[0-9a-f]+$/);
    expect(encrypted.dekWrappedHex).toMatch(/^\\x[0-9a-f]+$/);
    expect(encrypted.encryptionAlg).toBe('aes-256-gcm');

    const decrypted = decryptStaffContact({
      email_enc: encrypted.emailEncHex,
      mobile_enc: encrypted.mobileEncHex,
      dek_wrapped: encrypted.dekWrappedHex,
    });

    expect(decrypted.email).toBe('admin@anandacare.org');
    expect(decrypted.mobileNumber).toBe('+91 9876543210');
  });
});
