import { describe, expect, it, vi } from 'vitest';
import { installUnsavedChangesWarning, needsUnloadWarning } from '../src/ui/navigation-guards.ts';
import type { StatusSimpan } from '../src/state/store.ts';

describe('unsaved changes navigation guard', () => {
  it.each<StatusSimpan>(['ada-perubahan', 'menyimpan'])('warns when status is %s', (status) => {
    expect(needsUnloadWarning(status)).toBe(true);
  });
  it.each<StatusSimpan>(['siap', 'tersimpan', 'gagal'])('does not warn for %s', (status) => {
    expect(needsUnloadWarning(status)).toBe(false);
  });
  it('registers and removes beforeunload handler and reads status at event time', () => {
    const target = new EventTarget() as Window;
    let status: StatusSimpan = 'tersimpan';
    const remove = installUnsavedChangesWarning(target, () => status);
    const safe = new Event('beforeunload', { cancelable: true });
    target.dispatchEvent(safe);
    expect(safe.defaultPrevented).toBe(false);
    status = 'menyimpan';
    const pending = new Event('beforeunload', { cancelable: true });
    target.dispatchEvent(pending);
    expect(pending.defaultPrevented).toBe(true);
    remove();
    const after = new Event('beforeunload', { cancelable: true });
    target.dispatchEvent(after);
    expect(after.defaultPrevented).toBe(false);
  });
});
