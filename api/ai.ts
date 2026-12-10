interface ChatMessage {
  role: string;
  content: string;
}

interface IncomingBody {
  model?: string;
  messages?: ChatMessage[];
  max_tokens?: number;
  temperature?: number;
}

const GEMINI_FALLBACK_MODELS = ['gemini-2.5-flash', 'gemini-2.5-flash-lite', 'gemini-2.5-pro'];
const OPENAI_FALLBACK_MODELS = ['claude-haiku-5.5', 'claude-sonnet-5.5', 'claude-sonnet-5'];

function isGeminiRequest(baseUrl: string, model: string, apiKey: string): boolean {
  return (
    baseUrl.includes('generativelanguage.googleapis.com') ||
    model.startsWith('gemini-') ||
    apiKey.startsWith('AQ.') ||
    apiKey.startsWith('AIza')
  );
}

export default async function handler(
  req: {
    method?: string;
    headers: Record<string, string | string[] | undefined>;
    body?: IncomingBody | string;
  },
  res: {
    status: (code: number) => { json: (data: unknown) => void; end: () => void };
    setHeader: (name: string, value: string) => void;
  }
) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, x-ai-api-key, x-ai-base-url');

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
  const baseUrl = (
    headerBase ||
    process.env.AI_BASE_URL ||
    process.env.VITE_AI_BASE_URL ||
    'https://generativelanguage.googleapis.com'
  )
    .trim()
    .replace(/\/+$/, '');

  if (!apiKey) {
    res.status(400).json({ error: 'AI API key is not configured.' });
    return;
  }

  let parsedBody: IncomingBody;
  try {
    parsedBody = typeof req.body === 'string' ? (JSON.parse(req.body) as IncomingBody) : parsedBodyFallback(req.body);
  } catch {
    res.status(400).json({ error: 'Invalid JSON request body.' });
    return;
  }

  const messages = parsedBody.messages || [];
  const requestedModel = (parsedBody.model || process.env.AI_MODEL || 'gemini-2.5-flash').trim();

  if (isGeminiRequest(baseUrl, requestedModel, apiKey)) {
    const systemText = messages
      .filter((m) => m.role === 'system')
      .map((m) => m.content)
      .join('\n\n')
      .trim();

    const contents = messages
      .filter((m) => m.role !== 'system')
      .map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content }],
      }));

    const modelsToTry = [
      requestedModel.startsWith('gemini-') ? requestedModel : 'gemini-2.5-flash',
      ...GEMINI_FALLBACK_MODELS,
    ].filter((v, i, a) => a.indexOf(v) === i);

    let lastStatus = 502;
    let lastError = 'Gemini service is temporarily unavailable.';

    for (const model of modelsToTry) {
      try {
        const upstream = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
            model
          )}:generateContent?key=${encodeURIComponent(apiKey)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              ...(systemText ? { systemInstruction: { parts: [{ text: systemText }] } } : {}),
              contents,
              generationConfig: {
                temperature: parsedBody.temperature ?? 0.3,
                maxOutputTokens: parsedBody.max_tokens ?? 700,
              },
            }),
          }
        );

        const data = (await upstream.json().catch(() => ({}))) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
          error?: { message?: string };
        };

        if (upstream.ok) {
          const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('').trim();
          if (text) {
            res.status(200).json({
              choices: [{ message: { role: 'assistant', content: text } }],
            });
            return;
          }
        }

        lastStatus = upstream.status;
        lastError = data.error?.message || `Gemini HTTP ${upstream.status}`;
        if (upstream.status !== 503 && upstream.status !== 429 && upstream.status !== 404) {
          break;
        }
      } catch (err) {
        lastError = err instanceof Error ? err.message : 'Network error connecting to Gemini.';
      }
    }

    res.status(lastStatus).json({ error: lastError });
    return;
  }

  // OpenAI-compatible fallback
  const modelsToTry = [requestedModel, ...OPENAI_FALLBACK_MODELS.filter((m) => m !== requestedModel)];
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
          messages,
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

      if (upstream.status !== 503 && upstream.status !== 429 && upstream.status !== 404) {
        break;
      }
    } catch (err) {
      lastError = err instanceof Error ? err.message : 'Network error connecting to AI provider.';
    }
  }

  res.status(lastStatus).json({ error: lastError });
}

function parsedBodyFallback(body: IncomingBody | undefined): IncomingBody {
  return body || {};
}
