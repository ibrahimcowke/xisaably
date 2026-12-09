interface IncomingBody {
  model?: string;
  messages?: Array<{ role: string; content: string }>;
  max_tokens?: number;
  temperature?: number;
}

const FALLBACK_MODELS = ['claude-haiku-5.5', 'claude-sonnet-5.5', 'claude-sonnet-5', 'claude-fable-5.2'];

export default async function handler(req: {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  body?: IncomingBody | string;
}, res: {
  status: (code: number) => { json: (data: unknown) => void; end: () => void };
  setHeader: (name: string, value: string) => void;
}) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, x-ai-api-key, x-ai-base-url');

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }

  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const headerKey = Array.isArray(req.headers['x-ai-api-key'])
    ? req.headers['x-ai-api-key'][0]
    : req.headers['x-ai-api-key'];
  const headerBase = Array.isArray(req.headers['x-ai-base-url'])
    ? req.headers['x-ai-base-url'][0]
    : req.headers['x-ai-base-url'];

  const apiKey = (headerKey || process.env.AI_API_KEY || process.env.VITE_AI_API_KEY || '').trim();
  const baseUrl = (headerBase || process.env.AI_BASE_URL || process.env.VITE_AI_BASE_URL || 'https://api.laalaa.me')
    .trim()
    .replace(/\/+$/, '');

  if (!apiKey) {
    res.status(400).json({ error: 'AI API key is not configured.' });
    return;
  }

  let parsedBody: IncomingBody;
  try {
    parsedBody = typeof req.body === 'string' ? (JSON.parse(req.body) as IncomingBody) : (req.body || {});
  } catch {
    res.status(400).json({ error: 'Invalid JSON request body.' });
    return;
  }

  const requestedModel = parsedBody.model || process.env.AI_MODEL || 'claude-haiku-5.5';
  const modelsToTry = [requestedModel, ...FALLBACK_MODELS.filter((m) => m !== requestedModel)];

  let lastStatus = 502;
  let lastError = 'AI service is temporarily unavailable.';

  for (const model of modelsToTry) {
    try {
      const upstream = await fetch(`${baseUrl}/v1/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          messages: parsedBody.messages || [],
          max_tokens: parsedBody.max_tokens ?? 700,
          temperature: parsedBody.temperature ?? 0.3,
        }),
      });

      const data = await upstream.json().catch(() => ({}));
      if (upstream.ok) {
        res.status(200).json(data);
        return;
      }

      lastStatus = upstream.status;
      lastError =
        (data as { error?: { message?: string } })?.error?.message ||
        `Upstream AI returned HTTP ${upstream.status}`;

      // Retry next fallback model only on 503 / 429 / 404 model issues
      if (upstream.status !== 503 && upstream.status !== 429 && upstream.status !== 404) {
        break;
      }
    } catch (err) {
      lastError = err instanceof Error ? err.message : 'Network error connecting to AI provider.';
    }
  }

  res.status(lastStatus).json({ error: lastError });
}
