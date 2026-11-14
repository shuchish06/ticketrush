import { supabase } from './supabase';

const BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api/v1';

export class ApiError extends Error {
  constructor(message, status, code = null, fields = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

let signingOut = false;

async function handleUnauthorized() {
  if (signingOut) return;
  signingOut = true;
  try {
    await supabase.auth.signOut();
  } catch {
    // The token is already unusable.
  }
  const here = `${window.location.pathname}${window.location.search}`;
  if (!window.location.pathname.startsWith('/login')) {
    window.location.assign(`/login?next=${encodeURIComponent(here)}`);
  }
  signingOut = false;
}

function toError(response, body) {
  if (Array.isArray(body?.detail)) {
    const fields = body.detail.map((item) => ({
      field: Array.isArray(item.loc)
        ? item.loc.filter((part) => part !== 'body').join('.')
        : '',
      message: item.msg || 'Invalid value',
    }));
    const message = fields.map((field) => field.message).filter(Boolean).join(' ');
    return new ApiError(message || 'Please check the form.', response.status, null, fields);
  }
  const message = typeof body?.detail === 'string' ? body.detail : 'Request failed';
  return new ApiError(message, response.status, body?.code || null, null);
}

async function request(method, path, { body, authenticated = false } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (authenticated) {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (session?.access_token) {
      headers.Authorization = `Bearer ${session.access_token}`;
    }
  }

  let response;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError('Network request failed.', 0, 'NETWORK');
  }

  if (response.ok) {
    if (response.status === 204) return null;
    return response.json();
  }

  const payload = await response.json().catch(() => ({ detail: 'Request failed' }));
  if (response.status === 401 && authenticated) {
    await handleUnauthorized();
  }
  throw toError(response, payload);
}

export const apiClient = {
  get(path, authenticated = false) {
    return request('GET', path, { authenticated });
  },
  post(path, body, authenticated = false) {
    return request('POST', path, { body, authenticated });
  },
  patch(path, body, authenticated = false) {
    return request('PATCH', path, { body, authenticated });
  },
  delete(path, authenticated = false) {
    return request('DELETE', path, { authenticated });
  },
};
