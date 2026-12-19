import type { Lecture, LectureSummary } from "../types";

export const linearLecture: Lecture = {
  id: "linear-algebra-calculus",
  title: "Linear Algebra & Calculus",
  course: "MATH 221 · Lecture 11",
  sourceKind: "builtin",
  pages: [
    {
      page: 1,
      section: "Eigenvalues of a symmetric matrix",
      paragraphs: [
        "A scalar lambda is an eigenvalue of a square matrix A when there is a nonzero vector v such that A v = lambda v. The vector v is an eigenvector.",
        "Eigenvalues are roots of the characteristic polynomial det(A - lambda I) = 0. For a 2 by 2 matrix, that determinant is a quadratic equation.",
        "Worked matrix used in this lecture: A = [[2, 1], [1, 2]]. The characteristic polynomial is (2 - lambda)^2 - 1 = lambda^2 - 4 lambda + 3 = (lambda - 3)(lambda - 1). The eigenvalues are 3 and 1.",
        "For this matrix, A times [1, 1] equals [3, 3], which is 3 times [1, 1]. So [1, 1] is an eigenvector for eigenvalue 3.",
      ],
    },
    {
      page: 2,
      section: "Derivatives and the power rule",
      paragraphs: [
        "The derivative of f at a point is the instantaneous rate of change of f. For f(x) = x^n, the power rule says f'(x) = n * x^(n - 1).",
        "Worked figure: if f(x) = x^2, then f'(x) = 2x, and f'(3) = 6. The derivative of a constant is 0.",
        "The product rule and chain rule extend the power rule to products and compositions. This lecture's numerical checks use the power rule only, so each claimed derivative can be evaluated directly.",
        "A critical point of a differentiable function occurs where f'(x) = 0 or where the derivative is undefined.",
      ],
    },
    {
      page: 3,
      section: "Optimization in one variable",
      paragraphs: [
        "To minimize or maximize a differentiable function on an open interval, find critical points and compare the function values. The second derivative test says a critical point is a local minimum when f''(x) > 0 and a local maximum when f''(x) < 0.",
        "Worked figure: g(x) = x^2 - 4x + 7. Then g'(x) = 2x - 4, so the critical point is x = 2. Also g''(x) = 2 > 0, so x = 2 is a local minimum. The minimum value is g(2) = 4 - 8 + 7 = 3.",
        "On a closed interval, also evaluate the endpoints. An interior critical point is not automatically the global optimum on a closed interval.",
        "Gradient descent in several variables steps opposite the gradient. In one variable that step is x_next = x - eta * f'(x), where eta is the learning rate.",
      ],
    },
    {
      page: 4,
      section: "Connecting matrices and calculus",
      paragraphs: [
        "A quadratic form x^T A x has derivative, with respect to x, equal to (A + A^T) x. When A is symmetric, that derivative is 2 A x.",
        "The eigenvalues of a symmetric matrix are real. The smallest eigenvalue controls the most negative curvature of the quadratic form.",
        "Students should recompute the lecture matrix eigenvalues from the characteristic polynomial rather than quoting a memorized pair. For A = [[2, 1], [1, 2]], the eigenvalues are exactly 3 and 1.",
      ],
    },
  ],
};

export const linearSummary: LectureSummary = {
  id: linearLecture.id,
  title: linearLecture.title,
  course: linearLecture.course,
  blurb: "Eigenvalues from the characteristic polynomial, the power rule, and one-variable optimization with a fully worked minimum.",
  topics: ["Eigenvalues", "Derivatives", "Optimization"],
  pageCount: linearLecture.pages.length,
};
