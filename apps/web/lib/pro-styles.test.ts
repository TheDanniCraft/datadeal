import { globSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";

// globals.css names the Pro components it styles. A new one without its
// stylesheet would show up bare, and nothing else would notice.
it("styles every HeroUI Pro component the site imports", () => {
  const app = join(import.meta.dirname, "../app");
  const styled = new Set(
    Array.from(
      readFileSync(join(app, "globals.css"), "utf8").matchAll(
        /@heroui-pro\/react\/css\/components\/([\w-]+)\.css/g,
      ),
      ([, name]) => name,
    ),
  );
  const kebab = (name: string) =>
    name.replace(/(?<=[a-z])(?=[A-Z])/g, "-").toLowerCase();
  const used = globSync("**/*.tsx", { cwd: app }).flatMap((file) => {
    const text = readFileSync(join(app, file), "utf8");
    return [
      ...Array.from(
        text.matchAll(/from "@heroui-pro\/react\/([\w-]+)"/g),
        ([, name]) => name,
      ),
      ...Array.from(
        text.matchAll(/import \{([^}]*)\} from "@heroui-pro\/react"/g),
        ([, names]) =>
          names
            .split(",")
            .map((name) => kebab(name.trim().split(" ")[0]))
            .filter(Boolean),
      ).flat(),
    ];
  });
  expect(used.length).toBeGreaterThan(5);
  expect(used.filter((name) => !styled.has(name))).toEqual([]);
});
