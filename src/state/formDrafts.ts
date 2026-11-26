import { useEffect, useRef, useState } from 'react';
import { db } from '../db/database.ts';

export interface FormDraftRecord<T = unknown> {
  id: string;
  updatedAt: string;
  payload: T;
}

export async function bacaDraft<T>(id: string): Promise<FormDraftRecord<T> | undefined> {
  return db.formDrafts.get(id) as Promise<FormDraftRecord<T> | undefined>;
}

export async function simpanDraft<T>(id: string, payload: T): Promise<void> {
  await db.formDrafts.put({ id, updatedAt: new Date().toISOString(), payload });
}

export async function hapusDraft(id: string): Promise<void> {
  await db.formDrafts.delete(id);
}

/**
 * Stores only editable form state in the existing local IndexedDB database.
 * Drafts never enter the canonical application snapshot or Neon sync path.
 */
export function useFormDraft<T>(
  id: string,
  value: T,
  setValue: (value: T) => void,
  enabled = true,
  shouldPersist = true,
) {
  const [ready, setReady] = useState(false);
  const [restored, setRestored] = useState(false);
  const hydrated = useRef(false);

  useEffect(() => {
    let active = true;
    setReady(false);
    setRestored(false);
    hydrated.current = false;
    if (!enabled) {
      setReady(true);
      return () => { active = false; };
    }
    void bacaDraft<T>(id).then((record) => {
      if (!active) return;
      if (record) {
        setValue(record.payload);
        setRestored(true);
      }
    }).catch((error: unknown) => {
      console.error('[form-draft] gagal memuat draft', error);
    }).finally(() => {
      if (active) {
        hydrated.current = true;
        setReady(true);
      }
    });
    return () => { active = false; };
  }, [id, enabled, setValue]);

  useEffect(() => {
    if (!enabled || !shouldPersist || !ready || !hydrated.current) return;
    // Persist each committed React value immediately; a debounce cleanup would
    // cancel the last write when the operator navigates to another screen.
    void simpanDraft(id, value).catch((error: unknown) => {
      console.error('[form-draft] gagal menyimpan draft', error);
    });
  }, [id, value, enabled, shouldPersist, ready]);

  const clearDraft = async () => {
    await hapusDraft(id);
    setRestored(false);
  };

  return { draftReady: ready, draftRestored: restored, clearDraft };
}
