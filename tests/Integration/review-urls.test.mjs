import assert from 'node:assert/strict';
import test from 'node:test';
import { reviewUrls } from './review-urls.mjs';

function restoreEnvironment(t) {
    const previous = [process.env.CMS_REVIEW_INTERNAL_URL, process.env.CMS_REVIEW_WEBSITE_URL];
    t.after(() => {
        for (const [index, key] of ['CMS_REVIEW_INTERNAL_URL', 'CMS_REVIEW_WEBSITE_URL'].entries()) {
            if (previous[index] === undefined) delete process.env[key];
            else process.env[key] = previous[index];
        }
    });
}

test('CMS mutation checks can target separate loopback servers without touching the review site', (t) => {
    restoreEnvironment(t);
    process.env.CMS_REVIEW_INTERNAL_URL = 'http://127.0.0.1:8102/';
    process.env.CMS_REVIEW_WEBSITE_URL = 'http://localhost:3102/';
    assert.deepEqual(reviewUrls(), { internal: 'http://127.0.0.1:8102', website: 'http://localhost:3102' });
});

test('CMS mutation checks refuse nonlocal URLs and embedded credentials', (t) => {
    restoreEnvironment(t);
    process.env.CMS_REVIEW_WEBSITE_URL = 'http://127.0.0.1:3102';
    for (const value of ['https://example.com', 'http://example.com', 'http://user:password@localhost:8102', 'http://localhost:8102/a-path']) {
        process.env.CMS_REVIEW_INTERNAL_URL = value;
        assert.throws(reviewUrls, /local review servers/);
    }
});
