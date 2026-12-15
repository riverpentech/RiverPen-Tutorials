// Audits node_modules for CommonJS files that require() packages which resolve
// to ES module entry points (the ERR_REQUIRE_ESM failure mode that breaks
// Vercel's runtime wrapper even on Node versions with require(esm) support).
//
// Usage: node scripts/audit-cjs-esm.mjs [path-to-node_modules/.pnpm]
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pnpmDir = process.argv[2]
  ? path.resolve(process.argv[2])
  : path.join(repoRoot, 'node_modules', '.pnpm');

const REQUIRE_RE = /require\(\s*['"]([^'"]+)['"]\s*\)/g;
const SKIP_DIRS = new Set(['node_modules', '.git', 'test', 'tests', '__tests__', 'docs', 'example', 'examples']);

function readPkgJson(dir) {
  try {
    return JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'));
  } catch {
    return null;
  }
}

function nearestPkgJson(file) {
  let dir = path.dirname(file);
  while (true) {
    const candidate = path.join(dir, 'package.json');
    if (fs.existsSync(candidate)) {
      try {
        return { dir, json: JSON.parse(fs.readFileSync(candidate, 'utf8')) };
      } catch {
        return null;
      }
    }
    const parent = path.dirname(dir);
    if (parent === dir) return null;
    dir = parent;
  }
}

// A file is ESM if it is .mjs, or .js inside a "type": "module" package.
function isEsmFile(file) {
  if (file.endsWith('.mjs')) return true;
  if (!file.endsWith('.js')) return false;
  const pkg = nearestPkgJson(file);
  return pkg?.json?.type === 'module';
}

// A file is CJS if it is .cjs, or .js inside a non-"module" package.
function isCjsFile(file) {
  if (file.endsWith('.cjs')) return true;
  if (!file.endsWith('.js')) return false;
  const pkg = nearestPkgJson(file);
  return pkg?.json?.type !== 'module';
}

function* walk(dir) {
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name)) yield* walk(full);
    } else if (/\.(js|cjs|mjs)$/.test(entry.name)) {
      yield full;
    }
  }
}

// Each .pnpm/<key>/node_modules/<name> (or @scope/<name>) is one installed
// instance of a package.
function* packageInstances() {
  let versionDirs;
  try {
    versionDirs = fs.readdirSync(pnpmDir, { withFileTypes: true });
  } catch {
    console.error(`Cannot read ${pnpmDir}`);
    process.exit(1);
  }
  for (const v of versionDirs) {
    if (!v.isDirectory()) continue;
    const nm = path.join(pnpmDir, v.name, 'node_modules');
    let entries;
    try {
      entries = fs.readdirSync(nm, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      if (entry.name.startsWith('@')) {
        let scoped;
        try {
          scoped = fs.readdirSync(path.join(nm, entry.name), { withFileTypes: true });
        } catch {
          continue;
        }
        for (const sub of scoped) {
          const dir = path.join(nm, entry.name, sub.name);
          if (sub.isDirectory()) yield { name: `${entry.name}/${sub.name}`, dir };
        }
      } else if (entry.isDirectory()) {
        yield { name: entry.name, dir: path.join(nm, entry.name) };
      }
    }
  }
}

const edges = new Map(); // key: requirer -> spec -> target
const unresolvable = new Map();
let filesScanned = 0;

for (const { name, dir } of packageInstances()) {
  const pkg = readPkgJson(dir);
  if (!pkg) continue;

  for (const file of walk(dir)) {
    let content;
    try {
      content = fs.readFileSync(file, 'utf8');
    } catch {
      continue;
    }
    if (!content.includes('require(')) continue;
    filesScanned++;

    const requiringIsCjs = isCjsFile(file);
    if (!requiringIsCjs) continue; // ESM files don't use require()

    REQUIRE_RE.lastIndex = 0;
    let match;
    while ((match = REQUIRE_RE.exec(content))) {
      const spec = match[1];
      if (spec.startsWith('.') || spec.startsWith('node:')) continue;

      let resolved;
      try {
        resolved = createRequire(file).resolve(spec);
      } catch {
        // require() of this specifier fails outright (e.g. exports map with
        // no require/default condition). Also a runtime break for CJS callers.
        const key = `${name} -> ${spec}`;
        if (!unresolvable.has(key)) unresolvable.set(key, file);
        continue;
      }

      if (!isEsmFile(resolved)) continue;

      const targetPkg = nearestPkgJson(resolved);
      const targetName = targetPkg?.json?.name ?? resolved;
      const rel = path.relative(dir, file).split(path.sep).join('/');
      const key = `${name} -> ${spec}`;
      if (!edges.has(key)) {
        edges.set(key, {
          requirer: `${name}@${pkg.version}`,
          file: rel,
          spec,
          target: `${targetName}@${targetPkg?.json?.version ?? '?'} (${path.relative(repoRoot, resolved).split(path.sep).join('/')})`,
        });
      }
    }
  }
}

console.log(`Scanned ${filesScanned} CJS files across ${pnpmDir}`);
console.log(`\n=== CJS require() -> ESM resolution (${edges.size}) ===`);
for (const e of [...edges.values()].sort((a, b) => a.requirer.localeCompare(b.requirer))) {
  console.log(`${e.requirer}\n    ${e.file}\n    require('${e.spec}') -> ${e.target}`);
}
console.log(`\n=== require() unresolvable from CJS (${unresolvable.size}) ===`);
for (const [key, file] of [...unresolvable.entries()].sort()) {
  console.log(`${key}\n    in ${path.relative(repoRoot, file).split(path.sep).join('/')}`);
}
