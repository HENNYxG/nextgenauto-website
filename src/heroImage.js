// Home page hero photo. Shared by the <picture> in main.jsx, the preload in
// index.html and scripts/generate-static-seo.mjs, so the three cannot drift
// apart (a mismatch makes the browser discard the preload and download a
// second copy, or keeps preloading the photo on routes that never show it).

// The original JPG stays as the fallback and as the social-sharing image.
export const heroJpg = '/assets/hero-aruba-DGl7Lcx5.jpg'
export const heroJpgSrcSet = `/assets/hero-aruba-828.jpg 828w, /assets/hero-aruba-1280.jpg 1280w, ${heroJpg} 1920w`

// Phones (portrait) only ever show the middle of the wide photo: the hero box
// is taller than it is wide, so object-cover crops the sides away. The
// portrait files are that centre square, so phones stop downloading the sides
// they never see. The box is about 2.2 times as tall as the screen is wide,
// and the square is drawn that wide.
export const heroPortraitMedia = '(orientation: portrait)'
export const heroPortraitSrcSet = '/assets/hero-aruba-portrait-640.webp 640w, /assets/hero-aruba-portrait-960.webp 960w, /assets/hero-aruba-portrait-1280.webp 1280w'
export const heroPortraitSizes = '220vw'

// Desktops and landscape tablets get the full wide photo, as WebP.
export const heroLandscapeMedia = '(orientation: landscape)'
export const heroLandscapeSrcSet = '/assets/hero-aruba-828.webp 828w, /assets/hero-aruba-1280.webp 1280w, /assets/hero-aruba-1920.webp 1920w'
export const heroLandscapeSizes = '100vw'

// Must match index.html exactly; test/heroImage.test.mjs checks it.
export const heroPreloadHtml = [
  `<link rel="preload" as="image" type="image/webp" media="${heroPortraitMedia}" href="/assets/hero-aruba-portrait-1280.webp" imagesrcset="${heroPortraitSrcSet}" imagesizes="${heroPortraitSizes}" fetchpriority="high" />`,
  `<link rel="preload" as="image" type="image/webp" media="${heroLandscapeMedia}" href="/assets/hero-aruba-1920.webp" imagesrcset="${heroLandscapeSrcSet}" imagesizes="${heroLandscapeSizes}" fetchpriority="high" />`,
].join('\n    ')
