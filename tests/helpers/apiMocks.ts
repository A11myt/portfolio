import type { NextApiRequest, NextApiResponse } from "next";
import { vi } from "vitest";

export type MockResponse = NextApiResponse & {
  statusCode: number;
  body: unknown;
  headers: Record<string, string | string[]>;
  revalidated: string[];
};

/** Minimal stand-in for Next's API request object. */
export function mockRequest(init: {
  method?: string;
  body?: unknown;
  cookie?: string;
  headers?: Record<string, string>;
  remoteAddress?: string;
}): NextApiRequest {
  return {
    method: init.method ?? "GET",
    body: init.body,
    headers: { ...(init.cookie ? { cookie: init.cookie } : {}), ...init.headers },
    socket: { remoteAddress: init.remoteAddress ?? "127.0.0.1" },
  } as unknown as NextApiRequest;
}

/** Records status/json/headers/revalidate calls for assertions. */
export function mockResponse(
  opts: { revalidateFails?: boolean } = {},
): MockResponse {
  const res = {
    statusCode: 200,
    body: undefined as unknown,
    headers: {} as Record<string, string | string[]>,
    revalidated: [] as string[],
  } as MockResponse;
  res.status = vi.fn((code: number) => {
    res.statusCode = code;
    return res;
  }) as unknown as MockResponse["status"];
  res.json = vi.fn((body: unknown) => {
    res.body = body;
    return res;
  }) as unknown as MockResponse["json"];
  res.setHeader = vi.fn((name: string, value: string | string[]) => {
    res.headers[name.toLowerCase()] = value;
    return res;
  }) as unknown as MockResponse["setHeader"];
  res.end = vi.fn(() => res) as unknown as MockResponse["end"];
  res.revalidate = vi.fn(async (path: string) => {
    if (opts.revalidateFails) throw new Error("revalidate failed");
    res.revalidated.push(path);
  }) as unknown as MockResponse["revalidate"];
  return res;
}
