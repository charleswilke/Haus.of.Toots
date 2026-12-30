import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';

test('Village storefront groups follow their newest edition', () => {
    const { app, document } = shop();
    const html = readFileSync(new URL('../village-expansion-series.html', import.meta.url), 'utf8');
    document.body.dataset = Object.fromEntries(
        [...html.matchAll(/data-([a-z-]+)="([^"]*)"/g)].map(([, name, value]) =>
            [name.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase()), value]
        )
    );
    app.collectionContext = app.getCollectionContext();
    const product = (id, title) => ({
        id, title, productType: 'Hand Painted Needlepoint Canvas',
        createdAt: id === 'single' ? '2026-11-04' : id.startsWith('toys') ? '2026-11-03' : '2026-10-01'
    });
    app.products = [
        product('joann', 'Joann Storefront Needlepoint Canvas (non-holiday version)'),
        product('sephora-holiday', 'Sephora Holiday Storefront Needlepoint Canvas'),
        product('toys-holiday', 'Toys “R” Us Holiday Storefront Needlepoint Canvas'),
        product('joann-holiday', 'Joann Holiday Storefront Needlepoint Canvas'),
        product('single', 'New Neighbor Storefront Needlepoint Canvas'),
        product('toys', 'Toys R Us Storefront Needlepoint Canvas (non-holiday version)'),
        product('sephora', 'Sephora Storefront Needlepoint Canvas (non-holiday version)'),
        product('american-girl', 'American Girl Place Storefront Needlepoint Canvas'),
        product('container-holiday', 'Container Store Holiday Storefront Needlepoint Canvas'),
        product('american-girl-holiday', 'American Girl Place Holiday Storefront Needlepoint Canvas'),
        product('container', 'Container Store Storefront Needlepoint Canvas (non-holiday version)')
    ];
    app.createProductCard = product => `[${product.id}]`;
    app.renderProducts();
    const grid = document.getElementById('productsGrid');
    assert.equal(grid.innerHTML,
        '<div class="storefront-group">[single]</div>' +
        '<div class="storefront-group">[toys-holiday][toys]</div>' +
        '<div class="storefront-group">[joann][joann-holiday]</div>' +
        '<div class="storefront-group">[sephora-holiday][sephora]</div>' +
        '<div class="storefront-group">[american-girl][american-girl-holiday]</div>' +
        '<div class="storefront-group">[container-holiday][container]</div>');
    assert.match(html, /data-product-layout="pairs"/);

    // Other collection pages also use recency, without storefront wrappers.
    app.collectionContext = { key: 'flash' };
    app.renderProducts();
    assert.equal(grid.innerHTML, '[single][toys-holiday][toys][joann][sephora-holiday][joann-holiday][sephora][american-girl][container-holiday][american-girl-holiday][container]');
});

test('product title colors follow collection membership across mixed grids and recommendations', () => {
    const { app } = shop();
    app.collectionContext = { key: 'flash', handle: 'ndlpt-flash-sheet-collection' };
    for (const [handle, expected] of [
        ['main-stage-collection', 'main-stage'],
        ['village-expansion-series', 'village'],
        ['ndlpt-flash-sheet-collection', 'flash'],
        ['accessories', 'accessories']
    ]) {
        assert.equal(app.getProductTitleCollection({ collections: { edges: [{ node: { handle } }] } }), expected);
    }
    assert.equal(app.getProductTitleCollection({ title: 'Cached canvas' }), 'flash');
    assert.equal(app.getProductTitleCollection({ collections: { edges: [
        { node: { handle: 'ndlpt-flash-sheet-collection' } },
        { node: { handle: 'accessories' } }
    ] } }), 'accessories');
    app.collectionContext = null;
    assert.equal(app.getProductTitleCollection({ title: 'She Is Powerful' }), 'main-stage');
    assert.equal(app.getProductTitleCollection({ title: 'Unknown canvas' }), 'default');
});

function element() {
    const classes = new Set();
    const handlers = new Map();
    return {
        style: {}, dataset: {}, children: [], innerHTML: '',
        inert: false, tabIndex: 0, isConnected: true,
        focus() {},
        closest() { return this.inert ? this : null; },
        matches() { return Boolean(this.disabled); },
        getClientRects() { return this.hidden ? [] : [{}]; },
        classList: {
            add: (...names) => names.forEach(name => classes.add(name)),
            remove: (...names) => names.forEach(name => classes.delete(name)),
            contains: name => classes.has(name),
            toggle(name, force = !classes.has(name)) {
                if (force) classes.add(name); else classes.delete(name);
            }
        },
        addEventListener(name, handler) {
            if (!handlers.has(name)) handlers.set(name, new Set());
            handlers.get(name).add(handler);
        },
        removeEventListener(name, handler) { handlers.get(name)?.delete(handler); },
        fire(name, event = {}) {
            event.preventDefault ||= () => {};
            return Promise.all([...(handlers.get(name) || [])].map(fn => fn(event)));
        },
        setAttribute(name, value) { this[name] = String(value); },
        getAttribute(name) { return this[name] ?? null; },
        appendChild(child) { this.children.push(child); },
        append(...nodes) { this.children.push(...nodes); },
        contains(child) { return child === this || this.children.includes(child); },
        querySelectorAll() { return []; },
        insertAdjacentElement() {},
    };
}

function environment() {
    const elements = new Map();
    const document = Object.assign(element(), {
        body: element(), readyState: 'loading',
        getElementById(id) {
            if (!elements.has(id)) {
                const node = Object.assign(element(), { id });
                node.focus = () => { document.activeElement = node; };
                elements.set(id, node);
            }
            return elements.get(id);
        },
        createElement: element,
    });
    document.activeElement = document.body;
    document.body.style.overflow = '';
    const window = Object.assign(element(), { innerWidth: 1024 });
    const context = vm.createContext({
        document, window, URLSearchParams, console: { error() {}, warn() {} },
        getComputedStyle: () => ({ visibility: 'visible' }),
        setTimeout: () => 1, clearTimeout() {},
        requestAnimationFrame: callback => { callback(); return 1; },
        IntersectionObserver: class { observe() {} },
        MutationObserver: class { observe() {} },
    });
    return { document, window, context };
}

function loadClass(env, file, name) {
    vm.runInContext(`${readFileSync(new URL(`../${file}`, import.meta.url), 'utf8')}\nglobalThis.Subject = ${name};`, env.context);
    return Object.create(env.context.Subject.prototype);
}

function shop() {
    const env = environment();
    env.context.__PRODUCT_ROUTES__ = [['costco-holiday-storefront-needlepoint-canvas', '/village/costco-holiday']];
    const app = loadClass(env, 'shop-app.js', 'ShopApp');
    app.scheduleProductModalScrollbarUpdate = () => {};
    app.loadProductRecommendations = () => {};
    app.findLoadedProduct = () => null;
    app.renderProductModal = product => { env.document.getElementById('productModalBody').innerHTML = product.title; };
    return { ...env, app };
}

function deferred() {
    let resolve, reject;
    const promise = new Promise((res, rej) => { resolve = res; reject = rej; });
    return { promise, resolve, reject };
}

function stickerShop() {
    const env = shop();
    const { app, document, context } = env;
    const all = { url: 'https://example.com/all.jpg?v=1' };
    const red = { url: 'https://example.com/red.jpg?v=1' };
    const pink = { url: 'https://example.com/pink.jpg?v=1' };
    const variants = [
        { id: 'set', title: 'Full set', image: all },
        { id: 'red', title: 'Red heart', image: { url: 'https://example.com/red.jpg?v=2' } },
        { id: 'pink', title: 'Pink heart', image: pink }
    ].map(node => ({ node }));
    // Photos deliberately differ from variant order.
    const product = { id: 'stickers', title: 'Stickers', images: { edges: [all, pink, red].map(node => ({ node })) }, variants: { edges: variants } };
    const rows = variants.map(({ node }) => {
        const row = element(), button = element(), qty = element(), note = element();
        row.setAttribute('data-variant-id', node.id);
        qty.textContent = '0';
        const increase = element(), decrease = element();
        for (const [control, action] of [[increase, 'increase'], [decrease, 'decrease']]) {
            control.setAttribute('data-action', action);
            control.closest = () => row;
        }
        button.closest = () => null;
        row.querySelector = selector => selector.includes('sticker-preview-option') ? button :
            selector.includes('sticker-qty-value') ? qty : selector.includes('increase') ? increase :
            selector.includes('decrease') ? decrease : note;
        return Object.assign(row, { button, qty, increase, decrease, note });
    });
    const slides = [0, 1, 2].map(index => Object.assign(element(), { offsetLeft: index * 108 }));
    const thumbs = [element(), element(), element()];
    const dots = [element(), element(), element()];
    const caption = element(), gallery = element();
    document.querySelectorAll = selector => selector.includes('sticker-qty-btn') ? rows.flatMap(r => [r.increase, r.decrease]) :
        selector.includes('product-detail-price-row-sticker') ? rows :
        selector === '.product-detail-gallery-image' ? slides :
        selector === '.variant-gallery-thumbnail' ? thumbs :
        selector === '.product-detail-gallery-dot' ? dots : [];
    document.querySelector = selector => selector === '.variant-gallery-caption' ? caption : gallery;
    context.getVariantInventoryLimit = () => 10;
    context.cartManager = { getVariantQuantity: () => 0 };
    context.inventoryManager = { getVariantInventory: async () => ({}) };
    app.activeModalProductId = product.id;
    app.prefetchStickerInventory = () => {};
    app.updateStickerPurchaseSummary = () => {};
    return { ...env, product, variants, rows, slides, thumbs, dots, caption };
}

function minderShop() {
    const env = shop();
    const { app, document } = env;
    const variants = ['Red heart', 'Pink heart', 'Frog It'].map((title, index) => ({ node: {
        id: `minder-${index}`, title, availableForSale: true,
        image: { url: `https://example.com/minder-${index}.jpg` }
    } }));
    const product = { id: 'minders', title: 'Flash Sheet Needle Minders',
        variants: { edges: variants }, images: { edges: variants.map(({ node }) => ({ node: node.image })) } };
    const slides = variants.map(() => element());
    const thumbs = variants.map(() => element());
    const pills = variants.map(({ node }) => {
        const pill = element();
        pill.setAttribute('data-variant-id', node.id);
        return pill;
    });
    const caption = element();
    document.querySelector = selector => selector === '.variant-gallery-caption' ? caption : element();
    document.querySelectorAll = selector => selector === '.product-detail-gallery-image' ? slides :
        selector === '.variant-gallery-thumbnail' ? thumbs :
        selector.includes('.product-detail-variant-pill') ? pills : [];
    app.activeModalProductId = product.id;
    app.selectedProductVariantId = variants[0].node.id;
    app.renderProductPriceDisplay = (_product, variant) => variant.id;
    app.renderProductVariantPicker = (_product, _variants, variant) => variant.id;
    app.renderProductPurchaseActions = (_product, variant) => variant.id;
    app.attachProductPurchaseActionListeners = (_product, variant) => { app.purchaseVariantId = variant.id; };
    app.updateStickyBar = (_product, variant) => { app.stickyVariantId = variant.id; };
    return { ...env, product, variants, slides, thumbs, pills, caption };
}

test('needle minder option selection updates its photo, price, and purchase variant together', async () => {
    const { app, document, product, variants, pills, slides, caption } = minderShop();
    assert.equal(app.hasVariantGallery(product), true);
    app.attachProductVariantSelectionListeners(product, variants);
    await pills[1].fire('click');
    assert.equal(app.selectedProductVariantId, 'minder-1');
    assert.equal(app.purchaseVariantId, 'minder-1');
    assert.equal(app.stickyVariantId, 'minder-1');
    assert.equal(document.getElementById('productDetailPrice').innerHTML, 'minder-1');
    assert.equal(document.getElementById('productVariantPicker').innerHTML, 'minder-1');
    assert.equal(document.getElementById('productPurchaseActions').innerHTML, 'minder-1');
    assert.equal(slides[1].classList.contains('is-active'), true);
    assert.equal(caption.textContent, 'Pink heart');
});

test('needle minder thumbnails select the matching purchasable option without recursion', () => {
    const { app, product, slides, caption } = minderShop();
    let updates = 0;
    const update = app.updateStickyBar;
    app.updateStickyBar = (...args) => { updates++; update(...args); };
    app.previewProductGalleryImage(product, 2);
    assert.equal(app.selectedProductVariantId, 'minder-2');
    assert.equal(app.purchaseVariantId, 'minder-2');
    assert.equal(slides[2].classList.contains('is-active'), true);
    assert.equal(caption.textContent, 'Frog It');
    assert.equal(updates, 1);
    // A general overview photo has no associated option and keeps the choice.
    product.images.edges.unshift({ node: { url: 'https://example.com/all-minders.jpg' } });
    app.previewProductGalleryImage(product, 0);
    assert.equal(app.selectedProductVariantId, 'minder-2');
    assert.equal(app.purchaseVariantId, 'minder-2');
});

test('ordinary canvas options retain their existing gallery and purchase behavior', () => {
    const { app, product } = minderShop();
    product.title = 'Needlepoint Canvas';
    assert.equal(app.hasVariantGallery(product), false);
    let previews = 0;
    app.previewProductVariantImage = () => { previews++; };
    app.selectProductVariant(product, 'minder-1');
    assert.equal(app.purchaseVariantId, 'minder-1');
    assert.equal(previews, 0);
});

test('the active gallery control is revealed within its own horizontal strip', () => {
    const { app } = shop();
    const strip = { scrollLeft: 0, scrollWidth: 300, clientWidth: 100,
        getBoundingClientRect: () => ({ left: 10, right: 110 }) };
    const control = { parentElement: strip, getBoundingClientRect: () => ({ left: 160, right: 190 }) };
    app.revealGalleryControl(control);
    assert.equal(strip.scrollLeft, 84);
    control.getBoundingClientRect = () => ({ left: 5, right: 35 });
    app.revealGalleryControl(control);
    assert.equal(strip.scrollLeft, 75);
});

test('sticker photos use assigned images rather than variant order, including unlisted photos', () => {
    const { app, product, variants } = stickerShop();
    assert.equal(app.getVariantGalleryImageIndex(product, variants[1].node), 2);
    assert.equal(app.getVariantGalleryImageIndex(product, variants[2].node), 1);
    variants[2].node.image = { url: 'https://example.com/new-pink.jpg' };
    assert.equal(app.getVariantGalleryImageIndex(product, variants[2].node), 3);
    assert.equal(app.getProductGalleryImages(product).length, 4);
    assert.equal(product.images.edges.length, 3);
    assert.equal(app.getVariantGalleryImageIndex(product, { id: 'no-photo' }), 0);
});

test('only the previewed sticker is highlighted while chosen quantities remain independent', () => {
    const { app, product, rows, slides, thumbs, caption } = stickerShop();
    rows[1].qty.textContent = '2';
    rows[2].qty.textContent = '1';
    app.previewProductVariantImage(product, 'red');
    assert.equal(slides[2].classList.contains('is-active'), true);
    assert.equal(rows[1].classList.contains('is-previewing'), true);
    app.previewProductVariantImage(product, 'pink');
    assert.equal(rows.filter(row => row.classList.contains('is-previewing')).length, 1);
    assert.equal(rows[1].classList.contains('is-previewing'), false);
    assert.equal(rows[2].button.getAttribute('aria-pressed'), 'true');
    assert.equal(slides[1].classList.contains('is-active'), true);
    assert.equal(slides[2].classList.contains('is-active'), false);
    assert.equal(thumbs[1].getAttribute('aria-pressed'), 'true');
    assert.equal(caption.textContent, 'Pink heart');
    assert.deepEqual(rows.map(row => row.qty.textContent), ['0', '2', '1']);
    // Thumbnail browsing uses the same state as option selection.
    app.previewProductGalleryImage(product, 0);
    assert.equal(rows[0].classList.contains('is-previewing'), true);
    assert.equal(rows[2].classList.contains('is-previewing'), false);
    assert.deepEqual(rows.map(row => row.qty.textContent), ['0', '2', '1']);
});

test('preview clicks do not add quantities, and steppers preview their own design', async () => {
    const { app, product, variants, rows, slides } = stickerShop();
    app.attachProductVariantSelectionListeners(product, variants);
    await rows[1].fire('click', { target: rows[1].button });
    assert.equal(rows[1].qty.textContent, '0');
    assert.equal(slides[2].classList.contains('is-active'), true);
    const click = { stopPropagation() {} };
    await rows[1].increase.fire('click', click);
    await rows[2].increase.fire('click', click);
    assert.deepEqual(rows.map(row => row.qty.textContent), ['0', '1', '1']);
    assert.equal(rows.filter(row => row.classList.contains('is-previewing')).length, 1);
    assert.equal(rows[2].classList.contains('is-previewing'), true);
    assert.equal(rows.some(row => row.classList.contains('selected')), false);
    await rows[1].decrease.fire('click', click);
    assert.deepEqual(rows.map(row => row.qty.textContent), ['0', '0', '1']);
    assert.equal(rows[1].classList.contains('is-previewing'), true);
});

test('rapid sticker increments preserve every click while inventory requests are pending', async () => {
    const { app, product, variants, rows, context } = stickerShop();
    const pending = deferred();
    context.inventoryManager.getVariantInventory = (_id, options) => options?.forceRefresh ? pending.promise : Promise.resolve({});
    app.attachProductVariantSelectionListeners(product, variants);
    const first = rows[1].increase.fire('click', { stopPropagation() {} });
    const second = rows[1].increase.fire('click', { stopPropagation() {} });
    pending.resolve({});
    await Promise.all([first, second]);
    assert.equal(rows[1].qty.textContent, '2');
    assert.equal(rows.filter(row => row.classList.contains('is-previewing')).length, 1);
});

test('events from an old sticker gallery cannot alter a different product modal', () => {
    const { app, product, rows, caption } = stickerShop();
    app.previewProductVariantImage(product, 'red');
    app.activeModalProductId = 'another-product';
    app.previewProductVariantImage(product, 'pink');
    assert.equal(caption.textContent, 'Red heart');
    assert.equal(rows[1].classList.contains('is-previewing'), true);
    assert.equal(rows[2].classList.contains('is-previewing'), false);
});

test('desktop resize and menu dismissal preserve an open modal scroll lock', () => {
    const env = environment();
    const { document, window, context } = env;
    const modal = document.getElementById('productModal');
    const nav = document.getElementById('navLinks');
    const toggle = document.getElementById('navToggle');
    document.querySelector = () => modal.classList.contains('open') ? modal : null;
    const source = readFileSync(new URL('../script.js', import.meta.url), 'utf8');
    vm.runInContext(source.slice(source.indexOf('// Hamburger menu toggle')), context);
    modal.classList.add('open');
    document.body.style.overflow = 'hidden';
    window.fire('resize');
    assert.equal(document.body.style.overflow, 'hidden');
    toggle.fire('click');
    document.fire('click', { target: element() });
    assert.equal(nav.classList.contains('active'), false);
    assert.equal(document.body.style.overflow, 'hidden');
    modal.classList.remove('open');
    toggle.fire('click');
    document.fire('keydown', { key: 'Escape' });
    assert.equal(document.body.style.overflow, '');
});

test('Escape closes the lightbox first, retaining the product modal and scroll lock', () => {
    const { app, document } = shop();
    const modal = document.getElementById('productModal');
    const lightbox = document.getElementById('imageLightbox');
    modal.querySelector = () => element();
    lightbox.querySelector = () => element();
    app.setupProductModalListeners();
    app.setupLightboxListeners();
    modal.classList.add('open');
    app.activateDialog(modal, document.getElementById('closeProductModal'));
    lightbox.classList.add('open');
    app.activateDialog(lightbox, document.getElementById('closeLightbox'));
    document.fire('keydown', { key: 'Escape' });
    assert.equal(lightbox.classList.contains('open'), false);
    assert.equal(modal.classList.contains('open'), true);
    assert.equal(document.body.style.overflow, 'hidden');
    document.fire('keydown', { key: 'Escape' });
    assert.equal(modal.classList.contains('open'), false);
    assert.equal(document.body.style.overflow, '');
});

test('dialog keyboard navigation wraps and skips disabled or hidden controls', () => {
    const { app, document } = shop();
    app.setupDialogAccessibility();
    const modal = document.getElementById('productModal');
    const first = document.getElementById('closeProductModal');
    const disabled = Object.assign(element(), { disabled: true });
    const hidden = Object.assign(element(), { hidden: true });
    const last = document.getElementById('buyButton');
    modal.children = [first, disabled, hidden, last];
    modal.querySelectorAll = () => modal.children;
    modal.classList.add('open');
    app.activateDialog(modal, first);
    document.fire('keydown', { key: 'Tab', shiftKey: true });
    assert.equal(document.activeElement, last);
    document.fire('keydown', { key: 'Tab' });
    assert.equal(document.activeElement, first);
    document.activeElement = document.body;
    document.fire('focusin', { target: document.body });
    assert.equal(document.activeElement, first);
    modal.querySelectorAll = () => [];
    document.fire('keydown', { key: 'Tab' });
    assert.equal(document.activeElement, modal);
});

test('nested dialogs restore focus, background inert state, and the original scroll setting', () => {
    const { app, document } = shop();
    app.setupDialogAccessibility();
    const modal = document.getElementById('productModal');
    const lightbox = document.getElementById('imageLightbox');
    const cart = document.getElementById('cartDrawer');
    const background = element();
    const alreadyInert = Object.assign(element(), { inert: true });
    const card = document.getElementById('productCard');
    const image = document.getElementById('galleryImage');
    modal.children = [image];
    background.children = [card];
    document.body.children = [background, alreadyInert, modal, lightbox, cart];
    document.body.style.overflow = 'clip';
    card.focus();
    modal.classList.add('open');
    app.activateDialog(modal, document.getElementById('closeProductModal'));
    assert.equal(background.inert, true);
    assert.equal(modal.inert, false);
    assert.equal(document.body.style.overflow, 'hidden');
    image.focus();
    lightbox.classList.add('open');
    app.activateDialog(lightbox, document.getElementById('closeLightbox'));
    assert.equal(modal.inert, true);
    app.closeLightbox();
    assert.equal(document.activeElement, image);
    assert.equal(modal.inert, false);
    assert.equal(lightbox.inert, true);
    assert.equal(document.body.style.overflow, 'hidden');
    // Switching to a recommendation must retain the original product card.
    app.activateDialog(modal, document.getElementById('closeProductModal'));
    app.closeProductModal();
    assert.equal(document.activeElement, card);
    assert.equal(background.inert, false);
    assert.equal(alreadyInert.inert, true);
    assert.equal(modal.inert, true);
    assert.equal(lightbox.inert, true);
    assert.equal(document.body.style.overflow, 'clip');
});

test('an earlier failed product request cannot overwrite the current product', async () => {
    const { app, document, context } = shop();
    const first = deferred(), second = deferred();
    context.shopifyClient = { getProductById: id => id === 'first' ? first.promise : second.promise };
    const oldOpen = app.openProductModal('first');
    const newOpen = app.openProductModal('second');
    second.resolve({ title: 'Current product' });
    await newOpen;
    first.reject(new Error('Slow network failure'));
    await oldOpen;
    assert.equal(document.getElementById('productModalBody').innerHTML, 'Current product');
});

test('reopening the same product ignores a stale response from its previous visit', async () => {
    const { app, document, context } = shop();
    const first = deferred(), second = deferred();
    let calls = 0;
    context.shopifyClient = { getProductById: () => ++calls === 1 ? first.promise : second.promise };
    const oldOpen = app.openProductModal('same');
    app.closeProductModal();
    const newOpen = app.openProductModal('same');
    second.resolve({ title: 'Fresh product' });
    await newOpen;
    first.resolve({ title: 'Stale product' });
    await oldOpen;
    assert.equal(document.getElementById('productModalBody').innerHTML, 'Fresh product');
});

test('gallery ignores height-only resizes but adapts to width and breakpoint changes', () => {
    const env = environment();
    const app = loadClass(env, 'card-gallery.js', 'CardGallery');
    Object.assign(app, { isOpen: true, isMasonryMode: true, layoutWidth: 1024, masonryColumnCount: 4, overlay: element() });
    let renders = 0, balances = 0;
    app.render = () => renders++;
    app.balanceMasonryColumns = () => balances++;
    app.updateNavButtons = () => {};
    env.window.innerHeight = 600;
    app.handleResize();
    assert.equal(balances, 0);
    env.window.innerWidth = 1100;
    app.handleResize();
    assert.equal(balances, 1);
    env.window.innerWidth = 900;
    app.handleResize();
    assert.equal(renders, 1);
    env.window.innerWidth = 390;
    app.handleResize();
    assert.equal(renders, 2);
    assert.equal(app.isMasonryMode, false);
});

test('gallery balances cached and newly settled images once and ignores obsolete renders', () => {
    const env = environment();
    const app = loadClass(env, 'card-gallery.js', 'CardGallery');
    const images = [Object.assign(element(), { complete: true }), Object.assign(element(), { complete: false })];
    const stack = element();
    Object.defineProperty(stack, 'innerHTML', { set() { this.children = []; } });
    stack.querySelectorAll = () => images;
    Object.assign(app, { cardStack: stack, filteredCards: [{}, {}], createCardElement: element });
    let balances = 0;
    app.balanceMasonryColumns = () => balances++;
    app.renderMasonry();
    assert.equal(balances, 0);
    images[1].fire('error');
    assert.equal(balances, 1);
    images[1].fire('load');
    assert.equal(balances, 1);
    images[1].complete = true;
    app.renderMasonry();
    assert.equal(balances, 2);
    images[1].complete = false;
    app.renderMasonry();
    stack.innerHTML = '';
    images[1].fire('load');
    assert.equal(balances, 2);
});


test('featured links prioritize the chosen Village storefront, then recency', () => {
    for (const [featured, expected] of [
        ['costco', '[costco-holiday][costco][toys][joann]'],
        ['toys-r-us', '[toys][joann][costco-holiday][costco]'],
        ['unknown', '[toys][joann][costco-holiday][costco]'],
        ['toString', '[toys][joann][costco-holiday][costco]'],
        ['', '[toys][joann][costco-holiday][costco]']
    ]) {
        const { app, document, window } = shop();
        window.location = { search: '?featured=' + featured };
        document.body.dataset = { shopCollection: 'village' };
        app.collectionContext = app.getCollectionContext();
        app.products = [
            { id: 'joann', title: 'Joann Storefront', createdAt: '2026-11-03' },
            { id: 'costco', title: 'Costco Storefront', createdAt: '2026-11-01' },
            { id: 'toys', title: 'Toys “R” Us Storefront', createdAt: '2026-11-04' },
            { id: 'costco-holiday', title: 'Costco Holiday Storefront', createdAt: '2026-11-02' }
        ];
        app.createProductCard = product => `[${product.id}]`;
        app.renderProducts();
        assert.equal(document.getElementById('productsGrid').innerHTML, expected);
        document.body.dataset.shopCollection = 'flash';
        assert.equal(app.getCollectionContext().priorityKeywords.length, 0);
    }
});

test('all listing pages use creation date ahead of product type or former keyword priorities', () => {
    for (const key of [null, 'flash', 'main-stage-collection', 'accessories', 'village']) {
        const { app, document } = shop();
        document.body.dataset = key ? { shopCollection: key, shopPriorityKeywords: 'charisma' } : {};
        app.collectionContext = app.getCollectionContext();
        app.products = [
            { id: 'unknown', title: 'Unknown date' },
            { id: 'old', title: 'Charisma', productType: 'Hand Painted', createdAt: '2026-01-01', updatedAt: '2026-11-04' },
            { id: 'new', title: 'New canvas', createdAt: '2026-11-03' },
            { id: 'tie', title: 'Same date', createdAt: '2026-11-03' },
            { id: 'invalid', title: 'Invalid date', createdAt: 'invalid' }
        ];
        app.createProductCard = product => `[${product.id}]`;
        app.renderProducts();
        assert.equal(document.getElementById('productsGrid').innerHTML, '[new][tie][old][unknown][invalid]');
    }
});

test('Shopify listing queries request newest products and include creation dates', async () => {
    const env = environment();
    env.context.SHOPIFY_CONFIG = {};
    const client = loadClass(env, 'shopify.js', 'ShopifyClient');
    const queries = [];
    client.cachedFetch = async query => {
        queries.push(query);
        return {
            products: { edges: [], pageInfo: { hasNextPage: false } },
            collection: { products: { edges: [] } }
        };
    };
    await client.getProducts();
    await client.getProductsPage();
    await client.getCollectionProducts('village-expansion-series');
    for (const [index, query] of queries.entries()) {
        assert.match(query, index === 2 ? /sortKey: CREATED, reverse: true/ : /sortKey: CREATED_AT, reverse: true/);
        assert.match(query, /createdAt/);
    }
});

function filteredHome(mesh, inStock) {
    const env = shop();
    const app = loadClass(env, 'index-app.js', 'HomeApp');
    app.meshFilter = { querySelector: () => ({ value: mesh }) };
    app.inStockFilter = { getAttribute: () => String(inStock) };
    return app;
}

test('mesh and stock filters preselect the same option that qualified the canvas', () => {
    const variant = (id, preorder) => ({
        id, selectedOptions: [{ name: 'Mesh size', value: id + ' mesh' }],
        availableForSale: true, currentlyNotInStock: preorder
    });
    const small = variant('13', true), large = variant('18', false);
    const product = { title: 'Canvas', variants: { edges: [{ node: small }, { node: large }] } };
    const app = filteredHome('18', true);
    assert.equal(app.matchesMeshAndStock(product, '18', true), true);
    assert.equal(app.matchesMeshAndStock(product, '13', true), false);
    assert.equal(app.getDefaultVariant(product), large);
    assert.equal(filteredHome('', true).getDefaultVariant(product), large);
    assert.equal(filteredHome('', false).getDefaultVariant(product), small);
    assert.equal(filteredHome('13', false).getDefaultVariant(product), small);
    large.availableForSale = false;
    assert.equal(filteredHome('18', false).getDefaultVariant(product), large, 'waitlist for the requested size');
});

test('tag-only mesh, unrelated recommendations and sticker quantities retain usable defaults', () => {
    const first = { availableForSale: true, currentlyNotInStock: true };
    const second = { availableForSale: true };
    const product = { tags: ['18 mesh'], variants: { edges: [{ node: first }, { node: second }] } };
    const app = filteredHome('18', true);
    assert.equal(app.matchesMeshAndStock(product, '18', true), true);
    assert.equal(app.matchesMeshAndStock(product, '13', true), false);
    assert.equal(app.getDefaultVariant(product), second);
    assert.equal(filteredHome('13', true).getDefaultVariant(product), first);
    assert.equal(app.getDefaultVariant({ ...product, title: 'Stickers' }), null);
});

function checkoutShop() {
    const env = shop();
    const { context, document, window } = env;
    const alerts = [], requests = [];
    window.location = { search: '' };
    Object.assign(context, {
        location: window.location, alert: message => alerts.push(message), URL,
        SHOPIFY_CONFIG: {}, localStorage: { getItem: () => null, setItem() {} }
    });
    document.querySelector = () => null;
    const getById = document.getElementById;
    document.getElementById = id => id === 'shippingNotice' ? null : getById(id);
    document.getElementById('cartDrawer').querySelector = () => element();
    for (const file of ['shared-components.js', 'shopify.js']) {
        vm.runInContext(readFileSync(new URL('../' + file, import.meta.url), 'utf8'), context);
    }
    const { cartManager, inventoryManager, shopifyClient } = vm.runInContext(
        '({ cartManager, inventoryManager, shopifyClient })', context);
    shopifyClient.createCheckout = async items => {
        requests.push(structuredClone(items));
        return { webUrl: 'https://example.com/checkout' };
    };
    return { ...env, cartManager, inventoryManager, shopifyClient, requests, alerts };
}

test('cart saves a small photo per selected design, falling back to the product photo', () => {
    const { cartManager } = checkoutShop();
    const product = {
        images: { edges: [{ node: { url: 'https://example.com/all.webp' } }] },
        variants: { edges: [
            { node: { id: 'pink', image: { url: 'https://example.com/pink.webp?v=7&width=800' } } },
            { node: { id: 'set' } }
        ] }
    };
    cartManager.addItem(product, 'pink');
    cartManager.addItem(product, 'set');
    const [pink, set] = cartManager.getItems();
    assert.equal(pink.productImage, 'https://example.com/pink.webp?v=7&width=160');
    assert.equal(set.productImage, 'https://example.com/all.webp?width=160');
    pink.productImage = set.productImage;
    cartManager.addItem(product, 'pink');
    assert.equal(pink.productImage, 'https://example.com/pink.webp?v=7&width=160');
    assert.equal(pink.quantity, 2);
});

for (const page of ['shop', 'non-shop']) {
    test(page + ' checkout validates stock, blocks repeat clicks, and recovers after failure and Back', async () => {
        const { context, app, document, window, cartManager, inventoryManager, shopifyClient, requests, alerts } = checkoutShop();
        if (page === 'shop') {
            app.setupCartListeners();
        } else {
            vm.runInContext(readFileSync(new URL('../cart-global.js', import.meta.url), 'utf8'), context);
            await document.fire('DOMContentLoaded');
        }
        const button = document.getElementById('checkoutBtn');
        button.innerHTML = 'Proceed to Checkout';
        cartManager.items = [{ variantId: '18', productTitle: 'Canvas', quantity: 2 }];
        const checks = [];
        inventoryManager.getVariantInventoryMap = (ids, options) => {
            assert.equal(options.forceRefresh, true);
            checks.push(deferred());
            return checks.at(-1).promise;
        };
        const denied = button.fire('click');
        await button.fire('click');
        assert.equal(button.disabled, true);
        assert.equal(checks.length, 1);
        checks[0].resolve({ 18: { quantityAvailable: 1 } });
        await denied;
        assert.equal(requests.length, 0);
        assert.match(alerts.pop(), /only has 1 available/);
        assert.equal(button.disabled, false);

        const create = shopifyClient.createCheckout;
        shopifyClient.createCheckout = async () => { throw new Error('offline'); };
        const failed = button.fire('click');
        checks[1].resolve({ 18: { quantityAvailable: 2 } });
        await failed;
        assert.equal(button.disabled, false);
        assert.equal(button.innerHTML, 'Proceed to Checkout');
        assert.match(alerts.pop(), /try again/);

        shopifyClient.createCheckout = create;
        const retry = button.fire('click');
        checks[2].resolve({ 18: { quantityAvailable: 2 } });
        await retry;
        await button.fire('click');
        assert.deepEqual(requests, [[{ variantId: '18', quantity: 2 }]]);
        assert.equal(window.location.href, 'https://example.com/checkout');
        assert.equal(button.disabled, true);
        await window.fire('pageshow', { persisted: false });
        assert.equal(button.disabled, true);
        await window.fire('pageshow', { persisted: true });
        assert.equal(button.disabled, false);
    });
}

test('Buy it now locks before inventory resolves and submits only the chosen variant', async () => {
    const { app, document, cartManager, inventoryManager, requests } = checkoutShop();
    const buy = element(), add = element(), qty = element();
    qty.textContent = '2';
    document.querySelector = selector => ({
        '.product-detail-quantity-value': qty,
        '.product-detail-buy-now': buy,
        '.product-detail-add-to-cart': add
    })[selector] || null;
    cartManager.items = [{ variantId: 'saved', quantity: 3 }];
    const check = deferred();
    let calls = 0;
    inventoryManager.getVariantInventory = async (id, { forceRefresh }) => {
        if (!forceRefresh) return { quantityAvailable: 4 };
        calls++;
        return check.promise;
    };
    app.attachProductPurchaseActionListeners({ title: 'Canvas' }, { id: '18' });
    const first = buy.fire('click');
    await buy.fire('click');
    assert.equal(calls, 1);
    assert.equal(buy.disabled, true);
    check.resolve({ quantityAvailable: 4 });
    await first;
    assert.deepEqual(requests, [[{ variantId: '18', quantity: 2 }]]);
    assert.deepEqual(cartManager.getItems(), [{ variantId: 'saved', quantity: 3 }]);
});

test('changing the cart during its stock check cancels checkout and allows review', async () => {
    const { app, document, cartManager, inventoryManager, requests, alerts } = checkoutShop();
    app.setupCartListeners();
    cartManager.items = [{ variantId: '18', quantity: 1 }];
    const check = deferred();
    inventoryManager.getVariantInventoryMap = () => check.promise;
    const button = document.getElementById('checkoutBtn');
    const checkout = button.fire('click');
    cartManager.items[0].quantity = 2;
    check.resolve({ 18: { quantityAvailable: 5 } });
    await checkout;
    assert.equal(requests.length, 0);
    assert.match(alerts.pop(), /cart changed/);
    assert.equal(button.disabled, false);
});

function holidayCanvas() {
    const variants = ['13', '18'].map((mesh, i) => ({ node: {
        id: mesh, title: mesh + ' Mesh', availableForSale: true,
        priceV2: { amount: i ? '75' : '90', currencyCode: 'USD' },
        selectedOptions: [{ name: 'Mesh Size', value: mesh + ' Mesh' }],
        image: { url: 'https://example.org/' + mesh + '.jpg?v=3' }
    } }));
    return { id: 'holiday', title: 'Costco Holiday', handle: 'costco-holiday-storefront-needlepoint-canvas',
        variants: { edges: variants }, images: { edges: variants.map(edge => ({ node: edge.node.image })) } };
}

test('product card headings show the full edition name even past 46 characters', () => {
    const { app } = shop();
    const title = 'Container Store Storefront Needlepoint Canvas (non-holiday version)';
    const card = app.createProductCard({ ...holidayCanvas(), title });
    assert.equal(card.match(/<h3 class="product-title"[^>]*>(.*?)<\/h3>/)?.[1], title);
});

test('only published product cards have real links and quick view uses a single history entry', async () => {
    const { app, context, document } = shop();
    const product = holidayCanvas();
    const card = element();
    const path = '/village/costco-holiday';
    assert.ok(app.createProductCard(product).includes('href="' + path + '"'));
    assert.match(app.createProductCard({ ...product, handle: 'unpublished' }), /role="button"/);
    card.href = path;
    card.setAttribute('data-product-id', product.id);
    const opened = [];
    app.openProductModal = id => opened.push(id);
    app.bindProductCard(card);
    await card.fire('click', { metaKey: true });
    await card.fire('click');
    assert.deepEqual(opened, [product.id]);

    const entries = [];
    const href = 'https://example.org/village?featured=costco';
    Object.assign(context, { URL, location: { href }, history: {
        pushState(state, _, url) { this.state = state; entries.push(url.href); },
        replaceState(state, _, url) { this.state = state; entries[entries.length - 1] = url.href; },
        back() { entries.pop(); }
    } });
    for (const { node } of product.variants.edges) app.syncQuickViewUrl(product, node);
    assert.deepEqual(entries, ['https://example.org/village/costco-holiday?mesh=18']);
    assert.equal(context.history.state.quickView.origin, href);
    assert.equal(document.getElementById('fullProductLink').href, entries[0]);
    app.closeProductModal();
    assert.equal(entries.length, 0);
});

test('standalone product links select the requested photo, offer, price and purchasing controls', async () => {
    const env = shop();
    const { document, context } = env;
    const app = loadClass(env, 'product-page.js', 'ProductPage');
    const product = holidayCanvas();
    const url = new URL('https://example.org/village/costco-holiday?mesh=18');
    Object.assign(context, {
        URL, location: url, history: { replaceState(_, title, next) { url.href = next.href; } },
        Image: class {}, shopifyClient: { getProductByHandle: async () => product }
    });
    const nodes = new Map();
    document.querySelector = selector => {
        if (!nodes.has(selector)) nodes.set(selector, element());
        return nodes.get(selector);
    };
    const schema = document.querySelector('script[type="application/ld+json"]');
    schema.textContent = JSON.stringify({ url: url.origin + url.pathname });
    for (const method of ['setupCartListeners', 'setupDialogAccessibility', 'setupLightboxListeners', 'updateCartUI',
        'loadNeighborPrices', 'attachProductPurchaseActionListeners']) app[method] = () => {};
    await app.init();
    const price = document.getElementById('productDetailPrice');
    const photo = document.getElementById('canvasPhoto');
    const actions = document.getElementById('productPurchaseActions');
    assert.match(price.innerHTML, /\$75\.00/);
    assert.match(photo.src, /18\.jpg\?v=3&width=1400/);
    assert.match(actions.innerHTML, /data-variant-id="18"/);
    assert.equal(JSON.parse(schema.textContent).offers[1].url, url.href);
    await document.querySelector('.canvas-thumbnails').children[0].fire('click');
    assert.equal(url.search, '?mesh=13');
    assert.match(price.innerHTML, /\$90\.00/);
    assert.match(photo.src, /13\.jpg/);
    assert.match(actions.innerHTML, /data-variant-id="13"/);
    product.variants.edges[1].node.availableForSale = false;
    app.selectProductVariant(product, '18');
    assert.match(actions.innerHTML, /Join the waitlist/);
    assert.doesNotMatch(actions.innerHTML, /Buy it now/);
});

test('a Village recommendation opens its matching quick view after loading the collection', async () => {
    const { app, context, window } = shop();
    const product = holidayCanvas();
    const location = new URL('https://example.org/village?item=' + product.handle);
    window.location = location;
    Object.assign(context, { URL, location, history: { replaceState(_, title, next) { location.href = next.href; } },
        shopifyClient: { getCollectionProducts: async () => ({ products: [product] }) } });
    app.collectionContext = { handle: 'village-expansion-series' };
    app.renderProducts = () => {};
    app.applyCollectionDescription = () => {};
    let opened;
    app.openProductModal = id => { opened = id; };
    await app.loadProducts();
    assert.equal(opened, product.id);
    assert.equal(location.search, '');
});

test('quick view separates the stitched design from the overall canvas size for both meshes', () => {
    const { app } = shop();
    const product = holidayCanvas();
    product.description = 'Design dimensions on 13 mesh are 8.5"w x 4.7"h. Overall canvas size is 12"w x 9"h. ' +
        'Design dimensions on 18 mesh are 6.1"w x 3.4"h. Overall canvas size is 10"w x 8"h.';
    const options = product.variants.edges;
    const picker = app.renderProductVariantPicker(product, options, options[1].node);
    assert.match(picker, /8.5″ × 4.7″ design/);
    assert.match(picker, /6.1″ × 3.4″ design/);
    assert.doesNotMatch(picker, /12″|10″/);
    assert.match(picker, /data-variant-id="18" aria-pressed="true"/);
    product.description = 'Overall canvas size is 10"w x 8"h';
    assert.equal(app.getDesignSizes(product).size, 0);
});

test('the confirmed Serving MIND YOUR BUSINESS dimensions match the filter, summary and copy', () => {
    const app = filteredHome('13', false);
    const product = { handle: 'serving-mind-your-business', tags: ['18 mesh'],
        description: 'The design is 8x8" on 13 mesh and the overall canvas size is 8x8"',
        variants: { edges: [{ node: { title: 'Default Title' } }] } };
    assert.equal(app.matchesMeshAndStock(product, '13', false), true);
    assert.equal(app.matchesMeshAndStock(product, '18', false), false);
    assert.equal(app.getProductCardMeta(product), '13 mesh');
    const summary = app.renderProductVariantPicker(product, product.variants.edges);
    assert.match(summary, /8″ × 8″ design/);
    assert.doesNotMatch(summary, /button/);
    assert.match(app.renderProductDescription(product), /overall canvas size is 12″ × 12″/);
    product.handle = 'serving-hard-no';
    assert.equal(app.getProductCardMeta(product), '18 mesh');
    assert.doesNotMatch(app.renderProductDescription(product), /12″/);
});

test('mesh previews follow distinct photos only and never infer an option from a shared image', () => {
    const { app, document } = shop();
    const product = holidayCanvas();
    app.activeModalProductId = product.id;
    app.attachProductPurchaseActionListeners = () => {};
    document.querySelector = () => null;
    app.selectProductVariant(product, '18');
    assert.equal(app.galleryPreviewVariantId, '18');
    assert.equal(app.galleryPreviewImageIndex, 1);
    assert.equal(app.selectedProductVariantId, '18');
    product.variants.edges[1].node.image = { url: 'https://example.org/13.jpg?v=2' };
    assert.equal(app.hasVariantGallery(product), false);
    delete product.variants.edges[1].node.image;
    assert.equal(app.hasVariantGallery(product), false);
});

test('late measurements populate quick view without resetting the current purchase controls', () => {
    const { app, document } = shop();
    const product = holidayCanvas();
    const label = element();
    label.dataset.designMesh = '18';
    const content = {
        querySelector: () => element(),
        querySelectorAll: selector => selector === '[data-design-mesh]' ? [label] : [element(), element()]
    };
    document.getElementById('productModalBody').querySelector = () => content;
    app.selectedProductVariantId = '18';
    app.attachProductPurchaseActionListeners = () => assert.fail('purchase controls should stay intact');
    app.hydrateProductModal(product, { description: 'Design dimensions on 18 mesh are 6.1"w x 3.4"h' });
    assert.equal(label.textContent, '6.1″ × 3.4″ design');
    assert.equal(app.selectedProductVariantId, '18');
});

test('minder choices use a shareable variant and sticker quantities stay private', () => {
    const { app, product, variants } = minderShop();
    const selected = { ...variants[1].node, id: 'gid://shopify/ProductVariant/12345' };
    assert.equal(app.productOptionQuery(product, selected), '?variant=12345');
    assert.equal(app.productOptionQuery(stickerShop().product, selected), '');
});

test('standalone sticker preview changes the photo without resetting quantities', async () => {
    const env = stickerShop();
    const { product, rows, context, document, variants } = env;
    const page = loadClass(env, 'product-page.js', 'ProductPage');
    const url = new URL('https://example.org/accessories/stickers');
    Object.assign(context, { URL, location: url, history: { replaceState() {} }, Image: class {} });
    page.activeModalProductId = product.id;
    page.prefetchStickerInventory = () => {};
    page.scheduleProductModalScrollbarUpdate = () => {};
    page.attachProductPurchaseActionListeners = () => {};
    page.setupPhotos(product, variants.map(edge => edge.node));
    page.selectProductVariant(product, undefined, { initial: true });
    assert.match(document.getElementById('productVariantPicker').innerHTML, /sticker-qty-stepper/);
    assert.match(document.getElementById('productPurchaseActions').innerHTML, /product-detail-add-stickers/);
    rows[1].qty.textContent = '2';
    await rows[2].fire('click', { target: rows[2].button });
    assert.match(document.getElementById('canvasPhoto').src, /pink.jpg/);
    assert.equal(rows[1].qty.textContent, '2');
    assert.equal(rows[2].qty.textContent, '0');
});

for (const page of ['shop', 'non-shop']) {
    test(page + ' shipping meter follows the subtotal and earns U.S. shipping at exactly $150', async () => {
        const { context, app, document, cartManager, inventoryManager } = checkoutShop();
        inventoryManager.getVariantInventoryMap = async () => ({});
        if (page === 'shop') {
            app.setupCartListeners();
        } else {
            vm.runInContext(readFileSync(new URL('../cart-global.js', import.meta.url), 'utf8'), context);
            await document.fire('DOMContentLoaded');
        }

        const meter = document.getElementById('cartShipping');
        const label = document.getElementById('cartShippingMessage');
        const bar = document.getElementById('cartShippingProgress');
        const subtotal = (amount, quantity = 1, currencyCode = 'USD') => {
            cartManager.items = [{ variantId: 'set', productTitle: 'Stickers', quantity, price: { amount, currencyCode } }];
            cartManager.notifyListeners();
        };
        assert.match(vm.runInContext('SharedComponents.cartDrawer()', context), /<progress [^>]*max="15000"/);
        subtotal('15.00', 2);
        assert.equal(bar.value, 3000);
        assert.equal(label.textContent, '$120 more for free U.S. shipping');
        subtotal('75.00', 2);
        assert.equal(bar.value, 15000);
        assert.equal(meter.classList.contains('is-earned'), true);
        assert.match(label.textContent, /unlocked free U.S. shipping/);
        subtotal('75.00', 3);
        assert.equal(bar.value, 15000);
        subtotal('149.99');
        assert.equal(meter.classList.contains('is-earned'), false);
        assert.equal(label.textContent, '$0.01 more for free U.S. shipping');
        subtotal('200', 1, 'CAD');
        assert.equal(meter.hidden, true);
        subtotal('39.99', 3);
        assert.equal(meter.hidden, false);
        assert.equal(label.textContent, '$30.03 more for free U.S. shipping');
        cartManager.clearCart();
        assert.equal(document.getElementById('cartFooter').style.display, 'none');
    });
}

for (const page of ['shop', 'non-shop']) {
    test(page + ' cart shows compact rows and only offers Clear cart for multiple lines', async () => {
        const { context, app, document, cartManager, inventoryManager } = checkoutShop();
        inventoryManager.getVariantInventoryMap = async () => ({});
        if (page === 'shop') {
            app.setupCartListeners();
        } else {
            vm.runInContext(readFileSync(new URL('../cart-global.js', import.meta.url), 'utf8'), context);
            await document.fire('DOMContentLoaded');
        }

        const clear = document.getElementById('clearCartBtn');
        const body = document.getElementById('cartBody');
        const item = { variantId: 'set', productTitle: 'NDLPT Flash Sheet Stickers', quantity: 2,
            variantInfo: 'Stickers: Full Set of NDLPT Flash Sheet Stickers', price: { amount: '15', currencyCode: 'USD' } };
        cartManager.items = [item];
        cartManager.notifyListeners();
        assert.equal(clear.hidden, true);
        assert.match(body.innerHTML, /Full set · \$15\.00 each/);
        assert.match(body.innerHTML, /class="cart-item-price">\$30\.00</);
        cartManager.updateQuantity('set', 1);
        assert.doesNotMatch(body.innerHTML, /each/);
        assert.match(body.innerHTML, /class="cart-item-price">\$15\.00</);
        cartManager.items.push({ ...item, variantId: 'pink', variantInfo: 'Stickers: Pink NDLPT Heart Sticker' });
        cartManager.notifyListeners();
        assert.equal(clear.hidden, false);
        context.confirm = () => false;
        await clear.fire('click');
        assert.equal(cartManager.getItems().length, 2);
        cartManager.removeItem('pink');
        assert.equal(clear.hidden, true);
        cartManager.clearCart();
        assert.equal(clear.hidden, true);
    });
}
