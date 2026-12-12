import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

// Both cart controllers render the same markup from stored cart data.
const source = readFileSync(new URL('../shared-components.js', import.meta.url), 'utf8');
const component = source.slice(source.indexOf('const SharedComponents ='), source.indexOf('const StoreCheckout ='));
const cart = new Function(component + '\nreturn SharedComponents;')();

const hostileItem = {
    variantId: 'gid://shopify/ProductVariant/1" data-injected="yes',
    productTitle: 'Tootsie\'s "Big" Canvas <script>alert(1)</script>',
    productImage: 'https://cdn.shopify.com/a.webp" onerror="alert(1)',
    variantInfo: '13 Mesh',
    quantity: '2"><b>',
    price: { amount: '95.00', currencyCode: 'USD' }
};

test('cart item markup escapes stored values', () => {
    const html = cart.cartItem(hostileItem);

    assert.doesNotMatch(html, /data-injected="yes"/);
    assert.doesNotMatch(html, /onerror="alert/);
    assert.doesNotMatch(html, /<script>/);
    assert.doesNotMatch(html, /<b>/);

    assert.match(html, /alt="Tootsie&#039;s &quot;Big&quot; Canvas &lt;script&gt;/);
    assert.match(html, /src="https:\/\/cdn\.shopify\.com\/a\.webp&quot; onerror=&quot;alert\(1\)"/);
    assert.match(html, /data-variant-id="gid:\/\/shopify\/ProductVariant\/1&quot; data-injected=&quot;yes"/);
    assert.match(html, /<span class="quantity-value">0<\/span>/);
});

test('cart item shows the line total and preserves unit price, thumbnail and quantity', () => {
    const html = cart.cartItem({
        variantId: 'gid://shopify/ProductVariant/44750460813346',
        productTitle: 'Costco Storefront Needlepoint Canvas',
        productImage: 'https://cdn.shopify.com/s/files/1/costco.webp?v=1&width=200',
        variantInfo: '18 Mesh',
        quantity: 3,
        price: { amount: '95.00', currencyCode: 'USD' }
    });

    assert.match(html, /<div class="cart-item" data-variant-id="gid:\/\/shopify\/ProductVariant\/44750460813346">/);
    assert.match(html, /src="https:\/\/cdn\.shopify\.com\/s\/files\/1\/costco\.webp\?v=1&amp;width=200"/);
    assert.match(html, /alt="Costco Storefront Needlepoint Canvas"/);
    assert.match(html, /<span class="quantity-value">3<\/span>/);
    assert.match(html, /18 Mesh · \$95\.00 each/);
    assert.match(html, /class="cart-item-price">\$285\.00</);
    assert.match(html, /aria-label="Remove Costco, 18 Mesh"/);
});

test('compact labels preserve edition, mesh, option and unfamiliar variants', () => {
    const labels = (productTitle, variantInfo) => cart.cartItemLabels({ productTitle, variantInfo });
    assert.deepEqual(labels('Costco Storefront Needlepoint Canvas (non-holiday version)', 'Mesh Size: 13 Mesh'),
        { title: 'Costco', option: 'Classic · 13 mesh' });
    assert.deepEqual(labels('Costco Holiday Storefront Needlepoint Canvas', 'Mesh Size: 18 Mesh'),
        { title: 'Costco Holiday', option: '18 mesh' });
    assert.equal(labels('Flash Sheet Needle Minders', 'Flash Sheet Needle Minders: Frog It').option, 'Frog It');
    assert.equal(labels('NDLPT Flash Sheet Stickers', 'Stickers: Thread Chicken Sticker').option, 'Thread Chicken');
    assert.equal(labels('Serving BUSY', 'Title: Default Title').option, '');
    assert.equal(labels('New Design', 'Color: Blue, Size: Small').option, 'Color: Blue, Size: Small');
});
