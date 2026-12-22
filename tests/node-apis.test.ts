import * as fs from "fs";
import * as path from "path";
import { builtinModules } from "module";

const ROOT = path.join(__dirname, "..");

function srcFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return srcFiles(full);
    return entry.name.endsWith(".ts") ? [full] : [];
  });
}

function importedBuiltins(): Set<string> {
  const found = new Set<string>();
  for (const file of srcFiles(path.join(ROOT, "src"))) {
    for (const [, spec] of fs
      .readFileSync(file, "utf-8")
      .matchAll(/from\s+"([^"]+)"/g)) {
      const name = spec.replace(/^node:/, "");
      if (builtinModules.includes(name)) found.add(name);
    }
  }
  return found;
}

function documentedBuiltins(): Set<string> {
  const doc = fs.readFileSync(path.join(ROOT, "ARCHITECTURE.md"), "utf-8");
  const section = doc.split("## Node APIs used")[1]?.split(/\n## /)[0] ?? "";
  const names = [...section.matchAll(/`([a-z_/]+)`/g)].map(([, n]) => n);
  return new Set(names.filter((n) => builtinModules.includes(n)));
}

describe("ARCHITECTURE.md Node APIs section", () => {
  it("lists exactly the Node built-in modules imported across src/", () => {
    expect(documentedBuiltins()).toEqual(importedBuiltins());
  });
});
