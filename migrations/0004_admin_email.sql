-- Migrasi 0004: Dukungan Login Admin via Email & Kode OTP
CREATE TABLE IF NOT EXISTS email_otps (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  otp_hash TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_email_otps_email ON email_otps (email);
CREATE INDEX IF NOT EXISTS idx_email_otps_expires ON email_otps (expires_at);

INSERT OR IGNORE INTO users (
  id, username, nama_lengkap, jabatan, unit, role, password_hash, created_at
) VALUES (
  'usr-admin-kebonagung',
  'arisnurhidayanto@gmail.com',
  'Admin Puskesmas Kebonagung',
  'Administrator Sistem',
  'Tata Usaha',
  'admin',
  '',
  '2026-12-14T00:00:00.000Z'
);
