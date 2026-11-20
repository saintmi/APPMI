// Semua panggilan Gemini melewati backend terautentikasi; API key tidak pernah berada di browser.
export interface OpsiPanggilan {
  modelId: string;
  kunci?: string;
  prompt: string;
  responseMimeType?: 'application/json' | 'text/plain';
  timeoutMs?: number;
}

export async function panggilGemini(opts: OpsiPanggilan): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs ?? 30_000);
  try {
    const res = await fetch('/api/llm', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({ action: 'generate', modelId: opts.modelId, prompt: opts.prompt, responseMimeType: opts.responseMimeType }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `Permintaan LLM gagal (${res.status}).`);
    return typeof data.text === 'string' ? data.text : '';
  } finally { clearTimeout(timer); }
}

export function ekstraksiJSON(teks: string): unknown {
  const bersih = teks.replace(/^```json\\s*/, '').replace(/```\\s*$/, '').trim();
  const mulai = bersih.indexOf('{');
  const akhir = bersih.lastIndexOf('}');
  if (mulai < 0 || akhir < 0) throw new Error('Tidak ada objek JSON dalam respons');
  return JSON.parse(bersih.slice(mulai, akhir + 1));
}
