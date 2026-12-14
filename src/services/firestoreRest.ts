import { FIREBASE_PROJECT_ID } from '../config/firebase';

const BASE_URL = `https://firestore.googleapis.com/v1/projects/${FIREBASE_PROJECT_ID}/databases/(default)/documents`;

export type FirestoreValue =
  | { stringValue: string }
  | { integerValue: string }
  | { doubleValue: number }
  | { booleanValue: boolean }
  | { timestampValue: string }
  | { nullValue: null }
  | { arrayValue: { values?: FirestoreValue[] } }
  | { mapValue: { fields?: Record<string, FirestoreValue> } };

export interface FirestoreDocument {
  name: string;
  fields?: Record<string, FirestoreValue>;
  createTime?: string;
  updateTime?: string;
}

export function decodeValue(val: FirestoreValue | undefined): unknown {
  if (!val) return undefined;
  if ('stringValue' in val) return val.stringValue;
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('booleanValue' in val) return val.booleanValue;
  if ('timestampValue' in val) return val.timestampValue;
  if ('nullValue' in val) return null;
  if ('arrayValue' in val) return (val.arrayValue.values || []).map(decodeValue);
  if ('mapValue' in val) return decodeFields(val.mapValue.fields || {});
  return undefined;
}

export function decodeFields(fields: Record<string, FirestoreValue> = {}): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(fields)) {
    out[k] = decodeValue(v);
  }
  return out;
}

export function encodeValue(val: unknown): FirestoreValue {
  if (val === null || val === undefined) return { nullValue: null };
  if (typeof val === 'boolean') return { booleanValue: val };
  if (typeof val === 'number') {
    return Number.isInteger(val) ? { integerValue: String(val) } : { doubleValue: val };
  }
  if (val instanceof Date) return { timestampValue: val.toISOString() };
  if (typeof val === 'string') {
    // Detect ISO timestamp strings explicitly passed for timestamp fields
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(val)) {
      return { timestampValue: val };
    }
    return { stringValue: val };
  }
  if (Array.isArray(val)) {
    return { arrayValue: { values: val.map(encodeValue) } };
  }
  if (typeof val === 'object') {
    return { mapValue: { fields: encodeFields(val as Record<string, unknown>) } };
  }
  return { stringValue: String(val) };
}

export function encodeFields(obj: Record<string, unknown>): Record<string, FirestoreValue> {
  const fields: Record<string, FirestoreValue> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) {
      fields[k] = encodeValue(v);
    }
  }
  return fields;
}

export async function listCollectionDocs(
  collectionName: string,
  pageSize = 50
): Promise<Array<{ id: string; data: Record<string, unknown>; updateTime?: string }>> {
  const res = await fetch(`${BASE_URL}/${collectionName}?pageSize=${pageSize}`);
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Firestore read failed (${collectionName}): ${res.status} ${errText}`);
  }
  const json = (await res.json()) as { documents?: FirestoreDocument[] };
  if (!json.documents) return [];
  return json.documents.map((d) => ({
    id: d.name.split('/').pop() || '',
    data: decodeFields(d.fields),
    updateTime: d.updateTime,
  }));
}

export async function getSingleDoc(
  collectionName: string,
  docId: string
): Promise<{ id: string; data: Record<string, unknown> } | null> {
  const res = await fetch(`${BASE_URL}/${collectionName}/${encodeURIComponent(docId)}`);
  if (res.status === 404) return null;
  if (!res.ok) {
    throw new Error(`Firestore doc read failed (${collectionName}/${docId}): ${res.status}`);
  }
  const doc = (await res.json()) as FirestoreDocument;
  return {
    id: doc.name.split('/').pop() || docId,
    data: decodeFields(doc.fields),
  };
}

export async function createCollectionDoc(
  collectionName: string,
  payload: Record<string, unknown>,
  customDocId?: string
): Promise<string> {
  const url = customDocId
    ? `${BASE_URL}/${collectionName}?documentId=${encodeURIComponent(customDocId)}`
    : `${BASE_URL}/${collectionName}`;

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fields: encodeFields(payload) }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Firestore write failed (${collectionName}): ${res.status} ${errText}`);
  }
  const created = (await res.json()) as FirestoreDocument;
  return created.name.split('/').pop() || customDocId || '';
}

export async function patchDocumentFields(
  collectionName: string,
  docId: string,
  payload: Record<string, unknown>
): Promise<void> {
  const keys = Object.keys(payload);
  const maskParams = keys.map((k) => `updateMask.fieldPaths=${encodeURIComponent(k)}`).join('&');
  const url = `${BASE_URL}/${collectionName}/${encodeURIComponent(docId)}?${maskParams}`;

  const res = await fetch(url, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fields: encodeFields(payload) }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Firestore update failed (${collectionName}/${docId}): ${res.status} ${errText}`);
  }
}
