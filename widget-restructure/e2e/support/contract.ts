import { expect } from '@playwright/test';
import { ORIGIN_PLACEHOLDER, READ_ENDPOINTS } from './constants';
import type { MockBackend, RecordedRequest } from './mock-backend';

export interface Contract {
  reads: RecordedRequest[];
  writes: RecordedRequest[];
}

const USER_AGENT_PLACEHOLDER = '{{user-agent}}';

const sortKeys = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.keys(value as Record<string, unknown>)
        .sort()
        .map((key) => [key, sortKeys((value as Record<string, unknown>)[key])]),
    );
  }
  return value;
};

const normaliseStrings = (value: unknown, origins: string[]): unknown => {
  if (typeof value === 'string') {
    return origins.reduce((text, origin) => text.split(origin).join(ORIGIN_PLACEHOLDER), value);
  }
  if (Array.isArray(value)) return value.map((item) => normaliseStrings(item, origins));
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([key, item]) => {
        if (key === 'endUserOs' && typeof item === 'string') return [key, USER_AGENT_PLACEHOLDER];
        return [key, normaliseStrings(item, origins)];
      }),
    );
  }
  return value;
};

export const normaliseRequest = (request: RecordedRequest, origins: string[]): RecordedRequest =>
  sortKeys({
    method: request.method,
    path: request.path,
    query: normaliseStrings(request.query, origins),
    body: request.body === undefined ? null : normaliseStrings(request.body, origins),
  }) as RecordedRequest;

export const buildContract = (requests: RecordedRequest[], origins: string[]): Contract => {
  const reads = new Map<string, RecordedRequest>();
  const writes: RecordedRequest[] = [];

  requests.forEach((raw) => {
    const request = normaliseRequest(raw, origins);
    if (READ_ENDPOINTS.has(`${request.method} ${request.path}`)) {
      reads.set(JSON.stringify(request), request);
    } else {
      writes.push(request);
    }
  });

  return {
    reads: [...reads.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([, request]) => request),
    writes,
  };
};

export const expectContract = async (backend: MockBackend, flow: string): Promise<void> => {
  await backend.waitForQuiet();
  const origins = [backend.origin, `http://localhost:${backend.port}`];
  const contract = buildContract(backend.requests, origins);
  expect(`${JSON.stringify(contract, null, 2)}\n`).toMatchSnapshot(`${flow}.json`);
};
