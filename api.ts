import axios from 'axios';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '';

export const TOKEN_KEY = 'twiggy_genie_token';

export const api = axios.create({
  baseURL: API_BASE,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (resp) => resp,
  (err) => {
    const msg = err?.response?.data?.detail || err?.message || 'Unexpected error';
    return Promise.reject(new Error(typeof msg === 'string' ? msg : JSON.stringify(msg)));
  }
);

export interface StreamHandlers {
  onStatus?: (data: any) => void;
  onToolCall?: (data: any) => void;
  onToolResult?: (data: any) => void;
  onToken?: (text: string) => void;
  onFoodCards?: (items: any[]) => void;
  onConfirmation?: (data: any) => void;
  onCart?: (cart: any) => void;
  onDone?: (data: any) => void;
  onError?: (err: string) => void;
}

export async function streamGenieChat(
  payload: { session_id?: string | null; message: string; confirmation_id?: string | null },
  handlers: StreamHandlers
) {
  const token = localStorage.getItem(TOKEN_KEY);
  const resp = await fetch(`${API_BASE}/api/chat/stream`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(payload),
  });

  if (!resp.ok || !resp.body) {
    const errText = await resp.text();
    throw new Error(errText || `Stream failed (${resp.status})`);
  }

  const reader = resp.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const parts = buffer.split('\n\n');
    buffer = parts.pop() || '';

    for (const part of parts) {
      const lines = part.split('\n');
      let event = 'message';
      let dataStr = '';
      for (const line of lines) {
        if (line.startsWith('event:')) event = line.slice(6).trim();
        else if (line.startsWith('data:')) dataStr += line.slice(5).trim();
      }
      if (!dataStr) continue;
      try {
        const parsed = JSON.parse(dataStr);
        if (event === 'status') handlers.onStatus?.(parsed);
        else if (event === 'tool_call') handlers.onToolCall?.(parsed);
        else if (event === 'tool_result') handlers.onToolResult?.(parsed);
        else if (event === 'token') handlers.onToken?.(parsed.text || '');
        else if (event === 'food_cards') handlers.onFoodCards?.(parsed.items || []);
        else if (event === 'confirmation') handlers.onConfirmation?.(parsed);
        else if (event === 'cart') handlers.onCart?.(parsed);
        else if (event === 'done') handlers.onDone?.(parsed);
      } catch {
        // ignore malformed chunk
      }
    }
  }
}
