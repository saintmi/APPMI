export type ModeImpor = 'tambah' | 'lengkapi' | 'lewati';
export type AksiImpor = 'TAMBAH' | 'LENGKAPI' | 'LEWATI';

/**
 * Explicit import policy:
 * - tambah: always create a new record.
 * - lewati: skip a matched record, otherwise create.
 * - lengkapi: fill only a matched record; never create an unmatched record.
 */
export function putuskanAksiImpor(mode: ModeImpor, adaPasangan: boolean): AksiImpor {
  if (mode === 'tambah') return 'TAMBAH';
  if (mode === 'lewati') return adaPasangan ? 'LEWATI' : 'TAMBAH';
  return adaPasangan ? 'LENGKAPI' : 'LEWATI';
}
