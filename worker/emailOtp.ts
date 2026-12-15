export function generateSixDigitOtp(): string {
  const arr = new Uint32Array(1);
  globalThis.crypto.getRandomValues(arr);
  const code = arr[0] % 1000000;
  return String(code).padStart(6, '0');
}

export async function hashEmailOtp(email: string, code: string): Promise<string> {
  const input = `${email.trim().toLowerCase()}:${code}`;
  const digest = await globalThis.crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(input)
  );
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function constantTimeStringEqual(a: string, b: string): Promise<boolean> {
  const enc = new TextEncoder();
  const [ha, hb] = await Promise.all([
    globalThis.crypto.subtle.digest('SHA-256', enc.encode(a)),
    globalThis.crypto.subtle.digest('SHA-256', enc.encode(b)),
  ]);
  const ba = new Uint8Array(ha);
  const bb = new Uint8Array(hb);
  let diff = 0;
  for (let i = 0; i < ba.length; i++) {
    diff |= ba[i] ^ bb[i];
  }
  return diff === 0;
}

export async function sendAdminOtpEmail(params: {
  apiKey: string;
  from: string;
  toEmail: string;
  recipientName: string;
  otpCode: string;
}): Promise<void> {
  const safeName = params.recipientName.replace(/[<>&"']/g, '');
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${params.apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: params.from,
      to: [params.toEmail],
      subject: 'Kode Verifikasi Masuk Admin — Arsip Surat dan Notulen Puskesmas Kebonagung',
      text: `Halo ${safeName},\n\nKode verifikasi masuk Admin Anda adalah: ${params.otpCode}\nKode ini berlaku selama 10 menit dan hanya dapat digunakan satu kali.\n\nUPTD Puskesmas Kebonagung`,
      html: `<div style="font-family:sans-serif;max-width:480px;padding:24px;color:#0f172a;">
        <h2 style="margin:0 0 8px;font-size:18px;">Arsip Surat dan Notulen — UPTD Puskesmas Kebonagung</h2>
        <p style="margin:0 0 16px;font-size:14px;color:#475569;">Halo ${safeName}, gunakan kode 6 digit berikut untuk masuk sebagai Admin:</p>
        <div style="font-family:monospace;font-size:28px;font-weight:700;letter-spacing:6px;padding:14px 20px;background:#f1f5f9;border-radius:8px;display:inline-block;">${params.otpCode}</div>
        <p style="margin:16px 0 0;font-size:12px;color:#64748b;">Kode berlaku selama 10 menit. Jangan bagikan kode ini kepada siapa pun.</p>
      </div>`,
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Pengiriman email gagal (${res.status}): ${errText.slice(0, 120)}`);
  }
}
