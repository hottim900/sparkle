// @vitest-environment node
import { describe, expect, it } from "vitest";
import { DEFAULT_MCP_HTTP_HOST, resolveMcpHttpHost } from "../http-security.js";

describe("resolveMcpHttpHost", () => {
  it("defaults to loopback so only the local tunnel can reach the server", () => {
    expect(DEFAULT_MCP_HTTP_HOST).toBe("127.0.0.1");
    expect(resolveMcpHttpHost({})).toBe("127.0.0.1");
  });

  it("treats an empty or blank value as unset", () => {
    expect(resolveMcpHttpHost({ MCP_HTTP_HOST: "" })).toBe("127.0.0.1");
    expect(resolveMcpHttpHost({ MCP_HTTP_HOST: "   " })).toBe("127.0.0.1");
  });

  it("honours an explicit override", () => {
    expect(resolveMcpHttpHost({ MCP_HTTP_HOST: "0.0.0.0" })).toBe("0.0.0.0");
    expect(resolveMcpHttpHost({ MCP_HTTP_HOST: " ::1 " })).toBe("::1");
  });

  it("does not inherit the main server's HOST variable", () => {
    expect(resolveMcpHttpHost({ HOST: "0.0.0.0" })).toBe("127.0.0.1");
  });
});
