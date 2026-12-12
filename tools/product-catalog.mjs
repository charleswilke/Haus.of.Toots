import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

// Read the same public Storefront configuration as the browser, without
// initializing the cart or shipping any build tooling to the browser.
const config = runInNewContext(readFileSync(new URL('../shopify-config.js', import.meta.url), 'utf8') + '\nSHOPIFY_CONFIG');

const query = `query ProductPages($after: String) {
    products(first: 50, after: $after, sortKey: CREATED_AT, reverse: true) {
        nodes {
            id
            handle
            title
            description
            featuredImage { url width height }
            collections(first: 10) { nodes { handle } }
        }
        pageInfo { hasNextPage endCursor }
    }
}`;

export async function fetchCatalog(request = fetch) {
    const products = [];
    let after = null;
    do {
        const response = await request(config.endpoint, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-Shopify-Storefront-Access-Token': config.storefrontToken
            },
            body: JSON.stringify({ query, variables: { after } }),
            signal: AbortSignal.timeout(15000)
        });
        if (!response.ok) throw new Error('Shopify catalog returned HTTP ' + response.status);
        const { data, errors } = await response.json();
        if (errors?.length) throw new Error(errors[0].message);
        const { nodes, pageInfo } = data.products;
        products.push(...nodes);
        if (!pageInfo.hasNextPage) break;
        if (!pageInfo.endCursor || after === pageInfo.endCursor) throw new Error('Missing Shopify page cursor');
        after = pageInfo.endCursor;
    } while (after);
    if (!products.length) throw new Error('Empty Shopify catalog, stopping build to protect existing pages');
    return products;
}
