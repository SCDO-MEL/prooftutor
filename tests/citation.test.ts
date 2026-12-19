import { describe, expect, it } from "vitest";
import { financeLecture } from "@/lib/lectures/finance";
import { verifyCitations } from "@/lib/verify/citation";

describe("citation grounding verifier", () => {
  it("passes an exact lecture quote and a supported claim", () => {
    const result = verifyCitations(
      financeLecture,
      [
        {
          quote:
            "The Sharpe ratio is the excess return of a portfolio per unit of total risk.",
          claim: "The Sharpe ratio measures excess return per unit of total risk.",
          pageHint: 2,
        },
      ],
      "card-pass",
    );
    expect(result.checks).toHaveLength(1);
    expect(result.checks[0]?.passed).toBe(true);
    expect(result.highlights[0]?.matched).toBe(true);
    expect(result.highlights[0]?.page).toBe(2);
  });

  it("flags a supported-looking quote paired with an unrelated claim", () => {
    const result = verifyCitations(
      financeLecture,
      [
        {
          quote: "The Sharpe ratio is the excess return of a portfolio per unit of total risk.",
          claim: "Photosynthesis converts sunlight into glucose inside chloroplasts.",
          pageHint: 2,
        },
      ],
      "card-claim-fail",
    );
    expect(result.checks[0]?.passed).toBe(false);
  });

  it("flags a fabricated quote", () => {
    const result = verifyCitations(
      financeLecture,
      [
        {
          quote: "The lecture proves that this identity was first published by a private lunar academy in 1687.",
          claim: "A fabricated historical claim that does not appear in the lecture.",
          pageHint: 2,
        },
      ],
      "card-fail",
    );
    expect(result.checks[0]?.passed).toBe(false);
    expect(result.highlights[0]?.matched).toBe(false);
  });
});
