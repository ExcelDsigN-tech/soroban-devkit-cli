import fs from "fs";
import os from "os";
import path from "path";
import { version } from "../package.json";
import { CONFIG_FILE } from "../src/utils/config";

/** Thrown by the mocked process.exit so Commander's --version exit stops the run. */
class ExitSignal extends Error {
  constructor(readonly code: number | undefined) {
    super(`process.exit(${code})`);
  }
}

describe("sdev --version", () => {
  let tmpDir: string;
  let originalCwd: string;
  let originalArgv: string[];

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "sdev-version-test-"));
    originalCwd = process.cwd();
    originalArgv = process.argv;
    process.chdir(tmpDir);
  });

  afterEach(() => {
    jest.restoreAllMocks();
    process.argv = originalArgv;
    process.chdir(originalCwd);
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("prints the package version from an empty directory without touching sdev.config.json", () => {
    expect(fs.readdirSync(tmpDir)).toEqual([]);

    let stdout = "";
    jest.spyOn(process.stdout, "write").mockImplementation((chunk) => {
      stdout += String(chunk);
      return true;
    });
    jest.spyOn(process, "exit").mockImplementation((code) => {
      throw new ExitSignal(code as number | undefined);
    });
    const touchedPaths: string[] = [];
    for (const method of ["existsSync", "readFileSync"] as const) {
      const real = fs[method] as (p: fs.PathLike, ...rest: never[]) => unknown;
      jest.spyOn(fs, method).mockImplementation(((p: fs.PathLike, ...rest: never[]) => {
        touchedPaths.push(String(p));
        return real(p, ...rest);
      }) as never);
    }

    process.argv = ["node", "sdev", "--version"];
    let exit: ExitSignal | undefined;
    jest.isolateModules(() => {
      try {
        require("../src/cli");
      } catch (err) {
        if (!(err instanceof ExitSignal)) throw err;
        exit = err;
      }
    });

    expect(exit?.code).toBe(0);
    expect(stdout.trim()).toBe(version);
    expect(touchedPaths.filter((p) => p.endsWith(CONFIG_FILE))).toEqual([]);
  });
});
