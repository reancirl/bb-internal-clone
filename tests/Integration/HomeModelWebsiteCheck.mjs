import { reviewUrls } from './review-urls.mjs';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { setTimeout } from 'node:timers/promises';

// Run from the internal project root after preparing the isolated fixture database and both builds.
// This script only uses the isolated review servers and their disposable fixture account.
const { internal, website } = reviewUrls();
const cookies = new Map();
const version = execFileSync('php', ['-r', "echo hash_file('xxh128', 'public/build/manifest.json');"], { encoding: 'utf8' });
let checks = 0;
async function admin(path, method = 'GET', body) {
    const modelSave = method === 'PUT' && /^\/admin\/home-models\/\d+$/.test(path);
    if (modelSave) {
        const current = (await (await admin(path + '/edit')).json()).props.model;
        body = { ...body, version: current.version };
    }
    const headers = {
        Accept: 'application/json',
        'X-Inertia': 'true',
        'X-Inertia-Version': version,
        Cookie: [...cookies].map(([k, v]) => `${k}=${v}`).join('; '),
    };
    if (cookies.has('XSRF-TOKEN')) headers['X-XSRF-TOKEN'] = decodeURIComponent(cookies.get('XSRF-TOKEN'));
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const response = await fetch(internal + path, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        redirect: 'manual',
    });
    for (const line of response.headers.getSetCookie()) {
        const cookie = line.split(';')[0],
            split = cookie.indexOf('=');
        cookies.set(cookie.slice(0, split), cookie.slice(split + 1));
    }
    if (modelSave && [302, 303].includes(response.status)) await publishModel(Number(path.split('/').at(-1)));
    return response;
}
async function publishModel(id) {
    const path = '/admin/home-models/' + id;
    const draft = (await (await admin(path + '/edit')).json()).props.model;
    const submit = await admin(path + '/submit', 'POST', draft);
    assert.ok([302, 303].includes(submit.status), 'Submit failed: ' + submit.status);
    const reviewed = (await (await admin(path + '/edit')).json()).props.model;
    assert.equal(reviewed.state, 'review', 'Draft validation failed during review');
    const publish = await admin(path + '/publish', 'POST', { version: reviewed.version });
    assert.ok([302, 303].includes(publish.status), 'Publish failed: ' + publish.status);
    const saved = (await (await admin(path + '/edit')).json()).props.model;
    assert.equal(saved.state, 'published', 'Publish validation failed');
}
async function page(path, expected, absent) {
    let text = '',
        status;
    for (let attempt = 0; attempt < 5; attempt++) {
        const response = await fetch(website + path, { redirect: 'manual' });
        status = response.status;
        text = (await response.text())
            .replace(/<script\b[^]*?<\/script>/g, '')
            .replace(/<[^>]+>/g, ' ')
            .replace(/\s+/g, ' ');
        if (status === 200 && expected.every((value) => text.includes(value)) && (!absent || !text.includes(absent))) break;
        await setTimeout(500);
    }
    assert.equal(status, 200, path);
    for (const value of expected) assert.ok(text.includes(value), `${path} missing ${value}`);
    if (absent) assert.ok(!text.includes(absent), `${path} still lists ${absent}`);
    checks++;
    console.log(`PASS ${path}`);
    return text;
}
async function refresh(body, authorized = true) {
    return fetch(website + '/api/revalidate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(authorized ? { Authorization: 'Bearer cms-local-review' } : {}) },
        body: JSON.stringify(body),
    });
}

await admin('/login');
const login = await admin('/login', 'POST', { email: 'cms-review@example.test', password: 'cms-review-only' });
assert.ok([302, 303].includes(login.status), `login failed: ${login.status}`);
const index = await admin('/admin/home-models');
assert.equal(index.status, 200);
const props = (await index.json()).props;
const record = props.models.find((model) => model.slug === 'the-tie-hack');
assert.ok(record);
const edit = await admin(`/admin/home-models/${record.id}/edit`);
const original = (await edit.json()).props.model;
const id = original.id;
const payload = { ...original };
delete payload.id;
delete payload.updated_at;
let createdId;
try {
    await page('/find-a-home/home-models/the-tie-hack', ['The Tie Hack', '1,100', 'Bathrooms 2']);
    const changed = {
        ...payload,
        name: 'CMS Review Tie Hack',
        sqft: 1137,
        beds: 4,
        baths: 3,
        garage: 2,
        price_from: 349123.75,
        description: 'CMS review description from the internal record.',
        gallery: payload.gallery.map((image, i) => (i === 0 ? { ...image, caption: 'CMS review kitchen caption' } : image)),
    };
    const save = await admin(`/admin/home-models/${id}`, 'PUT', changed);
    assert.ok([302, 303].includes(save.status), `save failed: ${save.status}`);
    const detail = await page('/find-a-home/home-models/the-tie-hack', [
        'CMS Review Tie Hack',
        '1,137',
        'Bedrooms 4',
        'Bathrooms 3',
        'CMS review description',
        'CMS review kitchen caption',
        '$349K',
    ]);
    assert.ok(!detail.includes('$335K'), 'Old model price remains on its page');
    for (const path of [
        '/cornerstone-estates',
        '/projects/by-model',
        '/find-a-home/models',
        '/find-a-home/compare',
        '/learn/costs-pricing',
        '/find-a-home/collections',
        '/learn/tools/budget-estimator',
    ])
        await page(path, ['CMS Review Tie Hack']);

    for (const slug of ['the-black-tooth', 'the-french-creek', 'the-little-big-horn', 'the-outlaw', 'the-piney-creek']) {
        const item = props.models.find((model) => model.slug === slug);
        const saved = (await (await admin(`/admin/home-models/${item.id}/edit`)).json()).props.model;
        const itemId = saved.id;
        delete saved.id;
        delete saved.updated_at;
        try {
            const result = await admin(`/admin/home-models/${itemId}`, 'PUT', {
                ...saved,
                name: `CMS Review ${slug}`,
                sqft: saved.sqft + 17,
                beds: 4,
                baths: 3,
                garage: 2,
                price_from: 389123.75,
            });
            assert.ok([302, 303].includes(result.status));
            const html = await page(`/find-a-home/home-models/${slug}`, [`CMS Review ${slug}`, (saved.sqft + 17).toLocaleString('en-US')]);
            assert.match(html, /Bathrooms\s+3\b/, `${slug}: bathroom count must come from baths, not beds`);
        } finally {
            await admin(`/admin/home-models/${itemId}`, 'PUT', saved);
        }
    }

    const create = await admin('/admin/home-models', 'POST', {
        ...payload,
        slug: 'cms-review-model',
        name: 'CMS Review Model',
        sqft: 613,
        price_from: 199123,
        hidden: false,
    });
    assert.ok([302, 303].includes(create.status));
    const list = (await (await admin('/admin/home-models')).json()).props.models;
    createdId = list.find((model) => model.slug === 'cms-review-model').id;
    const privateFeed = await (await fetch(internal + '/api/home-models')).json();
    assert.ok(!privateFeed.data.models.some(model => model.slug === 'cms-review-model'), 'New draft must stay private');
    await publishModel(createdId);
    await page('/', ['16 Home Models', '$199K', '613']);
    await page('/find-a-home', ['$199K', '613']);
    await page('/projects/by-model/cms-review-model', ['CMS Review Model', '613']);
    const alias = await fetch(website + '/find-a-home/models/cms-review-model', { redirect: 'manual' });
    assert.equal(alias.status, 308);
    assert.ok(alias.headers.get('location').endsWith('/projects/by-model/cms-review-model'));
    checks++;

    await admin('/admin/home-models/lots', 'PUT', { total: 25, available: 7 });
    await page('/', ['Lots Left 7']);
    await page('/cornerstone-estates', ['7 Lots Left']);

    const hide = await admin(`/admin/home-models/${createdId}`, 'PUT', {
        ...payload,
        slug: 'cms-review-model',
        name: 'CMS Review Model',
        sqft: 613,
        price_from: 199123,
        hidden: true,
    });
    assert.ok([302, 303].includes(hide.status));
    await page('/find-a-home/compare', ['CMS Review Tie Hack'], 'CMS Review Model');
    await page('/projects/by-model/cms-review-model', ['CMS Review Model']);
    await page('/', ['15 Home Models'], '613');

    assert.equal((await refresh({ tags: ['home-models'] }, false)).status, 401);
    assert.equal((await refresh(null)).status, 422);
    assert.equal((await refresh({ tags: ['unknown'] })).status, 422);
    assert.equal((await refresh({})).status, 422);
    assert.equal((await refresh({ tags: ['home-models'] })).status, 200);
    checks += 5;
    console.log('PASS refresh authorization and invalid requests');
} finally {
    await admin(`/admin/home-models/${id}`, 'PUT', payload);
    await admin('/admin/home-models/lots', 'PUT', props.lots);
    if (createdId) await admin(`/admin/home-models/${createdId}`, 'DELETE');
}
await page('/find-a-home/home-models/the-tie-hack', ['The Tie Hack', '1,100', 'Bedrooms 3', 'Bathrooms 2'], 'CMS Review');
console.log(`PASS ${checks} local integration checks; review data restored.`);
