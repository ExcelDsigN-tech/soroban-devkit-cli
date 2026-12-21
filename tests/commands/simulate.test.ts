import { Command } from "commander";
import { ContractSimulator } from "@soroban-devkit/core";
import { parseArgs, assertNoBlankOptions, registerSimulate } from "../../src/commands/simulate";

jest.mock("@soroban-devkit/core", () => ({
  ...jest.requireActual("@soroban-devkit/core"),
  ContractSimulator: jest.fn(),
}));

describe("parseArgs", () => {
  it("parses a JSON array of mixed types", () => {
    expect(parseArgs('["GABC...", 1000, true]')).toEqual(["GABC...", 1000, true]);
  });

  it("parses an empty array (the default)", () => {
    expect(parseArgs("[]")).toEqual([]);
  });

  it("throws a descriptive error for invalid JSON", () => {
    expect(() => parseArgs("not json")).toThrow("--args must be valid JSON");
  });

  it("throws for a JSON value that is not an array", () => {
    expect(() => parseArgs('{"a": 1}')).toThrow("--args must be a JSON array");
  });

  it("throws for a JSON string that is not an array", () => {
    expect(() => parseArgs('"hello"')).toThrow("--args must be a JSON array");
  });
});

describe("assertNoBlankOptions", () => {
  const valid = { contract: "CABC", method: "balance", caller: "GABC" };

  it("accepts non-blank values", () => {
    expect(() => assertNoBlankOptions(valid)).not.toThrow();
  });

  it.each(["contract", "method", "caller"] as const)(
    "names --%s when it is empty or whitespace-only",
    (name) => {
      for (const blank of ["", "   ", "\t\n"]) {
        expect(() => assertNoBlankOptions({ ...valid, [name]: blank })).toThrow(
          `--${name} must not be empty or whitespace-only`
        );
      }
    }
  );
});

describe("sdev simulate with a blank option", () => {
  beforeEach(() => {
    jest.spyOn(process.stderr, "write").mockImplementation(() => true);
  });

  afterEach(() => {
    jest.restoreAllMocks();
    process.exitCode = undefined;
  });

  it("fails with a specific error before any simulator or network call", async () => {
    const program = new Command();
    registerSimulate(program);

    await program.parseAsync([
      "node",
      "sdev",
      "simulate",
      "--contract",
      "CABC",
      "--method",
      "   ",
      "--caller",
      "GABC",
    ]);

    expect(process.exitCode).toBe(1);
    expect(process.stderr.write).toHaveBeenCalledWith(
      expect.stringContaining("--method must not be empty or whitespace-only")
    );
    expect(ContractSimulator).not.toHaveBeenCalled();
  });
});
