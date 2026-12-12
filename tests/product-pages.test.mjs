import assert from 'node:assert/strict';
import test from 'node:test';
import { fetchCatalog } from '../tools/product-catalog.mjs';
import { productPages } from '../tools/product-pages.mjs';
import { fixtures, listing } from './product-fixtures.mjs';

test('Storefront pagination includes new listings and stops incomplete builds', async () => {
    const response = (nodes, hasNextPage, endCursor) => ({
        ok: true, json: async () => ({ data: { products: { nodes, pageInfo: { hasNextPage, endCursor } } } })
    });
    const cursors = [];
    const result = await fetchCatalog((_, options) => {
        const { after } = JSON.parse(options.body).variables;
        cursors.push(after);
        return after ? response(fixtures.slice(1), false) : response(fixtures.slice(0, 1), true, 'next');
    });
    assert.deepEqual(cursors, [null, 'next']);
    assert.deepEqual(result, fixtures);
    await assert.rejects(fetchCatalog(() => response([], false)), /Empty Shopify/);
    await assert.rejects(fetchCatalog(() => response(fixtures, true, null)), /cursor/);
    await assert.rejects(fetchCatalog(() => ({ ok: false, status: 503 })), /503/);
});

test('published designs have one collection route, canonical, social preview and Product record', () => {
    const pages = productPages(fixtures);
    assert.deepEqual(pages.map(page => page.path), [
        '/village/costco-holiday', '/village/costco', '/main-stage/serving-mind-your-business',
        '/flash/thread-chicken', '/flash/thread-licker', '/accessories/needle-minders',
        '/accessories/stickers', '/products/new-design'
    ]);
    for (const { path, html, handle } of pages) {
        const url = 'https://hausoftoots.com' + path;
        assert.ok(html.includes('href="' + url + '"'));
        assert.ok(html.includes('property="og:url" content="' + url + '"'));
        assert.ok(html.includes('data-product-handle="' + handle + '"'));
        const data = JSON.parse(html.match(/<script type="application\/ld\+json">(.+?)<\/script>/)[1]);
        assert.equal(data.url, url);
        assert.equal(data['@type'], 'Product');
        assert.ok(data.image.includes(handle));
        assert.doesNotMatch(html, /\{\{|\bundefined\b/);
        for (const [, target] of html.matchAll(/href="([^"]+)" data-neighbor/g)) {
            assert.notEqual(target, path);
            assert.ok(pages.some(page => page.path === target));
        }
    }
    assert.ok(pages[0].html.includes('href="/village/costco" data-neighbor'));
    assert.match(pages[0].html, /13 mesh canvas<\/dt><dd>12″ × 9″/);
    assert.match(pages[0].html, /18 mesh canvas<\/dt><dd>10″ × 8″/);
    assert.match(pages[2].html, /13 mesh canvas<\/dt><dd>12″ × 12″/);
    assert.match(pages[2].html, /\$5 from every canvas/);
});

test('catalog content cannot inject markup, escape a directory, or overwrite a detail page', () => {
    const bad = listing('safe-handle', '</script><script>alert(1)</script>', [], '<img onerror="alert(2)">');
    const [{ html }] = productPages([bad]);
    assert.doesNotMatch(html, /<script>|<img onerror/);
    assert.match(html, /&lt;img onerror=/);
    assert.throws(() => productPages([{ ...bad, handle: '../index' }]), /Invalid product slug/);
    assert.throws(() => productPages([fixtures[3], listing('thread-chicken', 'New', ['flash'])]), /Duplicate product route/);
});
