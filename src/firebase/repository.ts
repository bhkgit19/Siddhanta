import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './client';
import {
  decryptJson,
  decryptText,
  encryptJson,
  encryptText,
  type VaultMetadata,
} from '../crypto/vault';
import type {
  AyanamsaId,
  ChartProfilePlaintext,
  ChartStyle,
  HouseSystemId,
  JournalEntryPlaintext,
  JournalPredictionSnapshot,
  NodeMode,
  OutcomeGrade,
  PredictionStatus,
} from '../shared/types';

interface JournalStatementEnvelopeV2 {
  __v: 2;
  statement: string;
  predictionSnapshot?: JournalPredictionSnapshot;
}

function encodeJournalStatementPayload(
  statement: string,
  predictionSnapshot?: JournalPredictionSnapshot,
): string {
  const cleanStatement = statement.trim().slice(0, 3200);
  if (!predictionSnapshot) return cleanStatement;
  const payload: JournalStatementEnvelopeV2 = {
    __v: 2,
    statement: cleanStatement,
    predictionSnapshot,
  };
  return JSON.stringify(payload).slice(0, 4000);
}

function decodeJournalStatementPayload(raw: string): {
  statement: string;
  predictionSnapshot?: JournalPredictionSnapshot;
} {
  const trimmed = raw.trim();
  if (trimmed.startsWith('{') && trimmed.includes('"__v":2')) {
    try {
      const parsed = JSON.parse(trimmed) as Partial<JournalStatementEnvelopeV2>;
      if (parsed.__v === 2 && typeof parsed.statement === 'string') {
        return {
          statement: parsed.statement,
          predictionSnapshot: parsed.predictionSnapshot,
        };
      }
    } catch {
      // Fallback to raw plain-text statement
    }
  }
  return { statement: raw };
}

interface JournalOutcomeEnvelopeV2 {
  __v: 2;
  notes: string;
  outcomeGrade?: OutcomeGrade;
  gradedBlind?: boolean;
  actualEventDate?: string;
}

function encodeJournalOutcomePayload(
  notes: string,
  outcomeGrade?: OutcomeGrade,
  gradedBlind?: boolean,
  actualEventDate?: string,
): string {
  const cleanNotes = notes.trim().slice(0, 3400);
  const cleanDate =
    actualEventDate && /^\d{4}-\d{2}-\d{2}$/.test(actualEventDate.trim())
      ? actualEventDate.trim()
      : undefined;
  if (!outcomeGrade && !gradedBlind && !cleanDate) return cleanNotes;
  const payload: JournalOutcomeEnvelopeV2 = {
    __v: 2,
    notes: cleanNotes,
    outcomeGrade,
    gradedBlind,
    ...(cleanDate ? { actualEventDate: cleanDate } : {}),
  };
  return JSON.stringify(payload).slice(0, 4000);
}

function decodeJournalOutcomePayload(
  raw: string,
  fallbackStatus: PredictionStatus,
): {
  outcomeNotes: string;
  outcomeGrade?: OutcomeGrade;
  gradedBlind?: boolean;
  actualEventDate?: string;
} {
  const trimmed = raw.trim();
  if (trimmed.startsWith('{') && trimmed.includes('"__v":2')) {
    try {
      const parsed = JSON.parse(trimmed) as Partial<JournalOutcomeEnvelopeV2>;
      if (parsed.__v === 2 && typeof parsed.notes === 'string') {
        return {
          outcomeNotes: parsed.notes,
          outcomeGrade: parsed.outcomeGrade,
          gradedBlind: parsed.gradedBlind,
          actualEventDate:
            typeof parsed.actualEventDate === 'string' &&
            /^\d{4}-\d{2}-\d{2}$/.test(parsed.actualEventDate)
              ? parsed.actualEventDate
              : undefined,
        };
      }
    } catch {
      // Fallback to raw outcome notes
    }
  }
  const inferredGrade: OutcomeGrade | undefined =
    fallbackStatus === 'hit'
      ? 'hit'
      : fallbackStatus === 'miss'
        ? 'miss'
        : fallbackStatus === 'unclear'
          ? 'unclear'
          : undefined;
  return { outcomeNotes: raw, outcomeGrade: inferredGrade };
}

export interface UserPreferencesDoc extends VaultMetadata {
  ownerId: string;
  defaultChartStyle: ChartStyle;
  defaultAyanamsa: AyanamsaId;
  defaultHouseSystem: HouseSystemId;
  defaultNodeMode: NodeMode;
}

const VALID_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;

function assertValidDocId(id: string): string {
  const clean = id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  if (!VALID_ID_RE.test(clean)) {
    throw new Error('Invalid document identifier.');
  }
  return clean;
}

function timestampToIso(ts: unknown): string {
  if (ts instanceof Timestamp) {
    return ts.toDate().toISOString();
  }
  if (typeof ts === 'string') return ts;
  return new Date().toISOString();
}

export async function fetchUserProfile(uid: string): Promise<UserPreferencesDoc | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      ownerId: String(d.ownerId),
      vaultSalt: String(d.vaultSalt),
      vaultVerifier: String(d.vaultVerifier),
      vaultIv: String(d.vaultIv),
      vaultIterations: Number(d.vaultIterations),
      defaultChartStyle: (d.defaultChartStyle as ChartStyle) || 'north',
      defaultAyanamsa: (d.defaultAyanamsa as AyanamsaId) || 'lahiri',
      defaultHouseSystem: (d.defaultHouseSystem as HouseSystemId) || 'whole_sign',
      defaultNodeMode: (d.defaultNodeMode as NodeMode) || 'true',
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function createUserProfile(
  uid: string,
  vaultMeta: VaultMetadata,
  prefs: {
    defaultChartStyle: ChartStyle;
    defaultAyanamsa: AyanamsaId;
    defaultHouseSystem: HouseSystemId;
    defaultNodeMode: NodeMode;
  },
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await setDoc(doc(db, 'users', uid), {
      ownerId: uid,
      vaultSalt: vaultMeta.vaultSalt.slice(0, 64),
      vaultVerifier: vaultMeta.vaultVerifier.slice(0, 512),
      vaultIv: vaultMeta.vaultIv.slice(0, 64),
      vaultIterations: vaultMeta.vaultIterations,
      defaultChartStyle: prefs.defaultChartStyle,
      defaultAyanamsa: prefs.defaultAyanamsa,
      defaultHouseSystem: prefs.defaultHouseSystem,
      defaultNodeMode: prefs.defaultNodeMode,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function saveEncryptedChart(
  uid: string,
  key: CryptoKey,
  chart: ChartProfilePlaintext,
): Promise<void> {
  const chartId = assertValidDocId(chart.id);
  const path = `users/${uid}/charts/${chartId}`;
  if (!chart.isSelf && !chart.subjectConsentRecorded) {
    throw new Error('Explicit subject consent is required before saving another person’s chart.');
  }

  const blob = await encryptJson(key, chart);
  if (blob.ciphertext.length > 32768) {
    throw new Error('Chart payload exceeds maximum encrypted storage size.');
  }

  const chartRef = doc(db, 'users', uid, 'charts', chartId);
  try {
    const existingSnap = await getDoc(chartRef);
    if (existingSnap.exists()) {
      await updateDoc(chartRef, {
        isSelf: Boolean(chart.isSelf),
        subjectConsentRecorded: Boolean(chart.subjectConsentRecorded),
        researchConsentOptIn: Boolean(chart.researchConsentOptIn),
        encryptedPayload: blob.ciphertext,
        iv: blob.iv,
        schemaVersion: 1,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(chartRef, {
        ownerId: uid,
        isSelf: Boolean(chart.isSelf),
        subjectConsentRecorded: Boolean(chart.subjectConsentRecorded),
        researchConsentOptIn: Boolean(chart.researchConsentOptIn),
        encryptedPayload: blob.ciphertext,
        iv: blob.iv,
        schemaVersion: 1,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      // Record immutable consent audit entries on initial save if third-party or research opt-in granted
      if (!chart.isSelf && chart.subjectConsentRecorded) {
        const consentId = assertValidDocId(`c_tp_${chartId}_${Date.now()}`);
        await setDoc(doc(db, 'users', uid, 'consents', consentId), {
          ownerId: uid,
          chartId,
          consentType: 'third_party_chart',
          granted: true,
          recordedAt: serverTimestamp(),
        });
      }
      if (chart.researchConsentOptIn) {
        const researchId = assertValidDocId(`c_res_${chartId}_${Date.now()}`);
        await setDoc(doc(db, 'users', uid, 'consents', researchId), {
          ownerId: uid,
          chartId,
          consentType: 'research_opt_in',
          granted: true,
          recordedAt: serverTimestamp(),
        });
      }
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function listEncryptedCharts(
  uid: string,
  key: CryptoKey,
): Promise<ChartProfilePlaintext[]> {
  const path = `users/${uid}/charts`;
  try {
    const q = query(
      collection(db, 'users', uid, 'charts'),
      where('ownerId', '==', uid),
      limit(100),
    );
    const snap = await getDocs(q);
    const results: ChartProfilePlaintext[] = [];
    for (const d of snap.docs) {
      const data = d.data();
      try {
        const plain = await decryptJson<ChartProfilePlaintext>(key, {
          ciphertext: String(data.encryptedPayload),
          iv: String(data.iv),
        });
        results.push({
          ...plain,
          id: d.id,
          createdAtIso: timestampToIso(data.createdAt),
          updatedAtIso: timestampToIso(data.updatedAt),
        });
      } catch {
        // Skip unreadable entries encrypted with a rotated key
      }
    }
    return results.sort((a, b) => b.updatedAtIso.localeCompare(a.updatedAtIso));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function deleteEncryptedChart(uid: string, chartId: string): Promise<void> {
  const cleanId = assertValidDocId(chartId);
  const path = `users/${uid}/charts/${cleanId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'charts', cleanId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function createEncryptedJournalEntry(
  uid: string,
  key: CryptoKey,
  entry: JournalEntryPlaintext,
): Promise<void> {
  const entryId = assertValidDocId(entry.id);
  const chartId = assertValidDocId(entry.chartId);
  const path = `users/${uid}/journalEntries/${entryId}`;

  const encodedPayload = encodeJournalStatementPayload(
    entry.statement,
    entry.predictionSnapshot,
  );
  const stmtBlob = await encryptText(key, encodedPayload);
  try {
    await setDoc(doc(db, 'users', uid, 'journalEntries', entryId), {
      ownerId: uid,
      chartId,
      category: entry.category.trim().slice(0, 40),
      techniqueUsed: entry.techniqueUsed.trim().slice(0, 80),
      sourceCitation: entry.sourceCitation.trim().slice(0, 200),
      targetStartDate: entry.targetStartDate.trim().slice(0, 16),
      targetEndDate: entry.targetEndDate.trim().slice(0, 16),
      priorProbability: Math.min(0.95, Math.max(0.05, Number(entry.priorProbability))),
      status: 'pending',
      encryptedStatement: stmtBlob.ciphertext,
      statementIv: stmtBlob.iv,
      encryptedOutcomeNotes: '',
      outcomeIv: '',
      loggedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function resolveEncryptedJournalEntry(
  uid: string,
  key: CryptoKey,
  entryId: string,
  statusOrGrade: Exclude<PredictionStatus, 'pending'> | OutcomeGrade,
  outcomeNotes: string,
  gradedBlind?: boolean,
  actualEventDate?: string,
): Promise<void> {
  const cleanId = assertValidDocId(entryId);
  const path = `users/${uid}/journalEntries/${cleanId}`;

  // Firestore security rules strictly allow status in ['hit', 'miss', 'unclear'].
  // Granular grades ('partial', 'no_call') map to top-level 'unclear' while persisting exact outcomeGrade in encryptedOutcomeNotes.
  const firestoreStatus: Exclude<PredictionStatus, 'pending'> =
    statusOrGrade === 'hit'
      ? 'hit'
      : statusOrGrade === 'miss'
        ? 'miss'
        : 'unclear';
  const outcomeGrade: OutcomeGrade = statusOrGrade as OutcomeGrade;

  const encodedOutcome = encodeJournalOutcomePayload(
    outcomeNotes,
    outcomeGrade,
    gradedBlind,
    actualEventDate,
  );
  const notesBlob = encodedOutcome
    ? await encryptText(key, encodedOutcome)
    : { ciphertext: '', iv: '' };

  try {
    await updateDoc(doc(db, 'users', uid, 'journalEntries', cleanId), {
      status: firestoreStatus,
      encryptedOutcomeNotes: notesBlob.ciphertext,
      outcomeIv: notesBlob.iv,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function updateEncryptedJournalEntry(
  uid: string,
  key: CryptoKey,
  entry: JournalEntryPlaintext,
): Promise<void> {
  const cleanId = assertValidDocId(entry.id);
  const path = `users/${uid}/journalEntries/${cleanId}`;

  const encodedPayload = encodeJournalStatementPayload(
    entry.statement,
    entry.predictionSnapshot,
  );
  const stmtBlob = await encryptText(key, encodedPayload);

  try {
    await updateDoc(doc(db, 'users', uid, 'journalEntries', cleanId), {
      category: entry.category.trim().slice(0, 40),
      techniqueUsed: entry.techniqueUsed.trim().slice(0, 80),
      sourceCitation: entry.sourceCitation.trim().slice(0, 200),
      targetStartDate: entry.targetStartDate.trim().slice(0, 16),
      targetEndDate: entry.targetEndDate.trim().slice(0, 16),
      priorProbability: Math.min(0.95, Math.max(0.05, Number(entry.priorProbability))),
      encryptedStatement: stmtBlob.ciphertext,
      statementIv: stmtBlob.iv,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteEncryptedJournalEntry(
  uid: string,
  entryId: string,
): Promise<void> {
  const cleanId = assertValidDocId(entryId);
  const path = `users/${uid}/journalEntries/${cleanId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'journalEntries', cleanId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function listEncryptedJournalEntries(
  uid: string,
  key: CryptoKey,
  chartNameMap: Map<string, string>,
): Promise<JournalEntryPlaintext[]> {
  const path = `users/${uid}/journalEntries`;
  try {
    const q = query(
      collection(db, 'users', uid, 'journalEntries'),
      where('ownerId', '==', uid),
      limit(100),
    );
    const snap = await getDocs(q);
    const results: JournalEntryPlaintext[] = [];
    for (const d of snap.docs) {
      const data = d.data();
      try {
        const decryptedRaw = await decryptText(key, {
          ciphertext: String(data.encryptedStatement),
          iv: String(data.statementIv),
        });
        const { statement, predictionSnapshot } = decodeJournalStatementPayload(decryptedRaw);
        const firestoreStatus = data.status as PredictionStatus;
        let outcomeRaw = '';
        if (data.encryptedOutcomeNotes && data.outcomeIv) {
          outcomeRaw = await decryptText(key, {
            ciphertext: String(data.encryptedOutcomeNotes),
            iv: String(data.outcomeIv),
          });
        }
        const { outcomeNotes, outcomeGrade, gradedBlind, actualEventDate } =
          decodeJournalOutcomePayload(outcomeRaw, firestoreStatus);
        const chartId = String(data.chartId);
        results.push({
          id: d.id,
          chartId,
          chartName: chartNameMap.get(chartId) ?? chartId,
          loggedAtIso: timestampToIso(data.loggedAt),
          targetStartDate: String(data.targetStartDate),
          targetEndDate: String(data.targetEndDate),
          category: String(data.category),
          techniqueUsed: String(data.techniqueUsed),
          sourceCitation: String(data.sourceCitation),
          priorProbability: Number(data.priorProbability),
          statement,
          predictionSnapshot,
          status: firestoreStatus,
          outcomeGrade,
          gradedBlind,
          actualEventDate,
          outcomeNotes,
          resolvedAtIso:
            firestoreStatus !== 'pending' ? timestampToIso(data.updatedAt) : undefined,
          updatedAtIso: timestampToIso(data.updatedAt),
        });
      } catch {
        // Skip undecryptable entries
      }
    }
    return results.sort((a, b) => b.loggedAtIso.localeCompare(a.loggedAtIso));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}
