import { describe, expect, it } from "vitest";
import { POST as generatePost } from "@/app/api/generate/route";
import { readJsonBody } from "@/lib/http";
import { allowScopedRequest } from "@/lib/rate-limit";

describe("request limits", () => {
  it("rejects a JSON body that exceeds the byte limit even without content-length", async () => {
    const oversized = "x".repeat(600);
    const request = new Request("http://localhost/api/generate", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ note: oversized }),
    });
    request.headers.delete("content-length");
    const body = await readJsonBody(request, 128);
    expect(body).toBeInstanceOf(Response);
    expect((body as Response).status).toBe(413);
  });

  it("keeps one visitor from consuming another visitor's request budget", () => {
    const scope = `test-${Date.now()}`;
    expect(allowScopedRequest(scope, "visitor-a", 1, 10)).toBe(true);
    expect(allowScopedRequest(scope, "visitor-a", 1, 10)).toBe(false);
    expect(allowScopedRequest(scope, "visitor-b", 1, 10)).toBe(true);
  });

  it("rejects an oversized generate request", async () => {
    const response = await generatePost(
      new Request("http://localhost/api/generate", {
        method: "POST",
        headers: { "content-type": "application/json", "content-length": "9999999" },
        body: JSON.stringify({ lecture: null }),
      }),
    );
    expect(response.status).toBe(413);
  });
});
