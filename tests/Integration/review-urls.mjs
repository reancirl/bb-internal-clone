// Keep integration mutations on explicit loopback review servers.
export function reviewUrls() {
    const internal = process.env.CMS_REVIEW_INTERNAL_URL ?? 'http://127.0.0.1:8100';
    const website = process.env.CMS_REVIEW_WEBSITE_URL ?? 'http://127.0.0.1:3100';
    for (const value of [internal, website]) {
        const url = new URL(value);
        if (
            url.protocol !== 'http:' ||
            !['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname) ||
            url.username ||
            url.password ||
            url.pathname !== '/' ||
            url.search ||
            url.hash
        ) {
            throw new Error('CMS integration checks require local review servers.');
        }
    }

    return { internal: new URL(internal).origin, website: new URL(website).origin };
}
