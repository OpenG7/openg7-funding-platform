import { createHash } from 'node:crypto';
import { posix as path } from 'node:path';
import { createRequire } from 'node:module';

// Installation, history and the time-limited SessionEnd hook do not parse source.
const require = createRequire(import.meta.url);
let ts;

export const limits = {
  lines: 500,
  functionLines: 100,
  complexity: 20,
  dependencies: 20,
  cloneLines: 20,
  tinyLines: 15,
  tinyImports: 5
};

function decision(node) {
  return (
    ts.isIfStatement(node) ||
    ts.isIterationStatement(node, false) ||
    ts.isCaseClause(node) ||
    ts.isCatchClause(node) ||
    ts.isConditionalExpression(node) ||
    (ts.isBinaryExpression(node) &&
      [
        ts.SyntaxKind.AmpersandAmpersandToken,
        ts.SyntaxKind.BarBarToken,
        ts.SyntaxKind.QuestionQuestionToken
      ].includes(node.operatorToken.kind))
  );
}

function moduleName(node) {
  if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node))
    return node.moduleSpecifier;
  if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument))
    return node.argument.literal;
  if (
    ts.isImportEqualsDeclaration(node) &&
    ts.isExternalModuleReference(node.moduleReference)
  )
    return node.moduleReference.expression;
  if (
    ts.isCallExpression(node) &&
    (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
      (ts.isIdentifier(node.expression) && node.expression.text === 'require'))
  )
    return node.arguments[0];
}

function typeOnly(node) {
  if (
    ts.isImportTypeNode(node) ||
    node.isTypeOnly ||
    node.importClause?.isTypeOnly
  )
    return true;
  const clause = node.importClause;
  if (clause?.name) return false;
  const elements = (clause?.namedBindings ?? node.exportClause)?.elements;
  return elements?.length && elements.every((item) => item.isTypeOnly);
}

function target(file, name) {
  if (name.startsWith('.')) return path.join(path.dirname(file), name);
  if (name.startsWith('@openg7/funding-')) {
    const [, workspace, ...subpath] = name.split('/');
    const owner = ['funding-web', 'funding-api'].includes(workspace)
      ? 'apps'
      : 'packages';
    return [
      owner,
      workspace,
      ...(subpath.length ? subpath : ['src', 'index'])
    ].join('/');
  }
  return name;
}

function crossesBoundary(file, name) {
  const web = file.startsWith('apps/funding-web/');
  const shared = file.startsWith('packages/');
  return (
    (shared && name.startsWith('apps/')) ||
    (web && name.startsWith('apps/funding-api/')) ||
    (file.startsWith('apps/funding-api/') &&
      name.startsWith('apps/funding-web/')) ||
    ((web || shared) && /^(pg|postgres|stripe)(\/|$)/.test(name))
  );
}

// Only transient data contains import names and hashes. Reports retain counts and paths.
export function measure(file, text) {
  ts ??= require('typescript');
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest);
  const line = (position) =>
    source.getLineAndCharacterOfPosition(position).line + 1;
  const imports = new Set();
  let boundary = false;
  const bodies = [];
  const metrics = {
    file,
    lines: text ? line(text.length - 1) : 0,
    functionLines: 0,
    complexity: 0,
    dependencies: 0,
    signals: []
  };

  function visit(node, current) {
    const specifier = moduleName(node);
    if (specifier && ts.isStringLiteralLike(specifier)) {
      const name = target(file, specifier.text);
      boundary ||= crossesBoundary(file, name);
      if (!typeOnly(node)) imports.add(name);
    }
    if (ts.isFunctionLike(node) && node.body) {
      const start = line(node.getStart(source));
      const length = line(node.end) - start + 1;
      if (length > metrics.functionLines) {
        metrics.functionLines = length;
        metrics.longestAt = start;
      }
      if (length >= limits.cloneLines) {
        const body = node.body.getText(source);
        if (body.length >= 250)
          bodies.push(createHash('sha256').update(body).digest('hex'));
      }
      current = { complexity: 1, start };
    }
    if (current && decision(node)) current.complexity++;
    ts.forEachChild(node, (child) => visit(child, current));
    if (current && current.complexity > metrics.complexity) {
      metrics.complexity = current.complexity;
      metrics.complexAt = current.start;
    }
  }
  visit(source);
  metrics.dependencies = imports.size;
  for (const key of ['lines', 'functionLines', 'complexity', 'dependencies'])
    if (metrics[key] > limits[key]) metrics.signals.push(key);
  if (source.parseDiagnostics.length) metrics.signals.push('syntax');
  if (boundary) metrics.signals.push('boundary');
  return { metrics, imports, bodies };
}

function resolveModule(name, files) {
  const stem = name.replace(/\.([mc]?)js$/, '.$1ts');
  for (const file of [
    stem,
    name,
    name + '.ts',
    name + '.tsx',
    name + '.js',
    name + '/index.ts',
    name + '/index.js'
  ])
    if (files.has(file)) return file;
}

// Tarjan's strongly connected components also find cycles through unchanged files.
function markCycles(edges, files) {
  const stack = [];
  const active = new Set();
  const order = new Map();
  const low = new Map();
  function visit(file) {
    order.set(file, order.size);
    low.set(file, order.get(file));
    stack.push(file);
    active.add(file);
    for (const next of edges.get(file)) {
      if (!order.has(next)) {
        visit(next);
        low.set(file, Math.min(low.get(file), low.get(next)));
      } else if (active.has(next)) {
        low.set(file, Math.min(low.get(file), order.get(next)));
      }
    }
    if (low.get(file) !== order.get(file)) return;
    const members = [];
    do {
      const member = stack.pop();
      active.delete(member);
      members.push(member);
    } while (members.at(-1) !== file);
    if (members.length > 1 || edges.get(file).has(file)) {
      for (const member of members) {
        const metrics = files.get(member).metrics;
        metrics.signals.push('cycle');
        metrics.cycle = members[0];
      }
    }
  }
  for (const file of files.keys()) if (!order.has(file)) visit(file);
}

export function compareFiles(files) {
  const edges = new Map();
  const seen = new Map();
  for (const [file, { metrics, imports, bodies }] of files) {
    const dependencies = new Set();
    for (const name of imports) {
      const resolved = resolveModule(name, files);
      if (resolved) dependencies.add(resolved);
    }
    edges.set(file, dependencies);
    const tiny = [...dependencies].filter(
      (name) => files.get(name).metrics.lines <= limits.tinyLines
    );
    if (tiny.length >= limits.tinyImports)
      metrics.signals.push('fragmentation');

    for (const hash of bodies) {
      const first = seen.get(hash);
      if (!first) {
        seen.set(hash, metrics);
        continue;
      }
      for (const match of [first, metrics]) {
        if (match.duplicateOf) continue;
        match.signals.push('duplicate');
        match.duplicateOf = match === first ? file : first.file;
      }
    }
  }
  markCycles(edges, files);
}
