import { describe, expect, it } from 'vitest';
import { resolveMigrationTarget } from '../scripts/migration-target.js';

describe('resolveMigrationTarget', () => {
  it('allows only the exact Development branch', () => {
    expect(resolveMigrationTarget({
      target: 'development',
      expectedBranchId: 'br-billowing-cherry-a11u5dsk',
    })).toEqual({
      target: 'development',
      branchId: 'br-billowing-cherry-a11u5dsk',
    });
  });

  it('rejects unknown targets', () => {
    expect(() => resolveMigrationTarget({
      target: 'staging',
      expectedBranchId: 'br-billowing-cherry-a11u5dsk',
    })).toThrow(/development atau production/);
  });

  it('rejects a branch mismatch even when the target is valid', () => {
    expect(() => resolveMigrationTarget({
      target: 'production',
      expectedBranchId: 'br-billowing-cherry-a11u5dsk',
      productionApproval: 'I_HAVE_VERIFIED_BACKUP_AND_REHEARSAL',
    })).toThrow(/tidak cocok/);
  });

  it('blocks Production unless the explicit backup and rehearsal gate is set', () => {
    expect(() => resolveMigrationTarget({
      target: 'production',
      expectedBranchId: 'br-quiet-tooth-a1qh85gb',
    })).toThrow(/ALLOW_PRODUCTION_MIGRATIONS/);
  });

  it('allows Production only with the exact branch and explicit gate', () => {
    expect(resolveMigrationTarget({
      target: 'production',
      expectedBranchId: 'br-quiet-tooth-a1qh85gb',
      productionApproval: 'I_HAVE_VERIFIED_BACKUP_AND_REHEARSAL',
    })).toEqual({
      target: 'production',
      branchId: 'br-quiet-tooth-a1qh85gb',
    });
  });
});
