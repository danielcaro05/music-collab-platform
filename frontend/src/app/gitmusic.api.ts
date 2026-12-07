import { Injectable } from '@angular/core';

// All transport details live here so storage changes do not affect components.
@Injectable({ providedIn: 'root' })
export class GitMusicApi {
  readonly baseUrl = 'http://localhost:8000';
  token = typeof localStorage === 'undefined' ? '' : localStorage.getItem('gitmusic_token') || '';

  setToken(token: string): void {
    this.token = token;
    if (typeof localStorage !== 'undefined') {
      if (token) localStorage.setItem('gitmusic_token', token);
      else localStorage.removeItem('gitmusic_token');
    }
  }

  async request<T>(path: string, method = 'GET', body?: unknown, binary = false): Promise<T> {
    const headers: Record<string, string> = {};
    if (this.token) headers['Authorization'] = `Bearer ${this.token}`;
    const multipart = body instanceof FormData;
    if (body !== undefined && !multipart) headers['Content-Type'] = 'application/json';
    let response: Response;
    try {
      response = await fetch(`${this.baseUrl}/api${path}`, {
        method,
        headers,
        body: body === undefined ? undefined : multipart ? body : JSON.stringify(body),
        signal: AbortSignal.timeout(120000),
      });
    } catch {
      throw new Error(
        'Cannot reach the API. Check that Express is running on port 8000 and try again.',
      );
    }
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      if (response.status === 401) this.setToken('');
      throw new Error(data.error || `Request failed (HTTP ${response.status}).`);
    }
    return (binary ? await response.blob() : await response.json()) as T;
  }
}
