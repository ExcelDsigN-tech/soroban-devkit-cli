import type { Config } from "jest";

// eslint-disable-next-line @typescript-eslint/no-var-requires
const config: Config = require("../jest.config.js");

describe("jest.config.js", () => {
  it("collects coverage on a plain `npm test`, without extra flags", () => {
    expect(config.collectCoverage).toBe(true);
  });

  it("prints a coverage table and summary to the terminal", () => {
    expect(config.coverageReporters).toEqual(
      expect.arrayContaining(["text", "text-summary"]),
    );
  });

  it("measures src/, so untested files show up as gaps", () => {
    expect(config.collectCoverageFrom).toEqual(["src/**/*.ts"]);
  });
});
