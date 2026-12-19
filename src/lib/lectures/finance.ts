import type { Lecture, LectureSummary } from "../types";

export const financeLecture: Lecture = {
  id: "quant-finance",
  title: "Quantitative Finance & Risk",
  course: "FIN 412 · Lecture 7",
  sourceKind: "builtin",
  pages: [
    {
      page: 1,
      section: "Compounding and holding-period return",
      paragraphs: [
        "A holding-period return measures the gain on an investment over a stated window. If a portfolio starts at V0 and ends at V1, the simple holding-period return is R = (V1 - V0) / V0.",
        "Compounding reinvests each period's gain. After n periods at a constant rate r, future value is FV = PV * (1 + r)^n. Discrete compounding is the classroom default unless the notes explicitly switch to continuous compounding.",
        "Worked figure used throughout this lecture: a principal of 1000 compounded annually at 5 percent for 3 years grows to FV = 1000 * (1.05)^3 = 1157.625.",
        "Continuous compounding uses FV = PV * e^(r t). The continuously compounded rate is not interchangeable with the annually compounded rate without conversion.",
      ],
    },
    {
      page: 2,
      section: "Sharpe ratio",
      paragraphs: [
        "The Sharpe ratio is the excess return of a portfolio per unit of total risk. It is defined as S = (Rp - Rf) / sigma_p, where Rp is the portfolio return, Rf is the risk-free rate, and sigma_p is the standard deviation of portfolio returns.",
        "A higher Sharpe ratio means the portfolio delivered more excess return for each unit of volatility. The ratio is silent about skewness and tail risk, so it is a first filter rather than a complete risk report.",
        "Classroom example: Rp = 0.12, Rf = 0.03, and sigma_p = 0.15. Excess return is 0.12 - 0.03 = 0.09, and the Sharpe ratio is 0.09 / 0.15 = 0.6.",
        "Do not divide excess return by variance. Variance is sigma squared; the Sharpe ratio uses volatility, the standard deviation.",
      ],
    },
    {
      page: 3,
      section: "Present value and discounting",
      paragraphs: [
        "Present value converts a future cash flow into today's dollars by discounting. For a single cash flow C received in n years at discount rate r, PV = C / (1 + r)^n.",
        "Discounting is the inverse of compounding. A larger discount rate or a longer horizon both reduce present value.",
        "Worked figure: a cash flow of 1000 received in 2 years, discounted at 8 percent, has PV = 1000 / (1.08)^2 = 857.3388203017833.",
        "When cash flows arrive at several dates, present value is the sum of the individually discounted cash flows. Adding the undiscounted cash flows first and discounting once is incorrect unless every cash flow shares the same date.",
      ],
    },
    {
      page: 4,
      section: "Black-Scholes building blocks",
      paragraphs: [
        "The Black-Scholes model prices a European call under geometric Brownian motion, constant volatility, and a constant risk-free rate. The call price is C = S * N(d1) - K * e^(-r T) * N(d2).",
        "The intermediate terms are d1 = (ln(S / K) + (r + sigma^2 / 2) * T) / (sigma * sqrt(T)) and d2 = d1 - sigma * sqrt(T). N is the standard normal cumulative distribution function.",
        "Worked figure used in section: S = 100, K = 100, r = 0.05, sigma = 0.2, T = 1. Then sigma * sqrt(T) = 0.2, and d1 = (ln(1) + (0.05 + 0.02) * 1) / 0.2 = 0.35. Then d2 = 0.35 - 0.2 = 0.15.",
        "Black-Scholes is a model, not a law. It assumes continuous trading, no transaction costs, and lognormal prices. Those assumptions fail in stressed markets, which is why the lecture treats the formula as a benchmark.",
      ],
    },
    {
      page: 5,
      section: "Risk limits and what the ratios omit",
      paragraphs: [
        "Volatility is a dispersion measure. It does not, by itself, say how much capital is lost in a crash. Pair the Sharpe ratio with drawdown and scenario checks before treating a strategy as low risk.",
        "The risk-free rate in the Sharpe ratio must match the return horizon. Mixing a monthly portfolio return with an annual risk-free rate produces a meaningless ratio.",
        "Students should recompute every numerical example from the formula rather than memorizing the rounded classroom result. The lecture's Sharpe example equals 0.6 exactly under the stated inputs.",
      ],
    },
  ],
};

export const financeSummary: LectureSummary = {
  id: financeLecture.id,
  title: financeLecture.title,
  course: financeLecture.course,
  blurb: "Compounding, present value, the Sharpe ratio, and the Black-Scholes d1 and d2 terms, with every classroom figure written out.",
  topics: ["Sharpe ratio", "Black-Scholes", "Present value", "Compounding"],
  pageCount: financeLecture.pages.length,
};
