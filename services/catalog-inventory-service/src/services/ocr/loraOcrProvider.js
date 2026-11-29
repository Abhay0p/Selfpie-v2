const DEFAULT_TIMEOUT_MS = 3000;

/**
 * Calls the sibling FastAPI LoRA OCR correction backend (POST /api/correct).
 * Designed for OCR/text post-correction; returns null gracefully when
 * LORA_OCR_URL is unset, unreachable, or times out so callers never fail.
 */
export async function correctTextWithLora(rawText) {
  const baseUrl = String(process.env.LORA_OCR_URL || '').trim().replace(/\/+$/, '');
  const text = String(rawText || '').trim();
  if (!baseUrl || !text) {
    return null;
  }

  const timeoutMs = Math.max(500, Number(process.env.LORA_OCR_TIMEOUT_MS) || DEFAULT_TIMEOUT_MS);
  const adapter = String(process.env.LORA_OCR_ADAPTER || '').trim() || undefined;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(`${baseUrl}/api/correct`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        text,
        ...(adapter ? { adapter } : {}),
      }),
    });

    if (!res.ok) {
      return null;
    }

    const data = await res.json().catch(() => null);
    const corrected = typeof data?.corrected === 'string' ? data.corrected.trim() : '';
    if (!corrected) {
      return null;
    }

    return {
      corrected,
      adapter: data.adapter || adapter || 'default',
      latencyMs: data.latency_ms,
    };
  } catch (err) {
    console.warn(`[loraOcrProvider] Skipping LoRA correction (${err.name || 'Error'}): ${err.message}`);
    return null;
  } finally {
    clearTimeout(timer);
  }
}
