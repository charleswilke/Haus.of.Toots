// Standalone product pages reuse the same cart, variant and stock controls as quick view.
class ProductPage extends ShopApp {
    async init() {
        this.setupCartListeners();
        this.setupDialogAccessibility();
        this.setupLightboxListeners();
        this.updateCartUI();
        document.querySelector('.canvas-share').addEventListener('click', () => this.share());

        try {
            const product = await shopifyClient.getProductByHandle(document.body.dataset.productHandle, { forceRefresh: true });
            const requested = new URLSearchParams(location.search);
            const variants = product?.variants?.edges.map(edge => edge.node) || [];
            if (!variants.length) throw new Error('Product unavailable');
            const stickers = this.isStickerProduct(product) && variants.length > 1;
            const match = !stickers && variants.find(variant =>
                this.getVariantMeshSizes(variant).includes(requested.get('mesh')) ||
                variant.id.split('/').pop() === requested.get('variant'));
            const selected = match || this.getDefaultVariant(product);

            this.activeModalProductId = product.id;
            this.setupPhotos(product, variants);
            this.selectProductVariant(product, selected?.id, { initial: !match });
            if (stickers) this.addStickerThumbnails(variants);
            this.addOfferData(product, variants);
            this.loadNeighborPrices();
        } catch (error) {
            console.error('Unable to load item', error);
            document.querySelector('.canvas-error').hidden = false;
        } finally {
            document.querySelector('.canvas-loading').hidden = true;
        }
    }

    // Prices and availability come from this visit's Shopify response.
    addOfferData(product, variants) {
        const schema = document.querySelector('script[type="application/ld+json"]');
        const data = JSON.parse(schema.textContent);
        data.offers = variants.filter(variant => variant.priceV2).map(variant => {
            const status = !variant.availableForSale ? 'OutOfStock' : this.isVariantPreorder(variant) ? 'PreOrder' : 'InStock';
            return {
                '@type': 'Offer',
                name: variant.title,
                url: data.url + this.productOptionQuery(product, variant),
                price: variant.priceV2.amount,
                priceCurrency: variant.priceV2.currencyCode,
                availability: 'https://schema.org/' + status
            };
        });
        schema.textContent = JSON.stringify(data);
    }

    renderProductPriceDisplay(product, variant) {
        if (!variant) return `<div class="canvas-price">${this.formatPriceRange(product)}</div>`;
        const availability = this.renderStockStatus(variant) ||
            '<span class="canvas-available">In stock</span>';
        return `<div class="canvas-price">${this.formatVariantPrice(variant)} ${availability}</div>`;
    }

    selectProductVariant(product, id, { initial = false } = {}) {
        super.selectProductVariant(product, id, { syncGallery: false });
        const selected = product.variants.edges.find(edge => edge.node.id === id)?.node;
        const url = new URL(location.href);
        url.searchParams.delete('mesh');
        url.searchParams.delete('variant');
        if (!initial) {
            const option = new URLSearchParams(this.productOptionQuery(product, selected));
            option.forEach((value, key) => url.searchParams.set(key, value));
        }
        history.replaceState(null, '', url);
        this.showPhoto(initial ? 0 : this.getVariantGalleryImageIndex(product, selected));
    }

    // On small screens the gallery scrolls out of view above the steppers.
    addStickerThumbnails(variants) {
        for (const row of document.querySelectorAll('.product-detail-price-row-sticker')) {
            const photo = variants.find(variant => variant.id === row.dataset.variantId)?.image;
            if (!photo) continue;
            const image = new Image();
            image.src = this.photoUrl(photo, 200);
            image.alt = '';
            image.className = 'sticker-photo';
            row.prepend(image);
        }
    }

    // Previewing a sticker must never re-render its quantity steppers.
    previewProductGalleryImage(product, index, options) {
        super.previewProductGalleryImage(product, index, { ...options, scroll: false });
        this.showPhoto(index);
    }

    setupPhotos(product, variants) {
        this.photos = this.getProductGalleryImages(product);
        const variantForPhoto = photo => {
            const matches = variants.filter(option => this.sameProductImage(option.image, photo));
            return matches.length === 1 ? matches[0] : null;
        };
        const strip = document.querySelector('.canvas-thumbnails');
        this.labels = this.photos.map((photo, index) => {
            const variant = variantForPhoto(photo);
            return photo.altText || (variant ? product.title + ', ' + variant.title : product.title + ', photo ' + (index + 1));
        });
        if (this.photos.length > 1) this.photos.forEach((photo, index) => {
            const button = document.createElement('button');
            button.type = 'button';
            const image = new Image();
            image.src = this.photoUrl(photo, 200);
            image.alt = this.labels[index];
            button.append(image);
            button.addEventListener('click', () => {
                const variant = variantForPhoto(photo);
                if (this.isStickerProduct(product)) this.previewProductGalleryImage(product, index);
                else if (variant && variant.id !== this.selectedProductVariantId) this.selectProductVariant(product, variant.id);
                else this.showPhoto(index);
            });
            strip.append(button);
        });
        const zoom = document.querySelector('.canvas-zoom');
        zoom.disabled = !this.photos.length;
        zoom.addEventListener('click', () => {
            this.openLightbox(this.photos.map(photo => this.photoUrl(photo, 2400)), this.photoIndex, this.labels);
        });
    }

    photoUrl(photo, width) {
        const url = new URL(photo.url);
        url.searchParams.set('width', width);
        return url.href;
    }

    showPhoto(index) {
        const photo = this.photos[index];
        if (!photo) return;
        this.photoIndex = index;
        const hero = document.getElementById('canvasPhoto');
        hero.src = this.photoUrl(photo, 1400);
        hero.alt = this.labels[index];
        hero.width = photo.width || 1400;
        hero.height = photo.height || 1000;
        if (photo.width && photo.height) {
            document.querySelector('.canvas-zoom').style.setProperty('--current-ratio', photo.width / photo.height);
        }
        document.querySelectorAll('.canvas-thumbnails button').forEach((button, position) => {
            button.setAttribute('aria-pressed', String(position === index));
            if (position === index) this.revealGalleryControl(button);
        });
    }

    async share() {
        const status = document.querySelector('.canvas-share-status');
        const link = new URL(location.pathname, location.origin);
        const params = new URLSearchParams(location.search);
        for (const key of ['mesh', 'variant']) {
            if (params.has(key)) link.searchParams.set(key, params.get(key));
        }
        const url = link.href;
        try {
            if (navigator.share) {
                await navigator.share({ title: document.title, url });
                return;
            }
            await navigator.clipboard.writeText(url);
            status.textContent = 'Link copied!';
            clearTimeout(this.shareTimer);
            this.shareTimer = setTimeout(() => { status.textContent = ''; }, 2500);
        } catch (error) {
            if (error.name !== 'AbortError') window.prompt('Copy this product link', url);
        }
    }

    async loadNeighborPrices() {
        const links = document.querySelectorAll('[data-neighbor]');
        if (!links.length) return;
        try {
            const products = await shopifyClient.getRelatedPrices(Array.from(links, link => link.dataset.neighbor));
            for (const link of links) {
                const item = products.find(product => product.id === link.dataset.neighbor);
                if (!item) {
                    link.remove();
                    continue;
                }
                const { minVariantPrice: min, maxVariantPrice: max } = item.priceRange;
                const prefix = Number(min.amount) < Number(max.amount) ? 'From ' : '';
                link.querySelector('span').textContent = item.availableForSale
                    ? prefix + this.formatCompactPrice(min.amount, min.currencyCode) : 'Out of stock';
            }
        } catch (error) {
            console.warn('Related item prices unavailable', error);
        }
    }
}

if (document.body.dataset.productHandle) new ProductPage();
