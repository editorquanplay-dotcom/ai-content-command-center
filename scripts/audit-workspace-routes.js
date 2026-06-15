const fs = require('fs');
const path = require('path');

const appDir = path.join(process.cwd(), 'src', 'app');

function walk(dir, files = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(p, files);
    else if (entry.isFile() && entry.name === 'page.tsx') files.push(p);
  }
  return files;
}

function routeFor(file) {
  const rel = path.relative(appDir, file);
  const dir = path.dirname(rel);
  const parts = (dir === '.' ? [] : dir.split(path.sep)).filter(Boolean);
  const routeParts = parts.filter((part) => !(part.startsWith('(') && part.endsWith(')')) && !part.startsWith('@'));
  return routeParts.length ? '/' + routeParts.join('/') : '/';
}

const pages = walk(appDir);
const routes = new Map();

for (const page of pages) {
  const route = routeFor(page);
  if (!routes.has(route)) routes.set(route, []);
  routes.get(route).push(path.relative(process.cwd(), page));
}

console.log('ROUTE MAP');
for (const [route, files] of [...routes.entries()].sort()) {
  console.log(route, '=>', files.join(', '));
}

const duplicates = [...routes.entries()].filter(([, files]) => files.length > 1);
console.log('\nDUPLICATES');
if (!duplicates.length) {
  console.log('OK: no duplicate page routes.');
} else {
  for (const [route, files] of duplicates) {
    console.log('ERROR:', route, files);
  }
  process.exitCode = 1;
}

console.log('\nWORKSPACE WRAPPER CHECK');
let badWrapper = false;
const workspaceDir = path.join(appDir, '(workspace)');
if (fs.existsSync(workspaceDir)) {
  for (const page of walk(workspaceDir)) {
    const text = fs.readFileSync(page, 'utf8');
    if (text.includes('@/components/app-shell') || text.includes('<AppShell') || text.includes('UserWorkspaceShell')) {
      badWrapper = true;
      console.log('ERROR: wrapper found in', path.relative(process.cwd(), page));
    }
  }
}
if (!badWrapper) console.log('OK: no AppShell/UserWorkspaceShell wrapper inside workspace pages.');
if (badWrapper) process.exitCode = 1;
