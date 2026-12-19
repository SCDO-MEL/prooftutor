import type { Lecture, StudyCard } from "../types";

function card(partial: StudyCard): StudyCard {
  return partial;
}

export function curatedCards(lecture: Lecture): StudyCard[] | null {
  if (lecture.id === "quant-finance") return financeCards();
  if (lecture.id === "algorithms-python") return algorithmCards();
  if (lecture.id === "linear-algebra-calculus") return linearCards();
  return null;
}

function financeCards(): StudyCard[] {
  return [
    card({
      id: "fin-concept-sharpe",
      kind: "concept",
      title: "Sharpe ratio uses volatility, not variance",
      body: "The Sharpe ratio divides excess return by the standard deviation of portfolio returns. The lecture is explicit that variance is the wrong denominator.",
      citations: [
        {
          quote: "The Sharpe ratio is the excess return of a portfolio per unit of total risk. It is defined as S = (Rp - Rf) / sigma_p, where Rp is the portfolio return, Rf is the risk-free rate, and sigma_p is the standard deviation of portfolio returns.",
          claim: "The Sharpe ratio divides excess return by portfolio standard deviation.",
          pageHint: 2,
          sectionHint: "Sharpe ratio",
        },
        {
          quote: "Do not divide excess return by variance. Variance is sigma squared; the Sharpe ratio uses volatility, the standard deviation.",
          claim: "Variance is not the denominator of the Sharpe ratio.",
          pageHint: 2,
        },
      ],
      practice: {
        prompt: "In one or two sentences, state the Sharpe ratio formula and name its denominator.",
        answerType: "text",
        keyPoints: ["excess return", "standard deviation", "sigma"],
      },
    }),
    card({
      id: "fin-math-sharpe",
      kind: "math",
      title: "Worked Sharpe ratio",
      body: "Using the lecture inputs Rp = 0.12, Rf = 0.03, and sigma_p = 0.15, compute excess return and the Sharpe ratio.",
      citations: [
        {
          quote: "Classroom example: Rp = 0.12, Rf = 0.03, and sigma_p = 0.15. Excess return is 0.12 - 0.03 = 0.09, and the Sharpe ratio is 0.09 / 0.15 = 0.6.",
          claim: "The classroom Sharpe example equals 0.6.",
          pageHint: 2,
        },
      ],
      math: {
        prompt: "Compute the Sharpe ratio for the classroom example.",
        steps: [
          { label: "Excess return", expression: "0.12 - 0.03", expected: 0.09 },
          { label: "Sharpe ratio", expression: "0.09 / 0.15", expected: 0.6 },
        ],
        finalExpression: "(0.12 - 0.03) / 0.15",
        expected: 0.6,
        tolerance: 1e-9,
      },
      practice: {
        prompt: "Enter the Sharpe ratio for Rp = 0.12, Rf = 0.03, sigma_p = 0.15.",
        answerType: "number",
        expectedNumber: 0.6,
        tolerance: 1e-6,
      },
    }),
    card({
      id: "fin-math-compound",
      kind: "math",
      title: "Compounded future value",
      body: "A principal of 1000 compounded annually at 5 percent for 3 years is the lecture's compounding example.",
      citations: [
        {
          quote: "Worked figure used throughout this lecture: a principal of 1000 compounded annually at 5 percent for 3 years grows to FV = 1000 * (1.05)^3 = 1157.625.",
          claim: "The compounding example grows 1000 to 1157.625.",
          pageHint: 1,
        },
      ],
      math: {
        prompt: "Compute FV = 1000 * (1.05)^3.",
        steps: [
          { label: "Growth factor", expression: "1.05^3", expected: 1.157625 },
          { label: "Future value", expression: "1000 * (1.05^3)", expected: 1157.625 },
        ],
        finalExpression: "1000 * (1.05^3)",
        expected: 1157.625,
        tolerance: 1e-9,
      },
      practice: {
        prompt: "Enter the future value of 1000 compounded annually at 5 percent for 3 years.",
        answerType: "number",
        expectedNumber: 1157.625,
        tolerance: 1e-6,
      },
    }),
    card({
      id: "fin-math-pv",
      kind: "math",
      title: "Present value of a single cash flow",
      body: "Discount 1000 received in 2 years at 8 percent using PV = C / (1 + r)^n.",
      citations: [
        {
          quote: "Worked figure: a cash flow of 1000 received in 2 years, discounted at 8 percent, has PV = 1000 / (1.08)^2 = 857.3388203017833.",
          claim: "A cash flow of 1000 received in 2 years discounted at 8 percent has the stated present value.",
          pageHint: 3,
        },
      ],
      math: {
        prompt: "Compute PV = 1000 / (1.08)^2.",
        steps: [
          { label: "Discount factor", expression: "(1.08)^2", expected: 1.1664 },
          { label: "Present value", expression: "1000 / (1.08^2)", expected: 857.3388203017833 },
        ],
        finalExpression: "1000 / (1.08^2)",
        expected: 857.3388203017833,
        tolerance: 1e-9,
      },
      practice: {
        prompt: "Enter the present value of 1000 received in 2 years discounted at 8 percent.",
        answerType: "number",
        expectedNumber: 857.3388203017833,
        tolerance: 1e-4,
      },
    }),
    card({
      id: "fin-math-d1",
      kind: "math",
      title: "Black-Scholes d1 and d2",
      body: "For the at-the-money lecture inputs, compute d1 and d2 before any normal CDF is applied.",
      citations: [
        {
          quote: "Worked figure used in section: S = 100, K = 100, r = 0.05, sigma = 0.2, T = 1. Then sigma * sqrt(T) = 0.2, and d1 = (ln(1) + (0.05 + 0.02) * 1) / 0.2 = 0.35. Then d2 = 0.35 - 0.2 = 0.15.",
          claim: "For S = 100, K = 100, r = 0.05, sigma = 0.2, and T = 1, d1 = 0.35 and d2 = 0.15.",
          pageHint: 4,
        },
      ],
      math: {
        prompt: "Compute d1 and d2 for S = K = 100, r = 0.05, sigma = 0.2, T = 1.",
        steps: [
          { label: "sigma sqrt(T)", expression: "0.2 * sqrt(1)", expected: 0.2 },
          { label: "d1", expression: "(ln(100 / 100) + (0.05 + 0.2^2 / 2) * 1) / (0.2 * sqrt(1))", expected: 0.35 },
          { label: "d2", expression: "0.35 - 0.2 * sqrt(1)", expected: 0.15 },
        ],
        finalExpression: "(ln(100 / 100) + (0.05 + 0.2^2 / 2) * 1) / (0.2 * sqrt(1))",
        expected: 0.35,
        tolerance: 1e-9,
      },
      practice: {
        prompt: "Enter d1 for the lecture's Black-Scholes inputs.",
        answerType: "number",
        expectedNumber: 0.35,
        tolerance: 1e-6,
      },
    }),
    card({
      id: "fin-code-sharpe",
      kind: "code",
      title: "Implement sharpe_ratio",
      body: "Write a Python function that returns excess return divided by volatility, matching the lecture definition.",
      citations: [
        {
          quote: "The Sharpe ratio is the excess return of a portfolio per unit of total risk. It is defined as S = (Rp - Rf) / sigma_p, where Rp is the portfolio return, Rf is the risk-free rate, and sigma_p is the standard deviation of portfolio returns.",
          claim: "A Sharpe function should divide excess return by sigma_p.",
          pageHint: 2,
        },
      ],
      code: {
        language: "python",
        prompt: "Implement sharpe_ratio(rp, rf, sigma).",
        starter: "def sharpe_ratio(rp, rf, sigma):\n    # Return (rp - rf) / sigma\n    pass\n",
        solution:
          "def sharpe_ratio(rp, rf, sigma):\n    if sigma == 0:\n        raise ValueError('sigma must be nonzero')\n    return (rp - rf) / sigma\n",
        tests: [
          { name: "classroom example", assertion: "assert abs(sharpe_ratio(0.12, 0.03, 0.15) - 0.6) < 1e-9" },
          { name: "zero excess return", assertion: "assert sharpe_ratio(0.04, 0.04, 0.2) == 0" },
          { name: "negative excess return", assertion: "assert abs(sharpe_ratio(0.01, 0.03, 0.1) - (-0.2)) < 1e-9" },
        ],
      },
      practice: {
        prompt: "Edit sharpe_ratio and run the lecture tests.",
        answerType: "code",
      },
    }),
  ];
}

function algorithmCards(): StudyCard[] {
  return [
    card({
      id: "algo-concept-binary",
      kind: "concept",
      title: "Binary search returns -1 on a miss",
      body: "Binary search walks a closed interval on a sorted array and returns -1 when the target is absent. Index 0 is a real hit, not a miss code.",
      citations: [
        {
          quote: "If the loop ends without a match, the target is absent and the function returns -1. Returning 0 for a miss is incorrect because 0 is a valid index.",
          claim: "A binary search miss must return -1, not 0.",
          pageHint: 2,
        },
      ],
      practice: {
        prompt: "Why must a binary search miss return -1 rather than 0?",
        answerType: "text",
        keyPoints: ["-1", "index", "0"],
      },
    }),
    card({
      id: "algo-concept-complexity",
      kind: "concept",
      title: "Binary search is logarithmic",
      body: "Each comparison discards half of the remaining interval, so the comparison count grows with log n.",
      citations: [
        {
          quote: "Binary search on a sorted array of n items runs in O(log n) comparisons because each step discards half of the remaining interval.",
          claim: "Binary search runs in O(log n) comparisons.",
          pageHint: 1,
        },
      ],
      practice: {
        prompt: "What complexity does the lecture assign to binary search, and why?",
        answerType: "text",
        keyPoints: ["log", "half"],
      },
    }),
    card({
      id: "algo-math-fib",
      kind: "math",
      title: "Fibonacci table value",
      body: "The lecture states the bottom-up table result for F(10). Recompute the recurrence for the last two steps.",
      citations: [
        {
          quote: "Worked figure: F(10) = 55. The table fills F(2) through F(10) once each, so the tenth Fibonacci number is 55.",
          claim: "The tenth Fibonacci number in the lecture is 55.",
          pageHint: 3,
        },
      ],
      math: {
        prompt: "Confirm F(10) from F(8) = 21 and F(9) = 34.",
        steps: [
          { label: "F(9) + F(8)", expression: "34 + 21", expected: 55 },
        ],
        finalExpression: "34 + 21",
        expected: 55,
        tolerance: 0,
      },
      practice: {
        prompt: "Enter F(10).",
        answerType: "number",
        expectedNumber: 55,
        tolerance: 0,
      },
    }),
    card({
      id: "algo-code-binary",
      kind: "code",
      title: "Implement binary_search",
      body: "Implement the closed-interval binary search from the lecture, including the empty-array and miss cases.",
      citations: [
        {
          quote: "Binary search requires a sorted sequence. Maintain a closed interval [lo, hi]. While lo <= hi, inspect mid = (lo + hi) // 2. If the mid value equals the target, return mid. If the mid value is smaller than the target, set lo = mid + 1. Otherwise set hi = mid - 1.",
          claim: "Binary search maintains a closed interval and inspects the integer midpoint.",
          pageHint: 2,
        },
      ],
      code: {
        language: "python",
        prompt: "Implement binary_search(arr, target).",
        starter: "def binary_search(arr, target):\n    # Return the index of target, or -1\n    pass\n",
        solution:
          "def binary_search(arr, target):\n    lo, hi = 0, len(arr) - 1\n    while lo <= hi:\n        mid = (lo + hi) // 2\n        if arr[mid] == target:\n            return mid\n        if arr[mid] < target:\n            lo = mid + 1\n        else:\n            hi = mid - 1\n    return -1\n",
        tests: [
          { name: "finds middle", assertion: "assert binary_search([1, 3, 5, 7, 9], 5) == 2" },
          { name: "miss returns -1", assertion: "assert binary_search([1, 3, 5], 4) == -1" },
          { name: "empty array", assertion: "assert binary_search([], 1) == -1" },
          { name: "first element", assertion: "assert binary_search([2, 4, 6], 2) == 0" },
          { name: "last element", assertion: "assert binary_search([2, 4, 6], 6) == 2" },
        ],
      },
      practice: {
        prompt: "Edit binary_search and run the edge-case tests.",
        answerType: "code",
      },
    }),
    card({
      id: "algo-code-fib",
      kind: "code",
      title: "Implement fib_dp",
      body: "Compute Fibonacci with a bottom-up table, matching the lecture base cases.",
      citations: [
        {
          quote: "The Fibonacci recurrence is F(0) = 0, F(1) = 1, and F(n) = F(n - 1) + F(n - 2) for n >= 2. Naive recursion recomputes the same calls exponentially often. A bottom-up table computes F(n) in O(n) time.",
          claim: "Fibonacci can be computed in linear time with a bottom-up table.",
          pageHint: 3,
        },
      ],
      code: {
        language: "python",
        prompt: "Implement fib_dp(n).",
        starter: "def fib_dp(n):\n    # Return F(n) using a bottom-up table\n    pass\n",
        solution:
          "def fib_dp(n):\n    if n < 0:\n        raise ValueError('n must be nonnegative')\n    if n <= 1:\n        return n\n    prev, curr = 0, 1\n    for _ in range(2, n + 1):\n        prev, curr = curr, prev + curr\n    return curr\n",
        tests: [
          { name: "base zero", assertion: "assert fib_dp(0) == 0" },
          { name: "base one", assertion: "assert fib_dp(1) == 1" },
          { name: "tenth value", assertion: "assert fib_dp(10) == 55" },
          { name: "negative rejected", assertion: "\ntry:\n    fib_dp(-1)\n    raise AssertionError('expected ValueError')\nexcept ValueError:\n    pass\n" },
        ],
      },
      practice: {
        prompt: "Edit fib_dp and run the recurrence tests.",
        answerType: "code",
      },
    }),
    card({
      id: "algo-code-js",
      kind: "code",
      title: "JavaScript midpoint check",
      body: "A short JavaScript helper mirrors the lecture rule that the midpoint uses integer division.",
      citations: [
        {
          quote: "Use integer division // when computing a midpoint so the index stays an integer. Floating midpoints are a common source of off-by-one bugs.",
          claim: "The midpoint index must be an integer.",
          pageHint: 4,
        },
      ],
      code: {
        language: "javascript",
        prompt: "Implement midpoint(lo, hi) with integer division.",
        starter: "function midpoint(lo, hi) {\n  // return the integer midpoint\n}\n",
        solution: "function midpoint(lo, hi) {\n  return Math.floor((lo + hi) / 2);\n}\n",
        tests: [
          { name: "even span", assertion: "if (midpoint(0, 4) !== 2) throw new Error('expected 2')" },
          { name: "odd span floors", assertion: "if (midpoint(0, 5) !== 2) throw new Error('expected 2')" },
          { name: "single index", assertion: "if (midpoint(3, 3) !== 3) throw new Error('expected 3')" },
        ],
      },
      practice: {
        prompt: "Edit midpoint and run the JavaScript tests.",
        answerType: "code",
      },
    }),
  ];
}

function linearCards(): StudyCard[] {
  return [
    card({
      id: "la-concept-eigen",
      kind: "concept",
      title: "Eigenvalues come from the characteristic polynomial",
      body: "The lecture finds eigenvalues as roots of det(A - lambda I) = 0, then checks an eigenvector by multiplication.",
      citations: [
        {
          quote: "Eigenvalues are roots of the characteristic polynomial det(A - lambda I) = 0. For a 2 by 2 matrix, that determinant is a quadratic equation.",
          claim: "Eigenvalues are roots of the characteristic polynomial.",
          pageHint: 1,
        },
      ],
      practice: {
        prompt: "How does the lecture define an eigenvalue equation?",
        answerType: "text",
        keyPoints: ["eigenvalue", "eigenvector", "lambda"],
      },
    }),
    card({
      id: "la-math-eigen",
      kind: "math",
      title: "Eigenvalues of the lecture matrix",
      body: "For A = [[2, 1], [1, 2]], the characteristic roots are 3 and 1. Check the trace and determinant identities.",
      citations: [
        {
          quote: "Worked matrix used in this lecture: A = [[2, 1], [1, 2]]. The characteristic polynomial is (2 - lambda)^2 - 1 = lambda^2 - 4 lambda + 3 = (lambda - 3)(lambda - 1). The eigenvalues are 3 and 1.",
          claim: "The lecture matrix has eigenvalues 3 and 1.",
          pageHint: 1,
        },
      ],
      math: {
        prompt: "Check that 3 and 1 sum to the trace and multiply to the determinant of A.",
        steps: [
          { label: "Trace", expression: "2 + 2", expected: 4 },
          { label: "Eigenvalue sum", expression: "3 + 1", expected: 4 },
          { label: "Determinant", expression: "2 * 2 - 1 * 1", expected: 3 },
          { label: "Eigenvalue product", expression: "3 * 1", expected: 3 },
        ],
        finalExpression: "3 * 1",
        expected: 3,
        tolerance: 0,
      },
      practice: {
        prompt: "Enter the larger eigenvalue of [[2, 1], [1, 2]].",
        answerType: "number",
        expectedNumber: 3,
        tolerance: 0,
      },
    }),
    card({
      id: "la-math-derivative",
      kind: "math",
      title: "Power rule at a point",
      body: "Differentiate f(x) = x^2 and evaluate the derivative at x = 3.",
      citations: [
        {
          quote: "Worked figure: if f(x) = x^2, then f'(x) = 2x, and f'(3) = 6. The derivative of a constant is 0.",
          claim: "The derivative of x^2 at 3 equals 6.",
          pageHint: 2,
        },
      ],
      math: {
        prompt: "Compute f'(3) for f(x) = x^2.",
        steps: [
          { label: "2 * 3", expression: "2 * 3", expected: 6 },
        ],
        finalExpression: "2 * 3",
        expected: 6,
        tolerance: 0,
      },
      practice: {
        prompt: "Enter the derivative of x^2 at x = 3.",
        answerType: "number",
        expectedNumber: 6,
        tolerance: 0,
      },
    }),
    card({
      id: "la-math-opt",
      kind: "math",
      title: "Minimum of a quadratic",
      body: "Find the critical point of g(x) = x^2 - 4x + 7 and evaluate the minimum value.",
      citations: [
        {
          quote: "Worked figure: g(x) = x^2 - 4x + 7. Then g'(x) = 2x - 4, so the critical point is x = 2. Also g''(x) = 2 > 0, so x = 2 is a local minimum. The minimum value is g(2) = 4 - 8 + 7 = 3.",
          claim: "The critical point is x = 2 and the minimum value is g(2) = 3.",
          pageHint: 3,
        },
      ],
      math: {
        prompt: "Compute g(2) = 4 - 8 + 7.",
        steps: [
          { label: "Critical point numerator", expression: "4 / 2", expected: 2 },
          { label: "g(2)", expression: "2^2 - 4 * 2 + 7", expected: 3 },
        ],
        finalExpression: "2^2 - 4 * 2 + 7",
        expected: 3,
        tolerance: 0,
      },
      practice: {
        prompt: "Enter the minimum value of x^2 - 4x + 7.",
        answerType: "number",
        expectedNumber: 3,
        tolerance: 0,
      },
    }),
    card({
      id: "la-code-matvec",
      kind: "code",
      title: "Check the eigenvector by multiplication",
      body: "Implement a 2 by 2 matrix-vector product and confirm the lecture eigenvector equation.",
      citations: [
        {
          quote: "For this matrix, A times [1, 1] equals [3, 3], which is 3 times [1, 1]. So [1, 1] is an eigenvector for eigenvalue 3.",
          claim: "A times [1, 1] equals [3, 3], so [1, 1] is an eigenvector for eigenvalue 3.",
          pageHint: 1,
        },
      ],
      code: {
        language: "python",
        prompt: "Implement matvec2(matrix, vector).",
        starter: "def matvec2(matrix, vector):\n    # Return matrix @ vector for a 2x2 matrix\n    pass\n",
        solution:
          "def matvec2(matrix, vector):\n    return [\n        matrix[0][0] * vector[0] + matrix[0][1] * vector[1],\n        matrix[1][0] * vector[0] + matrix[1][1] * vector[1],\n    ]\n",
        tests: [
          { name: "lecture eigenvector", assertion: "assert matvec2([[2, 1], [1, 2]], [1, 1]) == [3, 3]" },
          { name: "second eigenvector", assertion: "assert matvec2([[2, 1], [1, 2]], [1, -1]) == [1, -1]" },
          { name: "identity", assertion: "assert matvec2([[1, 0], [0, 1]], [4, 5]) == [4, 5]" },
        ],
      },
      practice: {
        prompt: "Edit matvec2 and run the eigenvector tests.",
        answerType: "code",
      },
    }),
    card({
      id: "la-code-power",
      kind: "code",
      title: "Evaluate a power-rule derivative",
      body: "Implement the power rule used in the derivative section.",
      citations: [
        {
          quote: "The derivative of f at a point is the instantaneous rate of change of f. For f(x) = x^n, the power rule says f'(x) = n * x^(n - 1).",
          claim: "For f(x) = x^n, the power rule says f'(x) = n * x^(n - 1).",
          pageHint: 2,
        },
      ],
      code: {
        language: "python",
        prompt: "Implement power_derivative(n, x).",
        starter: "def power_derivative(n, x):\n    # Return n * x^(n-1)\n    pass\n",
        solution: "def power_derivative(n, x):\n    return n * (x ** (n - 1))\n",
        tests: [
          { name: "square at 3", assertion: "assert power_derivative(2, 3) == 6" },
          { name: "cube at 2", assertion: "assert power_derivative(3, 2) == 12" },
          { name: "constant slope", assertion: "assert power_derivative(1, 9) == 1" },
        ],
      },
      practice: {
        prompt: "Edit power_derivative and run the power-rule tests.",
        answerType: "code",
      },
    }),
  ];
}
