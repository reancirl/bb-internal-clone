import { reviewUrls } from './review-urls.mjs';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { setTimeout } from 'node:timers/promises';

// Disposable review database and local servers only; snapshots are restored in finally.
const { internal, website } = reviewUrls();
const version = execFileSync('php', ['-r', "echo hash_file('xxh128', 'public/build/manifest.json');"], { encoding: 'utf8' });
const cookies = new Map();
let checks = 0;
async function admin(path, method = 'GET', body) {
    const headers = { Accept: 'application/json', 'X-Inertia': 'true', 'X-Inertia-Version': version, Cookie: [...cookies].map(([k,v]) => `${k}=${v}`).join('; ') };
    if (cookies.has('XSRF-TOKEN')) headers['X-XSRF-TOKEN'] = decodeURIComponent(cookies.get('XSRF-TOKEN'));
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const response = await fetch(internal + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), redirect: 'manual' });
    for (const line of response.headers.getSetCookie()) { const cookie = line.split(';')[0], i = cookie.indexOf('='); cookies.set(cookie.slice(0,i),cookie.slice(i+1)); }
    assert.ok(response.status < 400, `${method} ${path}: ${response.status}`);
    return response;
}
async function edit(id) { return (await (await admin(`/admin/site-pages/${id}/edit`)).json()).props.page; }
async function publish(page, values) {
    const current = await edit(page.id);
    await admin(`/admin/site-pages/${page.id}/publish`, 'POST', { version: current.version, values });
    const saved = await edit(page.id);
    assert.equal(saved.status, 'published', `${page.path} did not publish`);
    // Laravel's TrimStrings middleware trims request strings, including untouched fresh defaults.
    const submitted = JSON.parse(JSON.stringify(values), (_key, value) => typeof value === 'string' ? value.trim() : value);
    assert.deepEqual(saved.values, submitted, `${page.path} validation changed submitted content`);
}
async function page(path, expected) {
    let raw = '', text = '';
    for (let i=0;i<6;i++) {
        const response = await fetch(website + path);
        assert.equal(response.status,200,path);
        raw = await response.text();
        text = raw.replace(/<script\b[^]*?<\/script>/g,'').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ');
        if(expected.every(s=>text.includes(s))) break;
        await setTimeout(500);
    }
    for(const value of expected) assert.ok(text.includes(value),`${path} missing ${value}`);
    console.log('PASS '+path); checks++;
    return raw;
}
await admin('/login');
await admin('/login','POST',{email:'cms-review@example.test',password:'cms-review-only'});
const listing = (await (await admin('/admin/site-pages')).json()).props.pages;
const paths = ['/website-settings','/gallery','/communities','/cornerstone-estates','/find-a-home/home-models/the-outlaw','/projects/by-model/the-tie-hack-lot-12'];
const originals = [];
for (const path of paths) originals.push(await edit(listing.find(p=>p.path===path).id));
const find = path => originals.find(p=>p.path===path);
try {
    const settings = find('/website-settings'), values = structuredClone(settings.values);
    values.contact.phone = '+1 307-555-0198'; values.contact.email = 'cms-review@example.test';
    values.contact.address = 'CMS review office address'; values.contact.officeHours = 'CMS review office hours';
    values.navigation.items[0].label = 'CMS Review Navigation';
    values.forms.contactEnabled = false;
    await publish(settings, values);
    const home = await page('/', ['CMS Review Navigation','+1 307-555-0198','cms-review@example.test','CMS review office address']);
    assert.ok(home.includes('tel:+13075550198')); checks++;
    await page('/about',['CMS Review Navigation','+1 307-555-0198']);

    const gallery = find('/gallery'), photos = structuredClone(gallery.values);
    photos.collections.items[0].title = 'CMS Review Gallery Collection';
    photos.collections.items[0].categories = ['CMS REVIEW CATEGORY'];
    await publish(gallery,photos);
    await page('/gallery',['CMS Review Gallery Collection','CMS REVIEW CATEGORY']);

    const community = find('/communities'), locations = structuredClone(community.values);
    locations.profiles.items[0].tagline = 'CMS review community tagline';
    locations.profiles.items[0].guideClimate = 'CMS review local climate guidance';
    const extra = structuredClone(locations.profiles.items[0]);
    extra.slug = 'cms-review-town'; extra.label = 'CMS Review Town'; extra.shortName = 'CMS Review';
    locations.profiles.items.push(extra);
    await publish(community,locations);
    await page('/communities/buffalo',['CMS review community tagline']);
    await page('/learn/locations/buffalo',['CMS review local climate guidance']);
    await page('/communities/cms-review-town',['CMS Review Town']);
    await page('/learn/locations/cms-review-town',['CMS review local climate guidance']);
    const sitemap = await (await fetch(website+'/sitemap.xml')).text();
    assert.ok(sitemap.includes('/communities/cms-review-town')); assert.ok(sitemap.includes('/learn/locations/cms-review-town')); checks++;

    const corner = find('/cornerstone-estates'), map = structuredClone(corner.values);
    map.map.driveTimes[0].place = 'CMS Review Drive Destination';
    map.map.landmarks[0].label = 'CMS Review Map Landmark';
    await publish(corner,map);
    await page('/cornerstone-estates',['CMS Review Map Landmark']);
    await page('/',['CMS Review Drive Destination']);
    await page('/find-a-home',['CMS Review Drive Destination']);

    for(const path of ['/find-a-home/home-models/the-outlaw','/projects/by-model/the-tie-hack-lot-12']) {
        const original = find(path), copy = structuredClone(original.values);
        const key = Object.keys(copy.copy)[0]; copy.copy[key] = 'CMS Review Editable Project Wording';
        await publish(original,copy);
        await page(path,['CMS Review Editable Project Wording']);
    }
    const activity = (await (await admin('/admin/cms/activity')).json()).props.refreshes;
    assert.ok(activity.some(row=>row.state==='delivered'&&row.tags.includes('site-pages')),'Expected delivered page refresh'); checks++;
    const history = (await (await admin(`/admin/cms/revisions?type=page&id=${settings.id}`)).json()).data;
    assert.ok(history.some(row=>row.action==='publish')); checks++;
} finally {
    for(const original of originals.reverse()) {
        const current = await edit(original.id);
        if(original.status==='draft') {
            await admin(`/admin/site-pages/${original.id}/unpublish`,'POST',{version:current.version});
            const unpublished = await edit(original.id);
            await admin(`/admin/site-pages/${original.id}`,'PUT',{version:unpublished.version,values:original.values});
        } else await publish(original,original.values);
    }
}
console.log(`PASS ${checks} expanded CMS HTTP checks; isolated fixtures restored.`);
