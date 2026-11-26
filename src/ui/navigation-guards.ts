import type { StatusSimpan } from '../state/store.ts';

export function needsUnloadWarning(status: StatusSimpan): boolean {
  return status === 'ada-perubahan' || status === 'menyimpan';
}

export function installUnsavedChangesWarning(
  target: Window,
  getStatus: () => StatusSimpan,
): () => void {
  const onBeforeUnload = (event: BeforeUnloadEvent) => {
    if (!needsUnloadWarning(getStatus())) return;
    event.preventDefault();
    event.returnValue = '';
  };
  target.addEventListener('beforeunload', onBeforeUnload);
  return () => target.removeEventListener('beforeunload', onBeforeUnload);
}
