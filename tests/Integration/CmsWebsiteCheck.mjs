import { reviewUrls } from './review-urls.mjs';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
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
    if (body !== undefined && !(body instanceof FormData)) headers['Content-Type'] = 'application/json';
    const response = await fetch(internal + path, {
        method,
        headers,
        body: body === undefined ? undefined : body instanceof FormData ? body : JSON.stringify(body),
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
assert.ok([302, 303].includes(login.status));
assert.equal((await refresh({ tags: ['site-pages'] })).status, 200);
checks++;
const pages = (await (await admin('/admin/site-pages')).json()).props.pages;
const models = (await (await admin('/admin/home-models')).json()).props.models;
const gallery = (await (await admin('/admin/site-pages/' + pages.find((p) => p.path === '/gallery').id + '/edit')).json()).props.page;
const home = (await (await admin('/admin/site-pages/' + pages.find((p) => p.path === '/').id + '/edit')).json()).props.page;
assert.equal(gallery.status, 'draft', 'Use pristine review page fixtures');
assert.equal(home.status, 'draft', 'Use pristine review page fixtures');
let createdPage, uploaded;
async function html(path) {
    const response = await fetch(website + path, { redirect: 'manual' });
    return { response, raw: await response.text() };
}
async function sitemapHas(path, wanted) {
    for (let i = 0; i < 6; i++) {
        const result = await html('/sitemap.xml');
        if (result.response.status === 200 && result.raw.includes(path) === wanted) {
            checks++;
            return;
        }
        await setTimeout(500);
    }
    assert.fail('Sitemap did not update for ' + path);
}
try {
    const created = await admin('/admin/site-pages', 'POST', { path: '/cms-gap-review-page', title: 'CMS gap review' });
    assert.ok([302, 303].includes(created.status));
    createdPage = (await (await admin('/admin/site-pages')).json()).props.pages.find((p) => p.path === '/cms-gap-review-page').id;
    await sitemapHas('/cms-gap-review-page', false);
    const data = {
        root: { props: { title: 'CMS gap review', seoTitle: 'CMS gap review', seoDescription: 'Review' } },
        content: [{ type: 'TextSection', props: { id: 'text-1', title: 'CMS builder publishing check' } }],
    };
    const publish = await admin('/admin/site-pages/' + createdPage + '/publish', 'POST', { data });
    assert.ok([302, 303].includes(publish.status));
    await page('/cms-gap-review-page', ['CMS builder publishing check']);
    await sitemapHas('/cms-gap-review-page', true);
    await admin('/admin/site-pages/' + createdPage + '/unpublish', 'POST', {});
    await sitemapHas('/cms-gap-review-page', false);
    console.log('PASS builder publication/unpublication and sitemap refresh');

    const upload = new FormData();
    const filename = 'cms-gap-review-' + Date.now() + '.webp';
    upload.append(
        'files[]',
        new Blob([readFileSync('../bb_website_revamp/public/images/gallery/custom-log-home-covered-porch-buffalo-wy.webp')], { type: 'image/webp' }),
        filename,
    );
    await admin('/admin/blog/media', 'POST', upload);
    uploaded = (await (await admin('/admin/blog/media')).json()).props.media.data.find((m) => m.original_name === filename);
    assert.ok(uploaded, 'Review image upload failed');
    await admin('/admin/blog/media/' + uploaded.id, 'PATCH', { alt: 'CMS old photo description' });
    const values = structuredClone(gallery.values);
    values.hero.title = '';
    values.hero.intro = '';
    values.hero.image = { media: uploaded.uuid, src: '', alt: '' };
    await admin('/admin/site-pages/' + gallery.id + '/publish', 'POST', { values });
    const published = await (await fetch(internal + '/api/page?path=/gallery')).json();
    assert.equal(published.data.values.hero.title, '');
    await page('/gallery', [], gallery.values.hero.title.replaceAll("'", '&#x27;'));
    await admin('/admin/blog/media/' + uploaded.id, 'PATCH', { alt: 'CMS new photo description' });
    let imageHtml;
    for (let i = 0; i < 6; i++) {
        imageHtml = await html('/gallery');
        if (imageHtml.raw.includes('CMS new photo description')) break;
        await setTimeout(500);
    }
    assert.ok(imageHtml.raw.includes('CMS new photo description'));
    checks++;
    await admin('/admin/site-pages/' + gallery.id, 'PUT', { values: gallery.values });
    await admin('/admin/blog/media/' + uploaded.id, 'DELETE');
    assert.equal(
        (await fetch(internal + '/blog/media/' + uploaded.uuid)).status,
        200,
        'Published media must remain protected after draft replacement',
    );
    checks++;
    console.log('PASS cleared text, shared image-description refresh and published-photo protection');

    const homeValues = structuredClone(home.data ?? home.values);
    const homeFaq = home.data ? homeValues.content.find(block => block.type === 'Faq').props : homeValues.faq;
    const oldQuestion = homeFaq.items[0].question;
    homeFaq.items = [];
    await admin('/admin/site-pages/' + home.id + '/publish', 'POST', home.data ? { data: homeValues } : { values: homeValues });
    const homeFeed = (await (await fetch(internal + '/api/page?path=%2F')).json()).data;
    assert.deepEqual(home.data ? homeFeed.blocks.find(block => block.type === 'Faq').props.items : homeFeed.values.faq.items, []);
    const emptyFaq = await html('/');
    assert.ok(!emptyFaq.raw.includes(oldQuestion), 'Cleared FAQs must not fall back to defaults');
    checks++;

    for (const slug of ['the-tie-hack', 'the-black-tooth', 'the-french-creek', 'the-little-big-horn', 'the-outlaw', 'the-piney-creek']) {
        const record = models.find((m) => m.slug === slug);
        const saved = (await (await admin('/admin/home-models/' + record.id + '/edit')).json()).props.model;
        const payload = { ...saved };
        delete payload.id;
        delete payload.updated_at;
        try {
            await admin('/admin/home-models/' + saved.id, 'PUT', { ...payload, garage: 0 });
            const text = await page('/find-a-home/home-models/' + slug, ['This model has no garage.']);
            assert.doesNotMatch(text, /(?:zero-car|0-car|fully heated|attached zero-car) garage/i, slug);
        } finally {
            await admin('/admin/home-models/' + saved.id, 'PUT', payload);
        }
    }
    console.log('PASS no-garage descriptions and FAQs on all six detailed models');

    const target = models.find((m) => m.slug === 'the-tie-hack');
    const original = (await (await admin('/admin/home-models/' + target.id + '/edit')).json()).props.model;
    const payload = { ...original };
    delete payload.id;
    delete payload.updated_at;
    try {
        for (const newSlug of ['cms-gap-model-one', 'cms-gap-model-two']) {
            await admin('/admin/home-models/' + target.id, 'PUT', { ...payload, slug: newSlug });
            const redirect = await fetch(website + '/find-a-home/home-models/the-tie-hack', { redirect: 'manual' });
            assert.equal(redirect.status, 308);
            assert.ok(redirect.headers.get('location').endsWith('/projects/by-model/' + newSlug));
            checks++;
        }
        const oldGeneric = await fetch(website + '/projects/by-model/cms-gap-model-one', { redirect: 'manual' });
        assert.equal(oldGeneric.status, 308);
        assert.ok(oldGeneric.headers.get('location').endsWith('/projects/by-model/cms-gap-model-two'));
        checks++;
        await page('/projects/by-model/cms-gap-model-two', ['The Tie Hack']);
    } finally {
        await admin('/admin/home-models/' + target.id, 'PUT', payload);
    }
    await page('/find-a-home/home-models/the-tie-hack', ['The Tie Hack']);
    console.log('PASS model-address redirect chains and original-address reclaim');
} finally {
    await admin('/admin/site-pages/' + gallery.id + '/unpublish', 'POST', {});
    await admin('/admin/site-pages/' + gallery.id, 'PUT', { values: gallery.values });
    await admin('/admin/site-pages/' + home.id + '/unpublish', 'POST', {});
    await admin('/admin/site-pages/' + home.id, 'PUT', home.data ? { data: home.data } : { values: home.values });
    if (createdPage) await admin('/admin/site-pages/' + createdPage, 'DELETE');
    if (uploaded) await admin('/admin/blog/media/' + uploaded.id, 'DELETE');
}
console.log('PASS ' + checks + ' CMS regression integration checks; review fixtures restored.');
