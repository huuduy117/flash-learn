import fs from 'node:fs';
import path from 'node:path';

const projectRoot = 'D:/backup data/project X';
const UA = path.join(projectRoot, '.ua/tmp/');

const scan = JSON.parse(fs.readFileSync(UA + 'ua-scan-files.json', 'utf8'));
const imp = JSON.parse(fs.readFileSync(UA + 'ua-import-map-output.json', 'utf8'));

// ---- Step A narrative fields (from manifests + README) ----
// name: root package.json name = "flashlearn"
const name = 'flashlearn';
// rawDescription: root package.json description
const rawDescription = 'FlashLearn — AI flashcard app (Next.js frontend + Express backend)';
// frameworks: matched against manifest dependency names
// backend: express, vitest ; frontend: next, react, tailwindcss
const frameworks = ['Express', 'Next.js', 'React', 'Tailwind CSS', 'Vitest'];
// languages: deduplicated + alphabetically sorted, from script's byLanguage tally
const languages = Object.keys(scan.stats.byLanguage).sort();

// ---- Step 2: description ----
let description = '';
if (rawDescription && rawDescription.trim()) {
  description = rawDescription.trim();
  if (!description.endsWith('.') && !description.endsWith('!') && !description.endsWith('?')) {
    description += '.';
  }
} else {
  description = 'No description available';
}

if (scan.totalFiles > 100) {
  description += ' Note: this project has over 100 source files; consider scoping analysis to a subdirectory for faster results.';
}

// ---- Assemble final result (strip scriptCompleted/stats/failures from scripts) ----
const result = {
  name,
  description,
  languages,
  frameworks,
  files: scan.files,
  totalFiles: scan.totalFiles,
  filteredByIgnore: scan.filteredByIgnore,
  estimatedComplexity: scan.estimatedComplexity,
  importMap: imp.importMap,
};

// validate
if (result.files.length !== result.totalFiles) {
  throw new Error(`files length ${result.files.length} != totalFiles ${result.totalFiles}`);
}
const scanPaths = new Set(scan.files.map(f => f.path));
const impPaths = new Set(Object.keys(result.importMap));
const missing = [...scanPaths].filter(p => !impPaths.has(p));
if (missing.length) throw new Error(`importMap missing ${missing.length} files`);

const outDir = path.join(projectRoot, '.ua/intermediate');
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'scan-result.json'), JSON.stringify(result, null, 2), 'utf8');

console.log('Wrote', path.join(outDir, 'scan-result.json'));
console.log('name:', result.name);
console.log('totalFiles:', result.totalFiles);
console.log('byCategory:', JSON.stringify(scan.stats.byCategory));
console.log('complexity:', result.estimatedComplexity);
console.log('languages:', languages.join(', '));
console.log('frameworks:', frameworks.join(', '));
console.log('importMap entries:', Object.keys(result.importMap).length);
