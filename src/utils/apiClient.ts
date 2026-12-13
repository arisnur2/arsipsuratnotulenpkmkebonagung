import type {
  EmployeeUser,
  LaporanRapatRecord,
  NotulenRecord,
  PuskesmasArchiveStore,
  StatusRTL,
  SuratRecord,
  UnitPuskesmas,
} from '../types/archive';

let inMemoryAuthToken: string | null = null;
let unauthorizedHandler: (() => void) | null = null;

export function setInMemoryAuthToken(token: string | null): void {
  inMemoryAuthToken = token;
}

export function setUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler;
}

async function requestJson<T>(
  url: string,
  init?: RequestInit,
  skipUnauthorizedHook = false
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((init?.headers as Record<string, string> | undefined) ?? {}),
  };

  if (inMemoryAuthToken) {
    headers.Authorization = `Bearer ${inMemoryAuthToken}`;
  }

  const res = await fetch(url, {
    ...init,
    headers,
  });

  const payload = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    if (res.status === 401 && !skipUnauthorizedHook && unauthorizedHandler) {
      unauthorizedHandler();
    }
    throw new Error(payload.error || `Gagal memproses permintaan (${res.status}).`);
  }
  return payload;
}

export async function apiLogin(
  username: string,
  password: string
): Promise<{ token: string; user: EmployeeUser }> {
  return requestJson<{ token: string; user: EmployeeUser }>(
    '/api/auth/login',
    {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    },
    true
  );
}

export async function apiLogout(): Promise<void> {
  try {
    await requestJson('/api/auth/logout', { method: 'POST' }, true);
  } finally {
    inMemoryAuthToken = null;
  }
}

export async function apiChangePassword(
  currentPassword: string,
  newPassword: string
): Promise<void> {
  await requestJson('/api/auth/change-password', {
    method: 'POST',
    body: JSON.stringify({ currentPassword, newPassword }),
  });
}

export async function apiListUsers(): Promise<EmployeeUser[]> {
  const res = await requestJson<{ users: EmployeeUser[] }>('/api/users', { method: 'GET' });
  return res.users;
}

export async function apiCreateUser(input: {
  username: string;
  namaLengkap: string;
  jabatan: string;
  unit: UnitPuskesmas;
  role: 'admin' | 'staff';
  password: string;
}): Promise<EmployeeUser> {
  const res = await requestJson<{ ok: boolean; user: EmployeeUser }>('/api/users', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return res.user;
}

export async function apiDeleteUser(id: string): Promise<void> {
  await requestJson(`/api/users/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export async function apiFetchArchive(): Promise<PuskesmasArchiveStore> {
  return requestJson<PuskesmasArchiveStore>('/api/archive', { method: 'GET' });
}

export async function apiSaveNotulen(record: NotulenRecord): Promise<void> {
  await requestJson('/api/notulen', {
    method: 'PUT',
    body: JSON.stringify(record),
  });
}

export async function apiDeleteNotulen(id: string): Promise<void> {
  await requestJson(`/api/notulen/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function apiUpdateRtlStatus(
  notulenId: string,
  rtlId: string,
  status: StatusRTL
): Promise<void> {
  await requestJson(
    `/api/notulen/${encodeURIComponent(notulenId)}/rtl/${encodeURIComponent(rtlId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }
  );
}

export async function apiSaveLaporan(record: LaporanRapatRecord): Promise<void> {
  await requestJson('/api/laporan', {
    method: 'PUT',
    body: JSON.stringify(record),
  });
}

export async function apiDeleteLaporan(id: string): Promise<void> {
  await requestJson(`/api/laporan/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function apiSaveSurat(record: SuratRecord): Promise<void> {
  await requestJson('/api/surat', {
    method: 'PUT',
    body: JSON.stringify(record),
  });
}

export async function apiDeleteSurat(id: string): Promise<void> {
  await requestJson(`/api/surat/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function apiImportArchive(
  store: PuskesmasArchiveStore
): Promise<PuskesmasArchiveStore> {
  const res = await requestJson<{ ok: boolean; data: PuskesmasArchiveStore }>('/api/import', {
    method: 'POST',
    body: JSON.stringify(store),
  });
  return res.data;
}

export async function apiResetArchive(): Promise<PuskesmasArchiveStore> {
  const res = await requestJson<{ ok: boolean; data: PuskesmasArchiveStore }>('/api/reset', {
    method: 'POST',
  });
  return res.data;
}
