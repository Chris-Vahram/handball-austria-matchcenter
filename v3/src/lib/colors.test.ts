import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Colours live as tokens in `:root` of globals.css; everything else uses var(--…).
const HEX = /#[0-9a-f]{3,8}\b/gi;

const tsxFiles = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true, recursive: true })
    .filter((e) => e.isFile() && e.name.endsWith(".tsx"))
    .map((e) => join(e.parentPath, e.name));

describe("colour tokens", () => {
  it("globals.css has no hex colour outside :root", () => {
    const css = readFileSync("app/globals.css", "utf8").replace(/:root\s*\{[^}]*\}/, "");
    expect(css.match(HEX) ?? []).toEqual([]);
  });

  it("tsx files have no hex colour literal (except themeColor)", () => {
    const hits = [...tsxFiles("app"), ...tsxFiles("components")].flatMap((file) =>
      readFileSync(file, "utf8")
        .split("\n")
        // Only quoted values like "#fff" count; anchors such as href="#tabelle" do not match the hex shape.
        .filter((line) => /["'`]#[0-9a-f]{3,8}["'`]/i.test(line) && !(file.endsWith(join("app", "layout.tsx")) && line.includes("themeColor")))
        .map((line) => `${file}: ${line.trim()}`)
    );
    expect(hits).toEqual([]);
  });
});
