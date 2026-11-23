const TARGET_BRANCHES = Object.freeze({
  development: 'br-billowing-cherry-a11u5dsk',
  production: 'br-quiet-tooth-a1qh85gb',
});

export function resolveMigrationTarget({ target, expectedBranchId, productionApproval }) {
  if (!Object.prototype.hasOwnProperty.call(TARGET_BRANCHES, target)) {
    throw new Error('MIGRATION_TARGET harus development atau production.');
  }

  const branchId = TARGET_BRANCHES[target];
  if (expectedBranchId !== branchId) {
    throw new Error(`Branch Neon tidak cocok untuk target ${target}; migrasi dihentikan.`);
  }

  if (target === 'production'
    && productionApproval !== 'I_HAVE_VERIFIED_BACKUP_AND_REHEARSAL') {
    throw new Error('Migrasi Production memerlukan ALLOW_PRODUCTION_MIGRATIONS=I_HAVE_VERIFIED_BACKUP_AND_REHEARSAL.');
  }

  return Object.freeze({ target, branchId });
}
