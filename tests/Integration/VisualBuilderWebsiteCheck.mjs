import { reviewUrls } from './review-urls.mjs';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { setTimeout } from 'node:timers/promises';

// Only the disposable review servers and their fixture account.
const { internal, website } = reviewUrls();
const version = execFileSync('php', ['-r', "echo hash_file('xxh128', 'public/build/manifest.json');"], { encoding: 'utf8' });
const cookies = new Map();
async function admin(path, method = 'GET', body) {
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
            i = cookie.indexOf('=');
        cookies.set(cookie.slice(0, i), cookie.slice(i + 1));
    }
    assert.ok(response.status < 400, `${method} ${path}: ${response.status}`);
    return response;
}
async function edit(id) {
    return (await (await admin(`/admin/site-pages/${id}/edit`)).json()).props;
}
async function mutate(id, action, body) {
    const current = (await edit(id)).page;
    await admin(`/admin/site-pages/${id}${action === 'save' ? '' : '/' + action}`, action === 'save' ? 'PUT' : 'POST', {
        ...body,
        version: current.version,
    });
    const next = await edit(id);
    assert.deepEqual(next.errors ?? {}, {});
    return next.page;
}
async function html(path, expected) {
    let output = '';
    for (let attempt = 0; attempt < 6; attempt++) {
        const response = await fetch(website + path);
        assert.equal(response.status, 200, path);
        output = (await response.text())
            .replace(/<script\b[^]*?<\/script>/g, '')
            .replace(/<[^>]+>/g, ' ')
            .replace(/\s+/g, ' ');
        if (expected.every((text) => output.includes(text))) break;
        await setTimeout(500);
    }
    for (const text of expected) assert.ok(output.includes(text), `${path} missing ${text}`);
}
await admin('/login');
await admin('/login', 'POST', { email: 'cms-review@example.test', password: 'cms-review-only' });
const list = (await (await admin('/admin/site-pages')).json()).props.pages;
const paths = [
    '/',
    '/services/commercial-construction',
    '/services/design-build',
    '/services/eifs',
    '/services/interior-finishes',
    '/services/residential-remodeling/bathroom-remodeling',
    '/services/residential-remodeling/home-additions',
    '/services/residential-remodeling/kitchen',
    '/services/residential-remodeling/whole-home-renovation',
    '/services/stick-timber-framing',
];
const modelsBefore = await (await fetch(internal + '/api/home-models')).json();
for (const [index, path] of paths.entries()) {
    const row = list.find((page) => page.path === path);
    assert.equal(row.kind, 'builder', path);
    const props = await edit(row.id);
    const full = await (await admin(`/admin/site-pages/${row.id}/edit`)).json();
    assert.equal(full.component, 'admin/site-pages/edit');
    const original = props.page;
    assert.equal(original.status, 'draft', 'This check requires disposable unpublished review pages: ' + path);
    const changed = structuredClone(original.data),
        marker = 'Visual Builder Review ' + index;
    changed.content.unshift({
        type: 'Section',
        props: {
            id: 'review-section',
            layout: '1',
            col1: [{ type: 'Heading', props: { id: 'review-heading', text: marker, style: 'title', level: 'h2' } }],
        },
    });
    try {
        await mutate(row.id, 'save', { data: changed });
        assert.equal(
            (await fetch(internal + '/api/page?path=' + encodeURIComponent(path), { headers: { Accept: 'application/json' } })).status,
            404,
            'Draft became public',
        );
        await mutate(row.id, 'publish', { data: changed });
        const feed = await (await fetch(internal + '/api/page?path=' + encodeURIComponent(path))).json();
        assert.equal(feed.data.kind, 'builder');
        assert.equal(feed.data.blocks[0].props.col1[0].props.text, marker);
        await html(path, [marker]);
        console.log('PASS visual draft/save/publish ' + path);
    } finally {
        await mutate(row.id, 'unpublish', {});
        await mutate(row.id, 'save', { data: original.data });
    }
}
const modelsAfter = await (await fetch(internal + '/api/home-models')).json();
assert.deepEqual(modelsAfter, modelsBefore, 'Restoring visual pages changed home-model data');
console.log(
    'PASS 10 restored pages use the visual editor, keep drafts private and publish to the website; model records and review fixtures preserved.',
);
