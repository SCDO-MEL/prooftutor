import type { Lecture, LectureSummary } from "../types";

export const algorithmsLecture: Lecture = {
  id: "algorithms-python",
  title: "Algorithms & Python",
  course: "CS 161 · Lecture 9",
  sourceKind: "builtin",
  pages: [
    {
      page: 1,
      section: "Complexity as a growth rate",
      paragraphs: [
        "Asymptotic complexity describes how running time grows with input size n, not the exact number of milliseconds on one laptop. Big-O is an upper bound on that growth.",
        "A linear scan of n items is O(n). Nested loops over the same n items are O(n^2). Dropping constants and lower-order terms is intentional: 3n + 10 and n are both O(n).",
        "Binary search on a sorted array of n items runs in O(log n) comparisons because each step discards half of the remaining interval.",
        "Worst-case complexity is the guarantee used in this course unless a problem explicitly asks for average-case analysis.",
      ],
    },
    {
      page: 2,
      section: "Binary search",
      paragraphs: [
        "Binary search requires a sorted sequence. Maintain a closed interval [lo, hi]. While lo <= hi, inspect mid = (lo + hi) // 2. If the mid value equals the target, return mid. If the mid value is smaller than the target, set lo = mid + 1. Otherwise set hi = mid - 1.",
        "If the loop ends without a match, the target is absent and the function returns -1. Returning 0 for a miss is incorrect because 0 is a valid index.",
        "Worked trace: search for 5 in [1, 3, 5, 7, 9]. lo = 0, hi = 4, mid = 2, and the mid value is 5, so the index is 2. Searching for 4 in [1, 3, 5] ends with -1.",
        "An empty array must return -1. Initializing hi = len(arr) instead of len(arr) - 1 reads past the end of the array.",
      ],
    },
    {
      page: 3,
      section: "Dynamic programming",
      paragraphs: [
        "Dynamic programming solves a problem by storing answers to overlapping subproblems. The two ingredients are an optimal substructure and a recurrence that refers only to smaller states.",
        "The Fibonacci recurrence is F(0) = 0, F(1) = 1, and F(n) = F(n - 1) + F(n - 2) for n >= 2. Naive recursion recomputes the same calls exponentially often. A bottom-up table computes F(n) in O(n) time.",
        "Worked figure: F(10) = 55. The table fills F(2) through F(10) once each, so the tenth Fibonacci number is 55.",
        "Memoization is top-down dynamic programming: recurse as usual, but return a stored answer when the state has already been solved.",
      ],
    },
    {
      page: 4,
      section: "Python implementation notes",
      paragraphs: [
        "Use integer division // when computing a midpoint so the index stays an integer. Floating midpoints are a common source of off-by-one bugs.",
        "A correct binary_search returns the index of the target or -1. Tests in this lecture always include a hit, a miss, the first element, the last element, and the empty array.",
        "A correct fib_dp returns 0 for n = 0, 1 for n = 1, and 55 for n = 10. Negative n is outside the recurrence used in this lecture and should raise ValueError.",
        "Prefer clear loop invariants over clever one-liners. The verifier in lab checks behavior on edge cases, not whether the code matches a single reference string.",
      ],
    },
  ],
};

export const algorithmsSummary: LectureSummary = {
  id: algorithmsLecture.id,
  title: algorithmsLecture.title,
  course: algorithmsLecture.course,
  blurb: "Big-O growth, binary search on a closed interval, and bottom-up Fibonacci dynamic programming in Python.",
  topics: ["Dynamic programming", "Binary search", "Complexity"],
  pageCount: algorithmsLecture.pages.length,
};
