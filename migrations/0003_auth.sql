-- Migrasi 0003: Tabel Akun Karyawan dan Sesi Login
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  nama_lengkap TEXT NOT NULL,
  jabatan TEXT NOT NULL,
  unit TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin', 'staff')),
  password_hash TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions (user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions (expires_at);

INSERT OR IGNORE INTO users (
  id, username, nama_lengkap, jabatan, unit, role, password_hash, created_at
) VALUES (
  'usr-tu-kebonagung',
  'kebonagung.tu@gmail.com',
  'Tata Usaha Puskesmas Kebonagung',
  'Kasubbag Tata Usaha',
  'Tata Usaha',
  'admin',
  'pbkdf2_sha256$100000$428bdb03a9d3cbdf865eff414aa1c37a$1c4894b3374ccb804a0ff3381b683538d1c79d1b4fec7e2751312abc198f72cd',
  '2026-12-13T00:00:00.000Z'
);
