import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createVaultMetadata,
  decryptJson,
  encryptJson,
  generateRecoveryKey,
  unlockVaultWithMetadata,
} from './vault';

test('Client-side AES-256-GCM vault round-trips birth data and rejects wrong passphrases', async () => {
  const { key, metadata } = await createVaultMetadata('Siddhanta-Secret-2026!');

  const payload = {
    displayName: 'Private Native',
    birthDate: '1988-11-09',
    birthTime: '04:22:00',
    latitude: 17.385,
    longitude: 78.4867,
  };

  const encrypted = await encryptJson(key, payload);
  assert.ok(encrypted.ciphertext.length > 20);
  assert.doesNotMatch(encrypted.ciphertext, /Private Native/);
  assert.doesNotMatch(encrypted.ciphertext, /1988-11-09/);

  const unlockedKey = await unlockVaultWithMetadata('Siddhanta-Secret-2026!', metadata);
  const decrypted = await decryptJson<typeof payload>(unlockedKey, encrypted);
  assert.deepEqual(decrypted, payload);

  await assert.rejects(
    () => unlockVaultWithMetadata('Wrong-Passphrase-999', metadata),
    /Incorrect vault passphrase/,
  );

  const recovery = generateRecoveryKey();
  assert.match(recovery, /^[A-F0-9]{6}(-[A-F0-9]{6}){5}$/);
});
