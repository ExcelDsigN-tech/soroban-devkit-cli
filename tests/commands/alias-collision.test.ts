import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import { Command } from "commander";
import { ContractMonitor, ContractSimulator } from "@soroban-devkit/core";
import { registerConfig } from "../../src/commands/config";
import { registerSimulate } from "../../src/commands/simulate";
import { registerMonitor } from "../../src/commands/monitor";
import { CONFIG_FILE } from "../../src/utils/config";

jest.mock("@soroban-devkit/core", () => ({
  ...jest.requireActual("@soroban-devkit/core"),
  ContractSimulator: jest.fn(),
  ContractMonitor: jest.fn(),
}));

const TOKEN_ID = "CCEQRERHTDQU5Q45JRBRWSFF6QS22TWRURAIOH27FK23ZPOB6YNXRHSX";
const MULTISIG_ID = "CCJZKGFUIHYBKZNGO4AW5HHYPJ4PLVYDJ2B342BLG3V5J23KI3CIAKUO";

// Alias names that are also option names somewhere in the CLI.
const ALIASES = { contract: TOKEN_ID, network: MULTISIG_ID, filter: TOKEN_ID };

describe("alias names that collide with flag names", () => {
  let tmpDir: string;
  let originalCwd: string;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "sdev-alias-collision-"));
    originalCwd = process.cwd();
    process.chdir(tmpDir);
    jest.spyOn(process.stdout, "write").mockImplementation(() => true);
    jest.spyOn(process.stderr, "write").mockImplementation(() => true);
  });

  afterEach(() => {
    jest.restoreAllMocks();
    process.chdir(originalCwd);
    fs.rmSync(tmpDir, { recursive: true, force: true });
    process.exitCode = undefined;
  });

  const writeAliases = (): void =>
    fs.writeFileSync(
      path.join(tmpDir, CONFIG_FILE),
      JSON.stringify({ aliases: ALIASES }),
    );

  const readAliases = (): Record<string, string> =>
    JSON.parse(fs.readFileSync(path.join(tmpDir, CONFIG_FILE), "utf-8"))
      .aliases;

  it.each(Object.keys(ALIASES))(
    "config add-alias stores an alias literally named %s",
    async (name) => {
      const program = new Command();
      registerConfig(program);

      await program.parseAsync([
        "node",
        "sdev",
        "config",
        "add-alias",
        name,
        TOKEN_ID,
      ]);

      expect(process.exitCode).toBeUndefined();
      expect(readAliases()).toEqual({ [name]: TOKEN_ID });
    },
  );

  it("config add-alias rejects a dash-prefixed name as an unknown option", async () => {
    const program = new Command().exitOverride();
    registerConfig(program);

    await expect(
      program.parseAsync([
        "node",
        "sdev",
        "config",
        "add-alias",
        "--network",
        TOKEN_ID,
      ]),
    ).rejects.toMatchObject({ code: "commander.unknownOption" });
    expect(fs.existsSync(path.join(tmpDir, CONFIG_FILE))).toBe(false);
  });

  it("config add-alias accepts a dash-prefixed name after --", async () => {
    const program = new Command();
    registerConfig(program);

    await program.parseAsync([
      "node",
      "sdev",
      "config",
      "add-alias",
      "--",
      "--network",
      TOKEN_ID,
    ]);

    expect(readAliases()).toEqual({ "--network": TOKEN_ID });
  });

  it("simulate --contract contract resolves the alias and still honours --network", async () => {
    writeAliases();
    const simulate = jest.fn().mockResolvedValue({ success: true });
    jest
      .mocked(ContractSimulator)
      .mockImplementation(() => ({ simulate }) as never);
    const program = new Command();
    registerSimulate(program);

    await program.parseAsync([
      "node",
      "sdev",
      "simulate",
      "--contract",
      "contract",
      "--method",
      "balance",
      "--caller",
      "GABC",
      "--network",
      "futurenet",
      "--json",
    ]);

    expect(process.exitCode).toBe(0);
    expect(simulate).toHaveBeenCalledWith(TOKEN_ID, "balance", [], "GABC");
    expect(ContractSimulator).toHaveBeenCalledWith(
      expect.objectContaining({
        networkPassphrase: expect.stringContaining("Future"),
      }),
    );
  });

  it("simulate --contract network resolves the alias, not the network option", async () => {
    writeAliases();
    const simulate = jest.fn().mockResolvedValue({ success: true });
    jest
      .mocked(ContractSimulator)
      .mockImplementation(() => ({ simulate }) as never);
    const program = new Command();
    registerSimulate(program);

    await program.parseAsync([
      "node",
      "sdev",
      "simulate",
      "--contract",
      "network",
      "--method",
      "balance",
      "--caller",
      "GABC",
      "--json",
    ]);

    expect(simulate).toHaveBeenCalledWith(MULTISIG_ID, "balance", [], "GABC");
  });

  it("monitor --contract takes colliding aliases as values and stops at the next real flag", async () => {
    writeAliases();
    const monitor: Record<string, jest.Mock> = {
      start: jest.fn().mockRejectedValue(new Error("stop here")),
    };
    const watch = jest.fn(() => monitor);
    monitor.watch = watch;
    monitor.on = jest.fn(() => monitor);
    jest.mocked(ContractMonitor).mockImplementation(() => monitor as never);
    const program = new Command();
    registerMonitor(program);

    await program.parseAsync([
      "node",
      "sdev",
      "monitor",
      "--contract",
      "contract",
      "network",
      "filter",
      "--filter",
      "transfer",
    ]);

    expect(watch).toHaveBeenCalledWith(
      expect.objectContaining({
        contractIds: [TOKEN_ID, MULTISIG_ID, TOKEN_ID],
        eventFilter: ["transfer"],
      }),
    );
  });
});
