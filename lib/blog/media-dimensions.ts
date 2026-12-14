// Recommended sizes for blog media, derived from how the site renders them, not from a
// generic guess (authoritative-values rule). Every number below cites the class or constant
// it comes from; change the rendering and change this file in the same commit.
//
// Sources, read 2026-12-13:
//
//  Hero       components/blog/BlogPostWrapper.tsx
//             <div className="max-w-4xl mx-auto"> <img className="w-full rounded-xl object-cover max-h-[28rem]">
//             Tailwind max-w-4xl = 56rem = 896 px; max-h-[28rem] = 448 px. The hero shows at up to
//             896 by 448 (2:1) and object-cover crops anything taller than 2:1.
//
//  Featured   components/blog/FeaturedPost.tsx (used on /blog and /blog/legacy)
//  card       <img className="w-full h-56 object-cover">: h-56 = 14rem = 224 px tall. The card sits in
//             `grid lg:grid-cols-2 gap-8` inside .container-max (max-w-7xl = 1280 px) with
//             .section-padding (lg:px-8 = 32 px a side), so at its widest it is
//             (1280 - 64 - 32) / 2 = 592 px wide: about 2.6:1.
//
//  Grid card  components/blog/BlogGrid.tsx <img className="w-full h-44 object-cover"> (176 px tall) is
//             not imported anywhere as of this date; the live listing's category grid
//             (components/blog/BlogCategoryFilter.tsx) shows no image. Listed for completeness.
//
//  Social     app/api/og/route.tsx: ImageResponse { width: 1200, height: 630 } (1.9:1). A post with a
//  card       featured image uses that image as its Open Graph card instead (app/blog/[...slug]/page.tsx
//             generateMetadata), so social networks crop it to about 1.9:1 themselves.
//
//  Inline     lib/mdx/registry.tsx img: <img className="my-6 rounded-xl">, no width or height class, so
//  photo      an inline photo fills the prose column at its natural ratio with no crop. The column is
//             the viewport minus the blog layout's px-4 (app/blog/layout.tsx, 32 px in all): there is
//             no max-width on BlogPostWrapper's <main> (confirmed on the live post HTML).
//
//  Carousel   components/ui/PhotoCarousel.tsx: frame `aspect-[16/10]`, <Image fill className="object-contain"
//             sizes="(max-width: 768px) 100vw, 768px">. A 16:10 photo fills the frame, other ratios are
//             letterboxed, and next/image serves at most 768 px wide (1536 px on a 2x screen).

export const HERO = { maxWidth: 896, maxHeight: 448, ratio: 2 } as const
export const FEATURED_CARD = { maxWidth: 592, height: 224 } as const
export const OG_CARD = { width: 1200, height: 630 } as const
export const CAROUSEL = { ratio: 16 / 10, servedWidth: 768 } as const

/** Recommended upload size for the featured image (hero plus social card). */
export const FEATURED_IMAGE_RECOMMENDATION = {
  width: 1600,
  height: 900,
  /** Shown in the editor next to "Featured image". */
  hint:
    'Recommended 1600 by 900 px (16:9), or 1200 by 630 px for a perfect social card. ' +
    'The hero shows at most 896 by 448 px and crops to 2:1, so keep the subject near the middle; ' +
    'featured cards crop tighter, to about 2.6:1 (592 by 224 px).',
} as const

/** Shown in the editor next to "Insert photo". */
export const INLINE_IMAGE_HINT =
  'Inline photos show at the full column width with no crop, any ratio. ' +
  'Use at least 1600 px wide so they stay sharp on a laptop.'

/** Shown in the editor next to "Insert carousel". */
export const CAROUSEL_IMAGE_HINT =
  'The carousel frame is 16:10 and letterboxes other ratios; it serves images at most 768 px wide ' +
  '(1536 px on a 2x screen), so 1600 by 1000 px is ideal.'

/**
 * Ratio below which the 2:1 hero and 1.9:1 social card cut away too much height. A 3:2
 * camera file (1.5) passes: it loses a quarter of its height in the hero, which is normal
 * for a photo. 4:3 (1.33) and anything squarer is flagged.
 */
const TOO_TALL_RATIO = 1.45
/** Ratio above which the hero and social card crop the sides noticeably. */
const TOO_WIDE_RATIO = 2.6

function ratioLabel(ratio: number): string {
  return `${(Math.round(ratio * 10) / 10).toString()}:1`
}

/**
 * A gentle note when the chosen featured image is far from the recommendation. Returns null
 * when the image is fine or when a dimension is unknown (older photo records may lack them).
 * This is advice, never a block: the save still goes through.
 */
export function assessFeaturedImage(dims: { width?: number | null; height?: number | null } | null | undefined): string | null {
  const width = dims?.width
  const height = dims?.height
  if (!width || !height || width <= 0 || height <= 0) return null

  const ratio = width / height
  const size = `${width} by ${height} px`

  if (width < HERO.maxWidth || height < HERO.maxHeight) {
    return `This image is ${size}, smaller than the hero (${HERO.maxWidth} by ${HERO.maxHeight} px), so it will be scaled up and may look soft.`
  }
  if (ratio < TOO_TALL_RATIO) {
    return `This image is ${size} (about ${ratioLabel(ratio)}). The hero crops to 2:1 and the social card to 1.9:1, so most of its height will be cut. A wider image, about 16:9 or 1200 by 630 px, fits better.`
  }
  if (ratio > TOO_WIDE_RATIO) {
    return `This image is ${size} (about ${ratioLabel(ratio)}), wider than the hero (2:1) and the social card (1.9:1), so the sides will be cropped.`
  }
  return null
}
