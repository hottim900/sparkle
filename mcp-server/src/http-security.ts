import express from "express";

export const MAX_REQUEST_BODY_BYTES = 1024 * 1024;
export const MAX_TOOL_INPUT_ELEMENTS = 10_000;

export function createRequestParsers(): express.RequestHandler[] {
  // Reject compressed input before creating a zlib/Brotli decoder. Tool calls
  // use JSON; OAuth forms only need a small, flat set of fields.
  return [
    express.json({ limit: MAX_REQUEST_BODY_BYTES, inflate: false }),
    express.urlencoded({ extended: false, limit: "16kb", parameterLimit: 32, inflate: false }),
  ];
}

export const DEFAULT_MCP_HTTP_HOST = "127.0.0.1";

/**
 * Interface the MCP HTTP server binds to. Defaults to loopback so the only way
 * in is the reverse proxy (Cloudflare Tunnel) on the same host; set
 * MCP_HTTP_HOST explicitly (e.g. 0.0.0.0 in a container) to listen wider.
 */
export function resolveMcpHttpHost(env: NodeJS.ProcessEnv = process.env): string {
  const host = env.MCP_HTTP_HOST?.trim();
  return host ? host : DEFAULT_MCP_HTTP_HOST;
}
