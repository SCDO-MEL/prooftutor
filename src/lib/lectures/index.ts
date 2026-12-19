import type { Lecture, LectureSummary } from "../types";
import { algorithmsLecture, algorithmsSummary } from "./algorithms";
import { financeLecture, financeSummary } from "./finance";
import { linearLecture, linearSummary } from "./linear";

const LECTURES: Record<string, Lecture> = {
  [financeLecture.id]: financeLecture,
  [algorithmsLecture.id]: algorithmsLecture,
  [linearLecture.id]: linearLecture,
};

export const LECTURE_SUMMARIES: LectureSummary[] = [
  financeSummary,
  algorithmsSummary,
  linearSummary,
];

export function getBuiltinLecture(id: string): Lecture | null {
  const lecture = LECTURES[id];
  return lecture ? structuredClone(lecture) : null;
}

export function listBuiltinLectures(): LectureSummary[] {
  return LECTURE_SUMMARIES;
}
