import { extractText } from "unpdf";
import { MAX_LECTURE_CHARS, MAX_UPLOAD_BYTES } from "./limits";
import { splitParagraphs } from "./text";
import type { Lecture, LecturePage } from "./types";

export type IngestInput = {
  filename: string;
  mimeType: string;
  bytes: Uint8Array;
};

function pagesFromPlain(text: string, fallbackSection: string): LecturePage[] {
  const blocks = text
    .replace(/\r\n/g, "\n")
    .split(/\n(?=#{1,3}\s)/)
    .map((block) => block.trim())
    .filter(Boolean);

  const sourceBlocks = blocks.length > 1 ? blocks : [text];
  const pages: LecturePage[] = [];

  sourceBlocks.forEach((block, index) => {
    const lines = block.split("\n");
    const heading = lines[0]?.match(/^#{1,3}\s+(.*)$/)?.[1]?.trim();
    const body = heading ? lines.slice(1).join("\n") : block;
    const paragraphs = splitParagraphs(body);
    if (paragraphs.length === 0 && !heading) return;
    pages.push({
      page: pages.length + 1,
      section: heading || `${fallbackSection} ${index + 1}`,
      paragraphs: paragraphs.length > 0 ? paragraphs : [heading ?? body.trim()],
    });
  });

  if (pages.length === 0) {
    pages.push({
      page: 1,
      section: fallbackSection,
      paragraphs: [text.trim() || "Empty lecture."],
    });
  }
  return pages;
}

function clipLecture(lecture: Lecture): Lecture {
  let remaining = MAX_LECTURE_CHARS;
  const pages: LecturePage[] = [];
  for (const page of lecture.pages) {
    if (remaining <= 0) break;
    const paragraphs: string[] = [];
    for (const paragraph of page.paragraphs) {
      if (remaining <= 0) break;
      const clipped = paragraph.slice(0, remaining);
      paragraphs.push(clipped);
      remaining -= clipped.length;
    }
    if (paragraphs.length > 0) {
      pages.push({ ...page, paragraphs });
    }
  }
  return { ...lecture, pages };
}

export async function ingestUpload(input: IngestInput): Promise<Lecture> {
  if (input.bytes.byteLength === 0) {
    throw new Error("The uploaded file is empty.");
  }
  if (input.bytes.byteLength > MAX_UPLOAD_BYTES) {
    throw new Error("Uploads are limited to 2 MB.");
  }

  const lower = input.filename.toLowerCase();
  const isPdf = lower.endsWith(".pdf") || input.mimeType === "application/pdf";
  const isMarkdown = lower.endsWith(".md") || lower.endsWith(".markdown") || input.mimeType.includes("markdown");
  const isText = lower.endsWith(".txt") || input.mimeType.startsWith("text/") || isMarkdown;

  if (!isPdf && !isText) {
    throw new Error("Upload a PDF, Markdown, or plain-text lecture.");
  }

  let pages: LecturePage[];
  if (isPdf) {
    const extracted = await extractText(input.bytes, { mergePages: false });
    const pageTexts = Array.isArray(extracted.text) ? extracted.text : [extracted.text];
    pages = pageTexts.map((pageText, index) => {
      const paragraphs = splitParagraphs(pageText.replace(/\r\n/g, "\n"));
      const firstLine = pageText.split("\n").map((line) => line.trim()).find(Boolean);
      return {
        page: index + 1,
        section: firstLine?.slice(0, 80) || `Page ${index + 1}`,
        paragraphs: paragraphs.length > 0 ? paragraphs : [pageText.trim() || `Page ${index + 1} contained no extractable text.`],
      };
    });
    if (pages.length === 0) {
      throw new Error("No text could be extracted from that PDF.");
    }
  } else {
    const text = new TextDecoder("utf-8").decode(input.bytes);
    pages = pagesFromPlain(text, isMarkdown ? "Section" : "Notes");
  }

  const title = input.filename.replace(/\.[^.]+$/, "") || "Uploaded lecture";
  return clipLecture({
    id: `upload-${Date.now().toString(36)}`,
    title,
    course: "Uploaded lecture",
    sourceKind: "upload",
    filename: input.filename.slice(0, 180),
    pages,
  });
}

export function lectureFromText(title: string, text: string): Lecture {
  return clipLecture({
    id: `upload-${Date.now().toString(36)}`,
    title,
    course: "Uploaded lecture",
    sourceKind: "upload",
    pages: pagesFromPlain(text, "Notes"),
  });
}
