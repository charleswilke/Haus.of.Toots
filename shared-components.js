// ===================================
// SHARED COMPONENTS
// Injects repeated HTML (nav, sidebar, cursor canvas, footer, cart drawer)
// so it only needs to be maintained in one place.
// ===================================

// ===================================
// SHIPPING NOTICE (temporary, self-expiring)
// Orders placed on or after Wed 11/11 ship Mon 11/16.
// Phases: "before" (before the cutoff), "away" (cutoff to the
// ship date), "done" (hidden). Delete this block and the homepage markup
// once the trip is over, or leave it: it hides itself after the ship date.
// ===================================

const ShippingNotice = {
    // Local time on the visitor's machine; a few hours of drift is fine.
    cutoffEnd: new Date(2026, 10, 11, 0, 0, 0),  // first moment of Wed 11/11
    shipDate: new Date(2026, 10, 16, 0, 0, 0),   // Mon 11/16

    // ?notice=before|away previews a phase; ?notice=debug adds arrows to flip
    // between them (homepage postcard only; the cart note follows the real date).
    forced: (() => {
        const v = new URLSearchParams(location.search).get('notice');
        return v === 'before' || v === 'away' ? v : null;
    })(),
    debug: new URLSearchParams(location.search).get('notice') === 'debug',

    phase(now = new Date()) {
        if (this.forced) return this.forced;
        if (now >= this.shipDate) return 'done';
        if (now >= this.cutoffEnd) return 'away';
        return 'before';
    },

    copy(phase) {
        if (phase === 'away') {
            return {
                kicker: 'Shipping Alert',
                body: 'Orders will ship on <strong>Monday, November 16th</strong>.',
                cart: 'Shipping alert: orders will ship on Monday, November 16th.'
            };
        }
        return {
            kicker: 'Shipping Alert',
            body: 'Orders placed on or after <strong>November 11th</strong> will ship on <strong>Monday, November 16th</strong>.',
            cart: 'Shipping alert: orders placed on or after November 11th will ship on Monday, November 16th.'
        };
    },

    cartNote() {
        const phase = this.phase();
        if (phase === 'done') return '';
        return `
                <p class="cart-shipping-note">
                    <span class="cart-shipping-note-icon" aria-hidden="true">✈️</span>
                    <span>${this.copy(phase).cart}</span>
                </p>`;
    },

    // Homepage postcard: markup is static and hidden in index.html; this
    // reveals it with the right copy, or removes it once the dates pass.
    applyHomepage() {
        const section = document.getElementById('shippingNotice');
        if (!section) return;
        const phase = this.phase();
        if (phase === 'done' && !this.debug) {
            section.remove();
            return;
        }
        this.render(section, phase === 'done' ? 'before' : phase);
        if (this.debug) this.addDebugArrows(section);
    },

    render(section, phase) {
        const c = this.copy(phase);
        const kicker = section.querySelector('[data-notice-kicker]');
        const body = section.querySelector('[data-notice-body]');
        if (kicker) kicker.textContent = c.kicker;
        if (body) body.innerHTML = c.body;
        section.dataset.phase = phase;
        section.hidden = false;
    },

    addDebugArrows(section) {
        const card = section.querySelector('.shipping-postcard');
        if (!card) return;
        const flip = () => this.render(section, section.dataset.phase === 'away' ? 'before' : 'away');
        [['prev', '\u25C0'], ['next', '\u25B6']].forEach(([side, glyph]) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = `shipping-debug-arrow shipping-debug-arrow-${side}`;
            btn.setAttribute('aria-label', 'Preview other banner version');
            btn.textContent = glyph;
            btn.addEventListener('click', flip);
            card.appendChild(btn);
        });
    }
};

const SharedComponents = {
    nav() {
        return `
    <nav class="top-nav">
        <div class="nav-container">
            <a href="index.html" class="nav-brand" aria-label="Haus of Toots home">
                <img src="images/hauslogo-nav.svg" alt="" class="nav-brand-house" width="283" height="313" decoding="async">
                <img src="images/nav-wordmark-104.webp" srcset="images/nav-wordmark-104.webp 104w, images/nav-wordmark-208.webp 208w" sizes="104px" alt="Haus of Toots" class="nav-brand-logo" width="520" height="247" decoding="async">
            </a>
            <span class="nav-tagline">Cute, Weird &amp; Wildly Specific Needlepoint Canvases</span>
            <button class="nav-toggle" id="navToggle" aria-label="Toggle navigation menu" aria-expanded="false">
                <span class="nav-toggle-icon"></span>
                <span class="nav-toggle-icon"></span>
                <span class="nav-toggle-icon"></span>
            </button>
            <div class="nav-links" id="navLinks">
                <a href="index.html" class="nav-link">Shop</a>
                <a href="hot-at-lns.html" class="nav-link">@ Your LNS</a>
                <a href="https://haus-of-toots.myshopify.com/pages/ws-account-create" class="nav-link" target="_blank" rel="noopener noreferrer">Wholesale</a>
                <a href="returns.html" class="nav-link">Returns</a>
                <a href="about.html" class="nav-link">About</a>
            </div>
        </div>
    </nav>
    <button id="cartButton" class="nav-cart-peek" aria-label="Open shopping cart">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="9" cy="21" r="1"></circle>
            <circle cx="20" cy="21" r="1"></circle>
            <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"></path>
        </svg>
        <span id="cartCount" class="nav-cart-count">0 items</span>
    </button>`;
    },

    stitchSidebar() {
        return `
    <div class="stitch-sidebar">
        <svg class="stitch-line" aria-hidden="true" focusable="false">
            <defs>
                <linearGradient id="threadGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" style="stop-color:#FFAAB5;stop-opacity:1" />
                    <stop offset="25%" style="stop-color:#FF8B9A;stop-opacity:1" />
                    <stop offset="50%" style="stop-color:#FF6B7A;stop-opacity:1" />
                    <stop offset="75%" style="stop-color:#E85563;stop-opacity:1" />
                    <stop offset="100%" style="stop-color:#D04552;stop-opacity:1" />
                </linearGradient>
            </defs>
            <g class="sidebar-stitches"></g>
        </svg>
    </div>`;
    },

    cursorCanvas() {
        return `<canvas id="cursorCanvas"></canvas>`;
    },

    footer() {
        return `
    <footer class="site-footer">
        <div class="footer-stitch-seam"></div>
        <div class="container">
            <div class="footer-content">
                <div class="footer-social">
                    <a href="index.html" class="footer-shop-button social-link">
                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <circle cx="9" cy="21" r="1"></circle>
                            <circle cx="20" cy="21" r="1"></circle>
                            <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"></path>
                        </svg>
                        <span>Shop NDLPT</span>
                    </a>
                    <a href="https://instagram.com/haus.of.toots" target="_blank" rel="noopener noreferrer" class="social-link">
                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <rect x="2" y="2" width="20" height="20" rx="5" ry="5"></rect>
                            <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"></path>
                            <line x1="17.5" y1="6.5" x2="17.51" y2="6.5"></line>
                        </svg>
                        <span>@haus.of.toots</span>
                    </a>
                    <a href="mailto:jessie@hausoftoots.com" class="social-link">
                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <rect x="2" y="4" width="20" height="16" rx="2" ry="2"></rect>
                            <polyline points="22,6 12,13 2,6"></polyline>
                        </svg>
                        <span>Email Me!</span>
                    </a>
                </div>
                <div class="footer-credits">
                    <p class="made-with">Made with <span class="heart">&hearts;</span></p>
                    <p class="copyright">&copy; ${new Date().getFullYear()} Haus of Toots. Designs and customizations by Jessie Wilke.</p>
                </div>
            </div>
        </div>
    </footer>`;
    },

    // Shopify's automatic U.S. shipping discount includes exactly $150.
    freeShippingCents: 15000,

    updateShippingProgress(total, currency) {
        const meter = document.getElementById('cartShipping');
        const cents = Math.round(total * 100);
        meter.hidden = currency !== 'USD' || !Number.isFinite(cents) || cents <= 0;
        if (meter.hidden) return;

        const remaining = Math.max(0, this.freeShippingCents - cents);
        const amount = (remaining / 100).toLocaleString('en-US', {
            style: 'currency', currency, minimumFractionDigits: remaining % 100 ? 2 : 0
        });
        const message = remaining ? amount + ' more for free U.S. shipping' : 'You’ve unlocked free U.S. shipping!';
        const label = document.getElementById('cartShippingMessage');
        if (label.textContent !== message) label.textContent = message;
        meter.classList.toggle('is-earned', remaining === 0);
        const progress = document.getElementById('cartShippingProgress');
        progress.value = this.freeShippingCents - remaining;
        progress.setAttribute('aria-valuetext', message);
    },

    // Shorten only known labels for display. Keep the original product and
    // variant data in the cart for checkout and previously saved carts.
    cartItemLabels(item) {
        const product = String(item.productTitle || '');
        let title = product;
        let option = String(item.variantInfo || '').trim()
            .replace(/^(?:Title:\s*)?Default Title$/i, '')
            .replace(/^Mesh Size:\s*(\d+) Mesh$/i, '$1 mesh');

        if (product === 'NDLPT Flash Sheet Stickers') {
            title = 'Flash Sheet Stickers';
            option = option.replace(/^Stickers:\s*/i, '')
                .replace(/^Full Set of NDLPT Flash Sheet Stickers$/i, 'Full set')
                .replace(/ Sticker$/i, '');
        } else if (product === 'Flash Sheet Needle Minders') {
            title = 'Flash Sheet Needle Minder';
            option = option.replace(/^Flash Sheet Needle Minders:\s*/i, '');
        } else if (/ Storefront Needlepoint Canvas/i.test(product)) {
            title = product.replace(/ Storefront Needlepoint Canvas( \(non-holiday version\))?$/i, '');
            if (/\(non-holiday version\)$/i.test(product)) option = ['Classic', option].filter(Boolean).join(' · ');
        }
        return { title, option };
    },

    cartItem(item) {
        const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' };
        const escape = value => String(value ?? '').replace(/[&<>"']/g, char => entities[char]);
        const { title, option } = this.cartItemLabels(item);
        const variantId = escape(item.variantId);
        const quantity = Number(item.quantity) || 0;
        const unit = Number(item.price.amount);
        const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: item.price.currencyCode || 'USD' });
        const meta = [option, quantity > 1 && money.format(unit) + ' each'].filter(Boolean).join(' · ');
        const label = escape([title, option].filter(Boolean).join(', '));

        return `
            <div class="cart-item" data-variant-id="${variantId}">
                ${item.productImage
                    ? `<img src="${escape(item.productImage)}" alt="${escape(item.productTitle)}" class="cart-item-image">`
                    : '<div class="cart-item-image" aria-hidden="true"></div>'}
                <div class="cart-item-details">
                    <div class="cart-item-heading">
                        <div class="cart-item-title">${escape(title)}</div>
                        <div class="cart-item-price">${money.format(unit * quantity)}</div>
                    </div>
                    ${meta ? `<div class="cart-item-variant">${escape(meta)}</div>` : ''}
                    <div class="cart-item-controls">
                        <div class="quantity-control">
                            <button type="button" class="quantity-btn quantity-decrease" data-variant-id="${variantId}" aria-label="Decrease quantity of ${label}">−</button>
                            <span class="quantity-value">${quantity}</span>
                            <button type="button" class="quantity-btn quantity-increase" data-variant-id="${variantId}" aria-label="Increase quantity of ${label}">+</button>
                        </div>
                        <button type="button" class="remove-item-btn" data-variant-id="${variantId}" aria-label="Remove ${label}" title="Remove item">
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                                <path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7"/>
                            </svg>
                        </button>
                    </div>
                </div>
                <p class="cart-item-stock-status" data-variant-id="${variantId}" aria-live="polite"></p>
            </div>`;
    },

    renderCartItems(items) {
        const body = document.getElementById('cartBody');
        if (!body) return;
        // The remove button already empties a single line, even with multiple copies.
        document.getElementById('clearCartBtn').hidden = items.length < 2;
        body.innerHTML = items.length
            ? `<div class="cart-items">${items.map(item => this.cartItem(item)).join('')}</div>`
            : `<div class="cart-empty">
                    <p>Your cart is empty</p>
                    <p class="cart-empty-subtitle">Add some beautiful designs to get started!</p>
                </div>`;
    },

    cartDrawer() {
        return `
    <div id="cartDrawer" class="cart-drawer">
        <div class="cart-drawer-overlay"></div>
        <div class="cart-drawer-content">
            <div class="cart-header">
                <h2>Your Cart</h2>
                <button type="button" id="clearCartBtn" class="clear-cart-btn" hidden>Clear cart</button>
                <button id="closeCart" class="close-cart" aria-label="Close cart">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <line x1="18" y1="6" x2="6" y2="18"></line>
                        <line x1="6" y1="6" x2="18" y2="18"></line>
                    </svg>
                </button>
            </div>
            <div class="cart-body" id="cartBody">
                <div class="cart-empty">
                    <p>Your cart is empty</p>
                    <p class="cart-empty-subtitle">Add some beautiful designs to get started!</p>
                </div>
            </div>
            <div class="cart-footer" id="cartFooter" style="display: none;">
                <div class="cart-shipping" id="cartShipping" hidden>
                    <div class="cart-shipping-label">
                        <svg width="22" height="19" viewBox="0 0 26 22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">
                            <path d="M3 16H1V3h15v13H9m7-10h5l4 6v4h-2m-6 0h-2m5-10v6h5"/>
                            <circle cx="6" cy="16" r="2.7"/><circle cx="20" cy="16" r="2.7"/>
                            <path class="cart-shipping-check" d="m5 9 2.5 2.5L12 7"/>
                        </svg>
                        <span id="cartShippingMessage" role="status" aria-atomic="true"></span>
                    </div>
                    <progress id="cartShippingProgress" aria-label="Free U.S. shipping" value="0" max="${this.freeShippingCents}"></progress>
                </div>
                <div class="cart-total">
                    <span>Total:</span>
                    <span id="cartTotal" class="cart-total-amount">$0.00</span>
                </div>${ShippingNotice.cartNote()}
                <button type="button" id="checkoutBtn" class="checkout-btn">
                    <span>Proceed to Checkout</span>
                    <svg class="needle-icon" width="20" height="20" viewBox="0 0 24 24">
                        <line x1="4" y1="12" x2="20" y2="12" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
                        <circle cx="2" cy="12" r="2" fill="currentColor"/>
                    </svg>
                </button>
            </div>
        </div>
    </div>`;
    },

    /**
     * Inject all shared components into placeholder elements.
     * Runs automatically when this script executes. Load with `defer` so the
     * whole document (including the footer placeholders) is parsed first.
     *
     * Expected placeholders:
     *   <div id="shared-nav"></div>
     *   <div id="shared-stitch-sidebar"></div>
     *   <div id="shared-cursor-canvas"></div>
     *   <div id="shared-footer"></div>
     *   <div id="shared-cart-drawer"></div>
     */
    injectAll() {
        const mappings = {
            'shared-nav': this.nav(),
            'shared-stitch-sidebar': this.stitchSidebar(),
            'shared-cursor-canvas': this.cursorCanvas(),
            'shared-footer': this.footer(),
            'shared-cart-drawer': this.cartDrawer()
        };

        Object.entries(mappings).forEach(([id, html]) => {
            const el = document.getElementById(id);
            if (el) {
                el.outerHTML = html;
            }
        });

        // The homepage has its own headline. Reuse the shipping offer beside the logo.
        const offer = document.querySelector('.home-free-shipping');
        const tagline = document.querySelector('.nav-tagline');
        if (offer && tagline) {
            tagline.className = 'nav-shipping';
            tagline.textContent = offer.textContent;
        }
    }
};

// Both cart drawers and Buy it now share one checkout at a time. Lock before
// checking inventory and stay locked until navigation or a failed attempt.
const StoreCheckout = {
    pending: null,

    bindCart(refreshInventory, openCart) {
        const button = document.getElementById('checkoutBtn');
        button?.addEventListener('click', () => this.start(button, async () => {
            const items = cartManager.getItems().map(({ variantId, quantity, productTitle }) =>
                ({ variantId, quantity, productTitle }));
            if (!items.length) {
                alert('Your cart is empty!');
                return;
            }

            const inventory = await refreshInventory({ forceRefresh: true });
            const current = cartManager.getItems();
            if (items.length !== current.length || items.some((item, i) =>
                item.variantId !== current[i].variantId || item.quantity !== current[i].quantity)) {
                alert('Your cart changed. Please review it and try again.');
                return;
            }

            const issues = [];
            for (const item of items) {
                const limit = getVariantInventoryLimit(inventory[item.variantId]);
                if (limit === 0) {
                    issues.push(`${item.productTitle} is no longer available.`);
                } else if (limit !== null && item.quantity > limit) {
                    issues.push(`${item.productTitle} only has ${limit} available right now.`);
                }
            }
            if (issues.length) {
                openCart();
                alert(issues.join('\n'));
                return;
            }

            return items.map(({ variantId, quantity }) => ({ variantId, quantity }));
        }));
    },

    async start(button, prepareItems, canRetry = () => true) {
        if (this.pending || button.disabled) return;
        const original = button.innerHTML;
        this.pending = button;
        button.disabled = true;
        button.textContent = 'Heading to checkout…';

        const reset = () => {
            this.pending = null;
            button.innerHTML = original;
            button.disabled = !canRetry();
        };

        try {
            const items = await prepareItems();
            if (!items?.length || !button.isConnected) {
                reset();
                return;
            }

            const checkout = await shopifyClient.createCheckout(items);
            if (!checkout.webUrl) throw new Error('Missing checkout URL');
            window.location.href = checkout.webUrl;
            // Back can restore this exact DOM, including the disabled button.
            window.addEventListener('pageshow', function onReturn(event) {
                if (!event.persisted) return;
                window.removeEventListener('pageshow', onReturn);
                reset();
            });
        } catch (error) {
            reset();
            console.error('Checkout error:', error);
            alert('Sorry, there was an error starting checkout. Please try again.');
        }
    }
};

// Auto-inject when the script runs (deferred: after parse, before DOMContentLoaded)
SharedComponents.injectAll();
ShippingNotice.applyHomepage();

// Carry the body canvas grid through the footer as page height changes.
// The stitch row itself stays anchored to the footer edge in CSS.
const stitchFooter = document.querySelector('.site-footer');
if (stitchFooter) {
    const alignFooterStitches = () => {
        const tileHeight = 500;
        const footerY = stitchFooter.getBoundingClientRect().top + window.scrollY;
        const tileY = ((footerY % tileHeight) + tileHeight) % tileHeight;
        stitchFooter.style.setProperty('--footer-canvas-offset', `${-tileY}px`);
    };
    alignFooterStitches();
    const footerCanvasObserver = new ResizeObserver(alignFooterStitches);
    footerCanvasObserver.observe(document.body);
    footerCanvasObserver.observe(stitchFooter);
    window.addEventListener('resize', alignFooterStitches);
}

/**
 * Masonry layout helper.
 * Distributes children of `grid` into N flex columns using a shortest-column-first
 * algorithm, with an incomplete final row filling from left to right.
 */
window.applyMasonry = function applyMasonry(grid) {
    if (!grid) return;
    // Paired collections use CSS rows so matching editions stay side by side.
    if (grid.dataset.productLayout === 'pairs') return;
    // Hold the grid's height while it is rebuilt; collapsing it for even one
    // layout clamps the page's scroll position back toward the top.
    grid.style.minHeight = `${grid.offsetHeight}px`;
    const cards = Array.from(grid.children).filter(c => !c.classList.contains('masonry-column'));
    // Flatten any prior column wrappers (preserve original order)
    grid.querySelectorAll(':scope > .masonry-column').forEach(col => {
        Array.from(col.children).forEach(child => cards.push(child));
        col.remove();
    });
    if (cards.length === 0) {
        grid.style.minHeight = '';
        return;
    }

    // Tag with original order so re-runs (e.g. after images load) keep the sort.
    cards.forEach((card, i) => {
        if (card.dataset.masonryOrder === undefined || card.dataset.masonryOrder === '') {
            card.dataset.masonryOrder = String(i);
        }
    });
    cards.sort((a, b) => Number(a.dataset.masonryOrder) - Number(b.dataset.masonryOrder));

    const w = grid.offsetWidth;
    let cols;
    if (w < 600) cols = 1;
    else if (w < 900) cols = 2;
    else if (w < 1100) cols = 3;
    else cols = 4;
    cols = Math.min(cols, cards.length);

    grid.innerHTML = '';
    const colDivs = [];
    for (let i = 0; i < cols; i++) {
        const c = document.createElement('div');
        c.className = 'masonry-column';
        grid.appendChild(c);
        colDivs.push(c);
    }

    const finalRowStart = cards.length - (cards.length % cols);
    cards.forEach((card, index) => {
        // Keep the trailing cards together on the left while retaining each
        // column's natural heights and the same gap between stacked cards.
        if (index >= finalRowStart) {
            colDivs[index - finalRowStart].appendChild(card);
            return;
        }
        let shortest = colDivs[0];
        for (const c of colDivs) {
            if (c.offsetHeight < shortest.offsetHeight) shortest = c;
        }
        shortest.appendChild(card);
    });
    grid.style.minHeight = '';

    // Re-balance once images settle, since card heights aren't final until then.
    const imgs = grid.querySelectorAll('img');
    let pending = 0;
    imgs.forEach(img => {
        if (img.complete) return;
        pending++;
        const done = () => {
            pending--;
            if (pending === 0) window.applyMasonry(grid);
        };
        img.addEventListener('load', done, { once: true });
        img.addEventListener('error', done, { once: true });
    });
};

let __masonryResizeTimer;
let __masonryWidth = window.innerWidth;
window.addEventListener('resize', () => {
    // Mobile browsers fire resize as the URL bar shows and hides while scrolling;
    // only a width change can alter the column layout.
    if (window.innerWidth === __masonryWidth) return;
    __masonryWidth = window.innerWidth;
    clearTimeout(__masonryResizeTimer);
    __masonryResizeTimer = setTimeout(() => {
        document.querySelectorAll('.products-grid').forEach(g => window.applyMasonry(g));
    }, 150);
});
