import type {
  LaporanRapatRecord,
  NotulenRecord,
  PuskesmasArchiveStore,
  StatusRTL,
  SuratRecord,
} from '../types/archive';

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });

  const payload = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    throw new Error(payload.error || `Gagal memproses permintaan (${res.status}).`);
  }
  return payload;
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
