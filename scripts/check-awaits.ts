#!/usr/bin/env tsx
/**
 * Fails when a promise is started and dropped: a call used as a statement
 * whose result can be awaited but is not. The database is asynchronous, so a
 * query without `await` runs late or not at all, and nothing else says so.
 * Biome's own rule does not see through the query builder's types; this asks
 * the TypeScript compiler, which does. Write `void call()` to drop one on purpose.
 * Runs on Node through tsx: the compiler's synchronous client does not start in Bun.
 */
import path from "node:path";
import {
  type CallExpression,
  isCallExpression,
  isExpressionStatement,
  isPropertyAccessExpression,
  type Node,
  type SourceFile,
} from "typescript/ast";
import { API, flattenDiagnosticMessage, type Type } from "typescript/sync";

const root = path.resolve(import.meta.dirname, "..");
const configFile = path.join(root, "tsconfig.json");
const source = `${path.join(root, "src").split(path.sep).join("/")}/`;

using api = new API({ cwd: root });
using snapshot = api.createSnapshot({ openProjects: [configFile] });
const project = snapshot.getConfiguredProject(configFile);
if (!project) throw new Error(`Cannot read ${configFile}`);
const { checker, parsedCommandLine, program } = project;
if (parsedCommandLine.errors.length > 0) {
  throw new Error(parsedCommandLine.errors.map((error) => flattenDiagnosticMessage(error, "\n")).join("\n"));
}

const awaitable = (type: Type): boolean =>
  type.isUnionType() ? type.getTypes().some(awaitable) : type.getProperty("then") !== undefined;

/** `promise.catch(...)` deals with the failure, so it is not dropped. */
const handled = (call: CallExpression) =>
  isPropertyAccessExpression(call.expression) && call.expression.name.text === "catch";

const dropped: string[] = [];
function visit(node: Node, file: SourceFile) {
  if (isExpressionStatement(node) && isCallExpression(node.expression)) {
    const call = node.expression;
    if (!handled(call) && awaitable(checker.getTypeAtLocation(call))) {
      const { line, character } = file.getLineAndCharacterOfPosition(call.getStart(file));
      const text = call.getText(file).split("\n")[0].slice(0, 80);
      dropped.push(`${path.relative(root, file.fileName)}:${line + 1}:${character + 1}  ${text}`);
    }
  }
  node.forEachChild((child) => visit(child, file));
}

for (const fileName of program.getSourceFileNames()) {
  if (!fileName.startsWith(source)) continue;
  const file = program.getSourceFile(fileName);
  if (!file) throw new Error(`Cannot read ${fileName}`);
  visit(file, file);
}

if (dropped.length > 0) {
  console.error(`Promises started and not awaited (add "await", or "void" to drop on purpose):\n`);
  for (const line of dropped) console.error(`  ${line}`);
  process.exit(1);
}
console.log("Every promise is awaited.");
