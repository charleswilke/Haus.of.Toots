import { readFileSync } from 'node:fs';
const template = readFileSync(new URL('./product-page.html', import.meta.url), 'utf8');
const origin = 'https://hausoftoots.com';

const collections = {
    accessories: {
        handles: ['accessories'], label: 'Accessories', crumb: 'Accessories', more: 'More from the Flash Sheet',
        icon: '<path d="M28 17A12 12 0 1 0 19 27ZM19 27q-2-12 9-10M12 12h.2m9-1h.2M12 17q3 4 6 1M29 2v8m-4-4h8"/>'
    },
    'main-stage': {
        handles: ['main-stage-collection'], label: 'Main Stage Collection', crumb: 'Main Stage', more: 'Next on the Main Stage',
        icon: '<path d="m17 2 4 8 9 1-6.5 6.5L25 27l-8-4.5L9 27l1.5-9.5L4 11l9-1ZM4 2v5M1.5 4.5h5M30 21v6m-3-3h6"/>'
    },
    village: {
        handles: ['village-expansion-series', 'village'], label: 'Village Expansion Series', crumb: 'Village Expansion', more: 'Keep exploring the Village',
        icon: '<path d="M4 12v15h26V12M2 9l3-6h24l3 6v2a4 4 0 0 1-7.5 0 4 4 0 0 1-7.5 0 4 4 0 0 1-7.5 0A4 4 0 0 1 2 11zM9.5 11 11 3m6 8V3m7.5 8L23 3M8 27v-9h6v9m4-9h8v5h-8z"/>'
    },
    flash: {
        handles: ['ndlpt-flash-sheet-collection', 'flash'], label: 'NDLPT Flash Sheet', crumb: 'Flash Sheet', more: 'More from the Flash Sheet',
        icon: '<path d="M6 16C-1 5 11 0 17 9c6-9 18-4 11 7M9 21l8 7 8-7M2 14q15-5 30 0l-2 7q-13-4-26 0ZM17 1v3M6 1l2 2m20-2-2 2"/>'
    },
    products: {
        handles: [], label: 'Haus of Toots', crumb: 'All designs', more: 'Keep exploring',
        icon: '<path d="M3 14 17 2l14 12M7 11v16h20V11M14 27V16h6v11"/>'
    }
};

// Shopify handles survive title edits. A few older listings were cloned from
// other designs, so their handles aren't suitable as the customer-facing slug.
const slugOverrides = new Map([
    ['thread-licker-18mesh-copy', 'thread-chicken'],
    ['frog-it-18mesh-copy', 'thread-licker'],
    ['sephora-storefront-needlepoint-canvas-non-holiday-version-13-mesh-copy', 'sephora-holiday'],
    ['flash-sheet-needle-minders', 'needle-minders'],
    ['ndlpt-flash-sheet-stickers', 'stickers']
]);

function describeProduct(product) {
    const { handle, title } = product;
    const memberships = product.collections.nodes.map(node => node.handle);
    const theme = Object.keys(collections).find(key =>
        collections[key].handles.some(handle => memberships.includes(handle))) || 'products';
    const slug = slugOverrides.get(handle) || handle
        .replace(/-storefront-needlepoint-canvas(?:-non-holiday.*)?$/, '')
        .replace(/-\d+mesh$/, '');
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) throw new Error('Invalid product slug for ' + handle);
    const name = title.replace(/ Storefront Needlepoint Canvas.*$/i, '');
    return { ...product, name, theme, path: `/${theme}/${slug}`, collectionUrl: theme === 'products' ? '/' : '/' + theme };
}

function escape(text) {
    return String(text).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}

function imageUrl(product, width) {
    const url = new URL(product.featuredImage?.url || '/images/og-image-v3.png', origin);
    if (url.hostname === 'cdn.shopify.com') url.searchParams.set('width', width);
    return url.href;
}

function details(label, content) {
    return content ? `<details class="canvas-details"><summary>${label}</summary>${content}</details>` : '';
}

function copyFor(item) {
    const { handle, description, theme } = item;
    const [intro, specs = ''] = description.split(/\s*Details:\s*/i);
    const [pitch, donation] = intro.split(/\s+(?=\$5 from every canvas)/);
    let story = pitch.replace(/^(Serving|She is) .+?\.{3}\s*/i, '');
    let extra = '';
    if (theme === 'village') {
        const sentences = story.split(/(?<=[.!?])\s+/);
        const count = story.startsWith('Designed to fit') ? 1 : 2;
        story = sentences.slice(0, count).join(' ');
        extra = sentences.slice(count).join(' ');
        if (handle === 'costco-holiday-storefront-needlepoint-canvas') {
            story = 'Right on schedule, since Costco started putting out Christmas decor sometime in August.';
            extra = 'Designed by Jessie Wilke to fit right in with your holiday village or shine on its own.';
        }
    }
    if (theme === 'accessories') {
        const sentences = story.split(/(?<=[.!?])\s+/);
        story = sentences.shift();
        extra = sentences.join(' ').replace('chrome Stickers', 'chrome. Stickers');
    }

    const rows = [];
    const stitches = specs.match(/(\d+) stitches wide x (\d+) stitches high/i);
    if (stitches) rows.push(['Stitch count', `${stitches[1]} wide × ${stitches[2]} high`]);
    const colors = specs.match(/features (\d+) different colors/i);
    if (colors) rows.push(['Colors', colors[1]]);
    // Pair each overall size with the mesh immediately preceding it. Only
    // the design dimensions belong in the live mesh selector.
    const sizes = /on (\d+) mesh(?:(?!on \d+ mesh).)*?overall canvas size is ([\d.]+)["″”]?\s*w?\s*[x×]\s*([\d.]+)["″”]/gi;
    for (const [, mesh, width, height] of specs.matchAll(sizes)) {
        const size = handle === 'serving-mind-your-business' ? '12″ × 12″' : `${width}″ × ${height}″`;
        rows.push([`${mesh} mesh canvas`, size]);
    }

    let facts = rows.length ? '<dl>' + rows.map(([term, value]) =>
        `<div><dt>${term}</dt><dd>${value}</dd></div>`).join('') + '</dl>' : '';
    if (specs.includes('StitchPerfect') && specs.includes('printed in the USA by Needlepaint')) {
        facts += '<p>Printed in the USA by Needlepaint using StitchPerfect™ printing.</p>';
    }
    if (specs && !rows.length) facts = `<p>${escape(specs)}</p>`;
    if (specs.includes('stash-buster') && colors) {
        extra += ` Many of the ${colors[1]} colors go into the little details in the storefront window, so it’s a great project for leftover threads.`;
    }
    const notes = specs.split(/Shop Notes:\s*/i)[1];
    const about = [extra.trim(), notes].filter(Boolean).map(text => `<p>${escape(text)}</p>`).join('');
    const accessory = theme === 'accessories';
    return {
        story,
        details: details(accessory ? 'Item details' : 'Canvas details', facts) +
            details(accessory ? 'Materials and size' : 'About the design', about) +
            (donation ? details('Where your $5 goes', `<p>${escape(donation)}</p>`) : '')
    };
}

function related(item, catalog) {
    const collection = collections[item.theme];
    const group = product => product.name.replace(/ Holiday$/, '').replace(/^(Serving|She is) .+$/, '$1');
    const matches = catalog.filter(other => other !== item && other.featuredImage &&
        (other.theme === item.theme || item.theme === 'products' ||
        (item.theme === 'accessories' && other.theme === 'flash')));
    const score = other => Number(other.theme === item.theme) + Number(group(item) === group(other));
    const list = matches.sort((a, b) => score(b) - score(a)).slice(0, 3);
    if (!list.length) return '';
    const href = item.theme === 'accessories' ? '/flash' : item.collectionUrl;
    return `<section class="canvas-neighbors" aria-labelledby="neighborTitle">
        <div class="neighbor-heading">
            <h2 id="neighborTitle">${collection.more}</h2>
            <a href="${href}">See all <span aria-hidden="true">→</span></a>
        </div>
        <div class="neighbor-grid">${list.map(other => `
            <a href="${other.path}" data-neighbor="${escape(other.id)}">
                <img src="${escape(imageUrl(other, 720))}" loading="lazy" alt="">
                <strong>${escape(other.name)}</strong><span></span>
            </a>`).join('')}
        </div>
    </section>`;
}

function render(item, catalog) {
    const { path, handle, name, theme, collectionUrl, featuredImage } = item;
    const collection = collections[theme];
    const { story, details } = copyFor(item);
    const canvas = ['village', 'flash', 'main-stage'].includes(theme);
    const title = name + (theme === 'village' ? ' Storefront' : '') + (canvas ? ' Needlepoint Canvas' : '');
    const url = origin + path;
    const photo = imageUrl(item, 1400);
    const description = `${title} by Haus of Toots. ${story}`.replace(/^(.{1,155})\s.+$/, '$1…');
    const schema = {
        '@context': 'https://schema.org', '@type': 'Product', name: title, image: photo, url, description,
        brand: { '@type': 'Brand', name: 'Haus of Toots' }
    };
    let heading = escape(name);
    if (theme === 'village') heading += ' <span>Storefront</span>';
    if (theme === 'main-stage') heading = heading.replace(/^(Serving|She is) /i, '<span>$1</span> ');
    const variables = {
        title: escape(title), description: escape(description), photo: escape(photo), url,
        schema: JSON.stringify(schema).replaceAll('<', '\\u003c'), handle: escape(handle), theme,
        collectionUrl, crumb: collection.crumb, name: escape(name), heading,
        ratio: Number(featuredImage?.width) / Number(featuredImage?.height) || 1.32,
        width: Number(featuredImage?.width) || 1400, height: Number(featuredImage?.height) || 1000,
        icon: collection.icon, collection: collection.label, path, story: escape(story), details,
        kind: canvas ? 'Needlepoint canvas' : theme === 'accessories' ? 'NDLPT Flash Sheet Collection' : '',
        neighbors: related(item, catalog)
    };
    return template.replace(/\{\{(\w+)\}\}/g, (_, key) => variables[key]);
}

export function productPages(products) {
    const catalog = products.map(describeProduct);
    const routes = new Set();
    return catalog.map(item => {
        if (routes.has(item.path)) throw new Error('Duplicate product route ' + item.path);
        routes.add(item.path);
        return { handle: item.handle, path: item.path, html: render(item, catalog) };
    });
}
