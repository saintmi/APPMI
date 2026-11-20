CREATE TABLE IF NOT EXISTS settings (
  id INTEGER PRIMARY KEY,
  nama_lingkungan TEXT NOT NULL DEFAULT '',
  daftar_kub JSONB NOT NULL DEFAULT '[]'::jsonb,
  tahun_statistik INTEGER NOT NULL DEFAULT 2026,
  tanggal_acuan TEXT NOT NULL DEFAULT '31/12/2026',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT settings_single_row CHECK (id = 1)
);

CREATE TABLE IF NOT EXISTS kk (
  id TEXT PRIMARY KEY,
  nomor_kk TEXT NOT NULL DEFAULT '',
  nama_kepala_keluarga TEXT NOT NULL DEFAULT '',
  alamat TEXT NOT NULL DEFAULT '',
  kub TEXT NOT NULL DEFAULT '',
  rt_rw TEXT,
  kode_pos TEXT,
  desa_kelurahan TEXT,
  kecamatan TEXT,
  kabupaten_kota TEXT,
  provinsi TEXT,
  tanggal_dikeluarkan TEXT,
  file_sumber TEXT,
  nama_file_scan TEXT,
  confidence_ocr DOUBLE PRECISION,
  catatan_verifikasi TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS umat (
  id TEXT PRIMARY KEY,
  id_kk TEXT REFERENCES kk(id) ON DELETE SET NULL,
  nama TEXT NOT NULL DEFAULT '',
  jenis_kelamin TEXT NOT NULL DEFAULT '',
  tanggal_lahir TEXT NOT NULL DEFAULT '',
  agama TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT '',
  kub TEXT NOT NULL DEFAULT '',
  alamat TEXT NOT NULL DEFAULT '',
  nik TEXT,
  tempat_lahir TEXT,
  pendidikan TEXT,
  pekerjaan TEXT,
  golongan_darah TEXT,
  status_perkawinan TEXT,
  tanggal_perkawinan TEXT,
  status_hubungan_keluarga TEXT,
  kewarganegaraan TEXT,
  nama_ayah TEXT,
  nama_ibu TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS peristiwa (
  id TEXT PRIMARY KEY,
  jenis TEXT NOT NULL,
  id_umat TEXT REFERENCES umat(id) ON DELETE CASCADE,
  nama TEXT NOT NULL DEFAULT '',
  lingkungan TEXT NOT NULL DEFAULT '',
  jenis_kelamin TEXT NOT NULL DEFAULT '',
  tanggal_lahir TEXT NOT NULL DEFAULT '',
  tanggal TEXT,
  keterangan TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS riwayat_pindah_alamat (
  id TEXT PRIMARY KEY,
  id_umat TEXT REFERENCES umat(id) ON DELETE CASCADE,
  tanggal TEXT NOT NULL DEFAULT '',
  alamat_lama TEXT NOT NULL DEFAULT '',
  kub_lama TEXT NOT NULL DEFAULT '',
  alamat_baru TEXT NOT NULL DEFAULT '',
  kub_baru TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS audit_log (
  id BIGSERIAL PRIMARY KEY,
  waktu TEXT NOT NULL,
  aksi TEXT NOT NULL,
  entitas TEXT NOT NULL,
  id_entitas TEXT NOT NULL,
  sebelum JSONB,
  sesudah JSONB
);

CREATE TABLE IF NOT EXISTS penanda (
  id TEXT PRIMARY KEY,
  jenis TEXT NOT NULL,
  pesan TEXT NOT NULL DEFAULT '',
  entitas TEXT NOT NULL DEFAULT '',
  id_entitas TEXT NOT NULL DEFAULT '',
  aktif BOOLEAN NOT NULL DEFAULT true,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS keputusan_duplikat (
  id_pasangan TEXT PRIMARY KEY,
  id_a TEXT NOT NULL,
  id_b TEXT NOT NULL,
  keputusan TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS lampiran (
  id TEXT PRIMARY KEY,
  entitas TEXT NOT NULL,
  id_entitas TEXT NOT NULL,
  nama TEXT NOT NULL,
  tipe TEXT NOT NULL,
  ukuran BIGINT NOT NULL DEFAULT 0,
  sumber TEXT NOT NULL DEFAULT 'lokal',
  id_drive TEXT,
  diunggah_pada TEXT NOT NULL,
  data_base64 TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS storage_objects (
  id TEXT PRIMARY KEY,
  owner_type TEXT NOT NULL,
  owner_id TEXT NOT NULL,
  bucket TEXT NOT NULL,
  object_key TEXT NOT NULL UNIQUE,
  file_name TEXT NOT NULL,
  content_type TEXT,
  size BIGINT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS app_users (
  username TEXT PRIMARY KEY,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'admin',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS auth_login_attempts (
  key_hash TEXT PRIMARY KEY,
  attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  window_started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  blocked_until TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS auth_login_attempts_blocked_until_idx
  ON auth_login_attempts (blocked_until)
  WHERE blocked_until IS NOT NULL;

ALTER TABLE lampiran ADD COLUMN IF NOT EXISTS kategori_dokumen TEXT NOT NULL DEFAULT 'LAINNYA';
ALTER TABLE lampiran ADD COLUMN IF NOT EXISTS status_verifikasi TEXT NOT NULL DEFAULT 'MENUNGGU';
ALTER TABLE lampiran ADD COLUMN IF NOT EXISTS confidence_ocr DOUBLE PRECISION;
ALTER TABLE lampiran ADD COLUMN IF NOT EXISTS sumber_data TEXT NOT NULL DEFAULT 'UNGGAH';
ALTER TABLE lampiran ADD COLUMN IF NOT EXISTS sha256 TEXT;
ALTER TABLE lampiran ADD COLUMN IF NOT EXISTS catatan_verifikasi TEXT;
ALTER TABLE lampiran ADD COLUMN IF NOT EXISTS diverifikasi_oleh TEXT;
ALTER TABLE lampiran ADD COLUMN IF NOT EXISTS diverifikasi_pada TIMESTAMPTZ;
CREATE INDEX IF NOT EXISTS lampiran_status_verifikasi_idx ON lampiran(status_verifikasi);
CREATE INDEX IF NOT EXISTS lampiran_kategori_dokumen_idx ON lampiran(kategori_dokumen);

ALTER TABLE lampiran ADD CONSTRAINT lampiran_confidence_ocr_range
  CHECK (confidence_ocr IS NULL OR confidence_ocr BETWEEN 0 AND 100);
ALTER TABLE lampiran ADD CONSTRAINT lampiran_sha256_format
  CHECK (sha256 IS NULL OR sha256 ~ '^[a-f0-9]{64}$');
ALTER TABLE lampiran ADD CONSTRAINT lampiran_verified_has_reviewer
  CHECK (status_verifikasi <> 'TERVERIFIKASI' OR (diverifikasi_oleh IS NOT NULL AND diverifikasi_pada IS NOT NULL));
