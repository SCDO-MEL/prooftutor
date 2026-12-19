import { describe, expect, it } from "vitest";
import { ingestUpload, lectureFromText } from "@/lib/ingest";

function minimalPdf(text: string): Uint8Array {
  const stream = `BT /F1 12 Tf 72 720 Td (${text.replace(/[()\\]/g, "")}) Tj ET`;
  const objects = [
    "1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n",
    "2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n",
    "3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj\n",
    `4 0 obj << /Length ${stream.length} >> stream\n${stream}\nendstream endobj\n`,
    "5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n",
  ];
  let offset = 9;
  const offsets = [0];
  let body = "%PDF-1.4\n";
  for (const object of objects) {
    offsets.push(offset);
    body += object;
    offset += object.length;
  }
  const xrefStart = body.length;
  let xref = `xref\n0 6\n0000000000 65535 f \n`;
  for (let i = 1; i <= 5; i += 1) {
    xref += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  body += xref;
  body += `trailer << /Size 6 /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;
  return new TextEncoder().encode(body);
}

describe("lecture ingestion", () => {
  it("splits markdown headings into pages", () => {
    const lecture = lectureFromText("Notes", "# One\n\nAlpha paragraph.\n\n# Two\n\nBeta paragraph.");
    expect(lecture.pages).toHaveLength(2);
    expect(lecture.pages[0]?.section).toBe("One");
  });

  it("extracts text from a real PDF upload", async () => {
    const lecture = await ingestUpload({
      filename: "sharpe.pdf",
      mimeType: "application/pdf",
      bytes: minimalPdf("Sharpe ratio uses volatility"),
    });
    expect(lecture.pages.length).toBeGreaterThan(0);
    expect(lecture.pages[0]?.paragraphs.join(" ")).toMatch(/Sharpe ratio uses volatility/);
  });
});
