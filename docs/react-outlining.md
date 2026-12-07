# React outlining on `/c/[id]`

## Finding
A prerendered `/c/[id]` page contains the full configuration panel, yet a direct load often shows `ConfigPanelSkeleton` for about 300 ms first. ISR works: the response is the prerender (`x-nextjs-prerender: 1`).

## Cause
React DOM (Fizz) **outlines** a completed Suspense boundary when both of these are true:
- it's larger than 500 B
- the whole shell (content after the boundary included) plus the boundary exceed `progressiveChunkSize` (12,800 B of uncompressed HTML)

When it outlines, the fallback is written in place, and the content follows in a hidden `<div hidden id="S:n">` that an inline `$RC` script swaps in. If the browser paints a frame before `$RC` runs (`$RT` is set), React's batched reveal waits until `$RT + 300ms`.

It's a race inside the browser, not a bandwidth problem. Both the first frame and the scripts become possible as soon as the stylesheet loads, and the parser has to get through the hidden segment between React's `$RT` script and `$RC`. It flashes on localhost too, and a bigger boundary flashes more often.

## Measurements (seeded sample page)
- **Shell:** about 9.9 KB. The panel is 41 KB, and the whole document is 51.9 KB uncompressed (6.6 KB gzipped).
- **Flashes:** `next start` on localhost, unthrottled, sets of 12 direct loads. 5, 11, 12 and 12 of 12 painted the skeleton first, and the panel appeared 276–312 ms later.

## Status and decision
- **Next.js team:** confirmed intended behaviour. Next.js only sets `progressiveChunkSize` (to 1 MB) for server-inserted HTML; there's no option for page renders. They're passing on two gaps: visibility of outlining, and tuning.
- **Our decision:** accept it. Don't add Suspense boundaries just to trigger outlining, and keep static, above-the-fold content out of boundaries.
- **Budget starting point (answered on the issue):** the budget starts from the whole shell, including content after the boundary (770 B on our page). The 9.9 KB shell figure already includes it.

## Links
- Issue: https://github.com/vercel/next.js/issues/102629
- Reply with measurements: https://github.com/vercel/next.js/issues/102629#issuecomment-7336076760
- Minimal repro: https://github.com/charshin/large-boundary-outline (`pnpm build && pnpm start`, then `pnpm measure`)
- Measured commit: https://github.com/charshin/configurable-map-app/tree/9804cc2ddfefe1054306d900778e0e5f76b1991e
