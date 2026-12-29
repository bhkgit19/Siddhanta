import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const rulesContent = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');
const blueprint = JSON.parse(
  fs.readFileSync(path.resolve(process.cwd(), 'firebase-blueprint.json'), 'utf8'),
);

test('firestore.rules enforces global default deny and rules_version 2', () => {
  assert.match(rulesContent, /rules_version\s*=\s*'2';/);
  assert.match(rulesContent, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;/);
});

test('firestore.rules covers every collection declared in firebase-blueprint.json', () => {
  assert.ok(blueprint.firestore['/users/{userId}']);
  assert.ok(blueprint.firestore['/users/{userId}/charts/{chartId}']);
  assert.ok(blueprint.firestore['/users/{userId}/journalEntries/{entryId}']);
  assert.ok(blueprint.firestore['/users/{userId}/consents/{consentId}']);

  assert.match(rulesContent, /match \/users\/\{userId\}/);
  assert.match(rulesContent, /match \/charts\/\{chartId\}/);
  assert.match(rulesContent, /match \/journalEntries\/\{entryId\}/);
  assert.match(rulesContent, /match \/consents\/\{consentId\}/);
});

test('firestore.rules enforces verified users, third-party consent, and terminal state locking', () => {
  assert.match(rulesContent, /request\.auth\.token\.email_verified == true/);
  assert.match(rulesContent, /data\.isSelf == true \|\| data\.subjectConsentRecorded == true/);
  assert.match(rulesContent, /existing\(\)\.status == 'pending'/);
  assert.match(rulesContent, /incoming\(\)\.loggedAt == request\.time/);
  assert.match(rulesContent, /allow update: if false;\s*allow delete: if false;/);
});

test('firestore.rules blocks blanket list queries and shadow fields', () => {
  assert.doesNotMatch(rulesContent, /allow list:\s*if isSignedIn\(\);/);
  assert.match(rulesContent, /allow list: if isOwner\(userId\) && resource\.data\.ownerId == request\.auth\.uid;/);
  assert.match(rulesContent, /incoming\(\)\.keys\(\)\.hasOnly\(/);
  assert.match(rulesContent, /affectedKeys\(\)\.hasOnly\(/);
});
