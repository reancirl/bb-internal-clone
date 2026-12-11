<?php

/*
 * Addresses on the public website (bb_website_revamp) and how the page builder may use them
 * (FEAT-014). Update this list when the website gains or connects a page.
 */
return [
    // Hand-written website pages that read page-builder content, falling back to their own.
    'connected' => [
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
    ],

    // Hand-written pages that do not read page-builder content: a page saved here would never show.
    'reserved' => [
        '/about', '/about/careers', '/about/team', '/accessibility', '/blog', '/build-a-home',
        '/communities', '/cornerstone-estates', '/find-a-home', '/find-a-home/collections',
        '/find-a-home/compare', '/find-a-home/models', '/find-a-home/move-in-ready', '/gallery',
        '/how-it-works', '/learn', '/learn/costs-pricing', '/learn/design-inspiration',
        '/learn/home-buying', '/learn/locations', '/learn/tools/budget-estimator',
        '/learn/tools/cost-calculator', '/login', '/privacy', '/projects', '/projects/by-model',
        '/services', '/services/residential-remodeling', '/start-your-build', '/terms', '/who-is-jesus',
        '/api',
    ],

    // Everything below these belongs to the website (model pages, blog posts and so on).
    'reserved_prefixes' => [
        '/api/', '/blog/', '/communities/', '/find-a-home/', '/learn/locations/', '/projects/',
    ],
];
