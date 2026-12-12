# Haus of Toots 🧵

Custom Needlepoint Canvases, Made Just for You

## About

A charming, interactive website for Jessie Wilke's custom needlepoint canvas designs. Features delightful animations including scroll-stitching effects, needle hover states, cursor trails, and an animated winking house logo.

## Features

✨ **Interactive Animations**
- Scroll-stitch sidebar that follows your scrolling
- Needle hover effects on buttons and links
- Cursor trail with stitching effect
- Animated logo with winking eye and smoke puffs
- Embroidery hoop gallery carousel

🎨 **Design Elements**
- Custom SVG house logo based on brand identity
- Coral and cream color palette inspired by brand
- Cross-stitch pattern backgrounds
- Stitched borders and decorative elements

♿ **Accessibility**
- Semantic HTML structure
- ARIA labels for interactive elements
- Keyboard navigation support
- Respects `prefers-reduced-motion` preference
- Skip-to-content link

📱 **Responsive Design**
- Mobile-first approach
- Optimized for all screen sizes
- Touch-friendly interactive elements

## Local Development

Run the tests and build the storefront with Node.js 20 or newer.

```bash
npm ci
npm test
npm run build
```

Preview the generated `dist/` directory with clean URLs and the redirects and rewrites in `vercel.json`. Opening the source HTML directly skips product pages and asset versioning. A static preview uses the real Shopify catalog and checkout. Serverless routes under `api/` need a Vercel environment.

### Product pages

Each build reads the published Shopify catalog, renders product pages through `tools/product-page.html`, and generates the sitemap and grid links together. A failed or empty catalog read stops the build. Tests use offline fixtures.

- Publish new products in Shopify and rebuild to create their URLs. Until then, the live grid still supports quick view. Rebuild after changing descriptions, featured photos or collections. Prices and purchasing options load from Shopify on each product page visit.
- `tools/product-pages.mjs` assigns the collection path and short slug. Accessories take priority over Flash for cross-listed designs. Unassigned items use `/products/`. If a handle or primary collection changes, keep the old slug or add a permanent redirect in `vercel.json`.
- The picker uses explicit design dimensions in Shopify descriptions. Overall canvas sizes belong in the details section. The shop-confirmed correction for Serving MIND YOUR BUSINESS lives in `shop-app.js` and `tools/product-pages.mjs` until the Shopify listing is corrected.

## Customization

### Colors

The color palette is defined in CSS variables in `styles.css`:

```css
--coral-primary: #FF6B7A;
--coral-light: #FF8497;
--coral-dark: #E85563;
--teal-contrast: #1F6F78;  /* Deep teal (true complement to coral) */
--sage-soft: #3B6F5E;      /* Muted green (softer, earthy) */
--plum-berry: #6E3F63;     /* Berry/plum (harmonious, cozy) */
--cocoa-warm: #5A4036;     /* Warm cocoa (elevated neutral) */
--slate-ink: #2E3A46;      /* Ink slate (modern neutral with cool bias) */

/* Swap this ONE line to change the accent used for contrast headings/emphasis */
--accent-heading: var(--teal-contrast);
--cream: #FAF8F5;
--linen: #F5F1EC;
```

Gallery page buttons use:
```css
--btn-accent: #FF836F;  /* Peachy coral for gallery buttons */
--btn-dark: #E86F5D;    /* Hover state */
```

Additional color palette (Analogous scheme):
```css
#FFB7C2  /* Light pink */
#FF8497  /* Medium pink */
#D97EAE  /* Medium purple-pink */
#F74560  /* Vibrant red-pink */
#F06F51  /* Orange-red */
#1F6F78  /* Deep teal (true complement to coral) */
#3B6F5E  /* Muted sage (soft complementary) */
#6E3F63  /* Berry/plum (harmonious) */
#5A4036  /* Warm cocoa (neutral) */
#2E3A46  /* Ink slate (neutral) */
```

## Browser Support

- Chrome/Edge (latest)
- Firefox (latest)
- Safari (latest)
- Mobile browsers

## Performance

- Pure HTML/CSS/JavaScript (no frameworks)
- Lightweight (~50KB total)
- Optimized animations with `requestAnimationFrame`
- Respects user preferences for reduced motion

## Credits

**Design & Development:** Built with love for Jessie Wilke  
**Brand Identity:** Haus of Toots  
**Instagram:** [@haus.of.toots](https://instagram.com/haus.of.toots)

---

Made with ♥ and lots of X's

