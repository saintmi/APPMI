-- APPMI migration 0023: preserve original and compressed attachment provenance separately.
ALTER TABLE lampiran ADD COLUMN IF NOT EXISTS nama_asli TEXT;
ALTER TABLE lampiran ADD COLUMN IF NOT EXISTS tipe_asli TEXT;
ALTER TABLE lampiran ADD COLUMN IF NOT EXISTS ukuran_asli BIGINT CHECK (ukuran_asli IS NULL OR ukuran_asli >= 0);
ALTER TABLE lampiran ADD COLUMN IF NOT EXISTS sha256_asli TEXT CHECK (sha256_asli IS NULL OR sha256_asli ~ '^[a-f0-9]{64}$');
ALTER TABLE lampiran ADD COLUMN IF NOT EXISTS profil_kompresi TEXT;
ALTER TABLE lampiran ADD COLUMN IF NOT EXISTS dikompresi_pada TIMESTAMPTZ;
