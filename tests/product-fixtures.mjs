// Deliberately small, offline Storefront responses for the static build.
export function listing(handle, title, collections, description = '') {
    return {
        id: 'gid://shopify/Product/' + handle, handle, title, description,
        collections: { nodes: collections.map(handle => ({ handle })) },
        featuredImage: { url: 'https://cdn.shopify.com/' + handle + '.jpg?v=1', width: 1400, height: 1000 }
    };
}

export const fixtures = [
    listing('costco-holiday-storefront-needlepoint-canvas', 'Costco Holiday Storefront Needlepoint Canvas',
        ['village-expansion-series'], 'Holiday. Details: The Design is 111 stitches wide x 62 stitches high Design dimensions on 13 mesh are 8.5"w x 4.7"h. Overall canvas size is 12"w x 9"h Design dimensions on 18 mesh are 6.1"w x 3.4"h. Overall canvas size is 10"w x 8"h'),
    listing('costco-storefront-needlepoint-canvas-non-holiday-version', 'Costco Storefront Needlepoint Canvas (non-holiday version)', ['village-expansion-series']),
    listing('serving-mind-your-business', 'Serving MIND YOUR BUSINESS', ['main-stage-collection'],
        'Serving MIND YOUR BUSINESS... The side-eye. $5 from every canvas sold goes to charity. Details: The design is 8x8" on 13 mesh and the overall canvas size is 8x8"'),
    listing('thread-licker-18mesh-copy', 'Thread Chicken', ['ndlpt-flash-sheet-collection']),
    listing('frog-it-18mesh-copy', 'Thread Licker', ['ndlpt-flash-sheet-collection']),
    listing('flash-sheet-needle-minders', 'Flash Sheet Needle Minders', ['ndlpt-flash-sheet-collection', 'accessories']),
    listing('ndlpt-flash-sheet-stickers', 'NDLPT Flash Sheet Stickers', ['accessories', 'ndlpt-flash-sheet-collection']),
    listing('new-design', 'New design', [])
];
