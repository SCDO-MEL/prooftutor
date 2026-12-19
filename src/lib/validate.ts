import type { Lecture, StudyCard, StudyPack } from "./types";

export function isLecture(value: unknown): value is Lecture {
  if (!value || typeof value !== "object") return false;
  const lecture = value as Lecture;
  return (
    typeof lecture.id === "string" &&
    typeof lecture.title === "string" &&
    Array.isArray(lecture.pages) &&
    lecture.pages.length > 0 &&
    lecture.pages.length <= 40 &&
    lecture.pages.every(
      (page) =>
        typeof page.page === "number" &&
        typeof page.section === "string" &&
        Array.isArray(page.paragraphs) &&
        page.paragraphs.every((paragraph) => typeof paragraph === "string"),
    )
  );
}

export function isStudyCard(value: unknown): value is StudyCard {
  if (!value || typeof value !== "object") return false;
  const card = value as StudyCard;
  return typeof card.id === "string" && typeof card.kind === "string" && Array.isArray(card.citations);
}

export function isStudyPack(value: unknown): value is StudyPack {
  if (!value || typeof value !== "object") return false;
  const pack = value as StudyPack;
  return (
    typeof pack.id === "string" &&
    Array.isArray(pack.cards) &&
    pack.cards.length > 0 &&
    pack.cards.length <= 16 &&
    pack.cards.every(isStudyCard)
  );
}
