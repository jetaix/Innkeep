import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Chrome and Safari run the same extension. Safari's Xcode project
 * (safari/Innkeep) does not hold a copy of it: it points at the files of this
 * folder, one by one. These tests fail as soon as the two could drift apart:
 * a file Chrome ships that Safari leaves out, a copy of the extension's logic
 * kept under safari/, or a change to what Safari reads made only at build time.
 */

const root = path.join(__dirname, "..");
const project = readFileSync(path.join(root, "safari/Innkeep/Innkeep.xcodeproj/project.pbxproj"), "utf8");
const graft = readFileSync(path.join(root, "mobile/.ci/graft-safari.sh"), "utf8");

/** What Chrome loads: the folder as scripts/zip-extension.mjs packs it, without docs and tests. */
const LEFT_OUT = [/\.md$/, /\.test\.ts$/, /^\.DS_Store$/];
const shipped = readdirSync(__dirname, { withFileTypes: true })
  .filter((entry) => !LEFT_OUT.some((pattern) => pattern.test(entry.name)))
  .map((entry) => entry.name)
  .sort();

/** The Xcode id of the reference to `extension/<name>`, if the project has one. */
const reference = (name: string) =>
  new RegExp(
    `(\\w{24}) /\\* ${name.replace(/\./g, "\\.")} \\*/ = \\{isa = PBXFileReference;[^}]*path = \\.\\./\\.\\./\\.\\./extension/${name.replace(/\./g, "\\.")};`,
  ).exec(project)?.[1];

/** The files each "copy into the bundle" phase lists, by phase. */
const resourcePhases = [
  ...project.matchAll(/isa = PBXResourcesBuildPhase;[\s\S]*?files = \(([\s\S]*?)\);/g),
].map((match) => match[1]);
/** The two extension targets (iOS and macOS): the phases that copy manifest.json. */
const extensionPhases = resourcePhases.filter((files) => files.includes("/* manifest.json in Resources */"));

describe("the Safari extension is the Chrome extension", () => {
  it("has an iOS and a macOS extension target", () => {
    expect(extensionPhases).toHaveLength(2);
  });

  it.each(shipped)("ships extension/%s in both Safari targets", (name) => {
    const id = reference(name);
    expect(id, `safari/Innkeep/Innkeep.xcodeproj does not point at extension/${name}`).toBeDefined();
    const builds = [
      ...project.matchAll(
        new RegExp(`(\\w{24}) /\\* [^*]+ in Resources \\*/ = \\{isa = PBXBuildFile; fileRef = ${id} `, "g"),
      ),
    ].map((match) => match[1]);
    for (const files of extensionPhases) {
      expect(
        builds.some((build) => files.includes(build)),
        `extension/${name} is not copied into one of the Safari extension targets`,
      ).toBe(true);
    }
  });

  it("keeps no copy of the extension's code under safari/", () => {
    // safari/build is what `bun run build:safari` writes (git ignores it): the built app holds the files on purpose.
    const built = path.join(root, "safari", "build");
    const copies = readdirSync(path.join(root, "safari"), { recursive: true, withFileTypes: true })
      .filter((entry) => !`${entry.parentPath}${path.sep}`.startsWith(`${built}${path.sep}`))
      .filter((entry) => entry.isFile() && shipped.includes(entry.name))
      .map((entry) => path.join(entry.parentPath, entry.name));
    expect(copies).toEqual([]);
  });

  it("changes only Safari's permission and description when the iPhone build wraps it", () => {
    const changed = [...graft.matchAll(/manifest\.(\w+)\s*=/g)].map((match) => match[1]).sort();
    expect(changed).toEqual(["description", "permissions"]);
    expect(graft).toContain('"nativeMessaging"');
  });
});
