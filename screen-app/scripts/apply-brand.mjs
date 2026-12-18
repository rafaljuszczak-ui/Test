#!/usr/bin/env node
// Copies the app name from apps/mobile/brand.json into the files that can't
// read it at runtime: the iOS broadcast extension, Supabase config, package
// names and the README. The app itself (app.config.js, src/brand.ts) reads
// brand.json directly, so this is only needed after changing the name.
//
//   node scripts/apply-brand.mjs        (or: npm run brand, in apps/mobile)
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const brand = JSON.parse(readFileSync(join(root, 'apps/mobile/brand.json'), 'utf8'));

if (!/^[a-z][a-z0-9]*$/.test(brand.slug)) {
  console.error(`brand.json: slug must be lowercase letters and digits, got "${brand.slug}"`);
  process.exit(1);
}

const { name, slug } = brand;
const rules = [
  // bundle ids, App Group and extension id: app.<slug>.mobile[.broadcast]
  [/app\.[a-z0-9]+\.mobile/g, `app.${slug}.mobile`],
  // store product ids: <slug>_credits_50
  [/\b[a-z0-9]+_credits_(\d+)\b/g, `${slug}_credits_$1`],
  // URL scheme in docs: <slug>://verify
  [/\b[a-z0-9]+:\/\/verify\b/g, `${slug}://verify`],
  // npm package scope
  [/@[a-z0-9]+\/(privacy-relay|db-tests)/g, `@${slug}/$1`],
  // Supabase project id
  [/^project_id = "[^"]*"/m, `project_id = "${slug}"`],
  // name shown under the iOS extension
  [/(<key>CFBundleDisplayName<\/key>\s*<string>)[^<]*(<\/string>)/, `$1${name}$2`],
  // README title
  [/^# .*$/m, `# ${name}`],
];

const files = [
  'README.md',
  'apps/mobile/native/ios/BroadcastExtension/Info.plist',
  'apps/mobile/native/ios/BroadcastExtension/SampleHandler.swift',
  'apps/mobile/native/ios/BroadcastExtension/BroadcastExtension.entitlements',
  'apps/mobile/native/ios/BroadcastExtension/README.md',
  'supabase/config.toml',
  'services/privacy-relay/package.json',
  'services/privacy-relay/package-lock.json',
  'supabase/tests/package.json',
  'supabase/tests/package-lock.json',
];

for (const rel of files) {
  const path = join(root, rel);
  const before = readFileSync(path, 'utf8');
  let after = before;
  for (const [pattern, replacement] of rules) {
    // README title and Info.plist name only apply to their own files
    if (String(pattern).startsWith('/^# ') && rel !== 'README.md') continue;
    after = after.replace(pattern, replacement);
  }
  if (after !== before) {
    writeFileSync(path, after);
    console.log(`updated ${rel}`);
  }
}
console.log(`Brand is now "${name}" (${slug}). Create the matching store products and bundle ids before release.`);
