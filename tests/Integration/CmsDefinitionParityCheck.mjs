import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

// Read source definitions only. Does not use a database or start either app.
const definitions = JSON.parse(execFileSync('php', ['-r', "require 'vendor/autoload.php'; $app = require 'bootstrap/app.php'; $app->make(Illuminate\\Contracts\\Console\\Kernel::class)->bootstrap(); echo json_encode(collect(App\\Support\\SiteContent::definitions())->map(fn($def) => App\\Support\\SiteContent::defaults($def)));"], { encoding: 'utf8', maxBuffer: 5 * 1024 * 1024 }));
const sourceDir = new URL('../../resources/site-content/', import.meta.url);
const siteDir = new URL('../../../bb_website_revamp/src/content/pages/', import.meta.url);
const { readdirSync } = await import('node:fs');
function normalize(value) {
    if(Array.isArray(value)) return value.map(normalize);
    if(value && typeof value === 'object') return Object.fromEntries(Object.entries(value).filter(([key,v])=>key!=='phoneHref'&&v!==null&&v!==''&&!(typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===0)).map(([k,v])=>[k,normalize(v)]));
    return value;
}
for(const file of readdirSync(sourceDir).filter(f=>f.endsWith('.json'))) {
    const definition = JSON.parse(readFileSync(new URL(file,sourceDir),'utf8'));
    const fallback = JSON.parse(readFileSync(new URL(file,siteDir),'utf8'));
    assert.deepEqual(normalize(definitions[definition.path]),normalize(fallback),definition.path+' defaults differ between projects');
}
console.log(`PASS ${Object.keys(definitions).length} CMS definitions match website defaults.`);
