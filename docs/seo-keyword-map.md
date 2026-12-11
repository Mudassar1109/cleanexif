# CleanExif SEO keyword map

Last reviewed: 2026-12-11
Canonical host: https://www.cleanexif.online
Source baseline: Google Search Console, Web search, 2026-09-08 through 2026-12-08.
Scope: Existing public pages only. Search volumes and keyword difficulty were not available in this pass; do not treat suggested terms as measured demand.

## Page-to-intent map

| Target URL | Primary intent / keyword theme | Supporting topics | Internal-link sources |
|---|---|---|---|
| / | Discover browser-based image metadata and privacy tools | image metadata tools, photo privacy tools | Main navigation, footer, tool guides |
| /metadata-cleaner | Remove common image EXIF and metadata | remove EXIF data, remove image metadata, clean photo metadata | EXIF education, metadata inspection, GPS articles |
| /gps-remover | Remove common GPS/location metadata from photos | remove GPS data from photos, remove photo location | iPhone location, GPS education, scanner |
| /privacy-scanner | Inspect readable image metadata for privacy risks | image metadata checker, check photo metadata | EXIF education, inspection guide, cleaner |
| /metadata-editor | Edit supported JPEG EXIF fields | edit EXIF metadata, JPEG metadata editor | EXIF editing guide, scanner |
| /converter | Convert supported image and video formats | JPG/PNG/WebP conversion, browser-supported AVIF | Conversion guide, size reducer |
| /image-size-reducer | Reduce image file size to a target KB/MB size | reduce photo MB, compress image, 100 KB image, custom file-size target | Image-size guide, converter, watermark |
| /watermark | Add repeating text watermarks to images | online image watermark maker, watermark photos | Watermark guide, size reducer |
| /tools-guide | Compare CleanExif tool capabilities and limitations | image privacy tools guide, supported image formats | Homepage, tool pages, FAQ |
| /blog | Discover educational photo privacy and metadata guides | EXIF guides, image privacy education | Homepage, footer, relevant tool pages |

## Search Console evidence

The connected property is `sc-domain:cleanexif.online`. The query/page report returned 11 rows for the 3-month window. These are reported rows, not necessarily every query Google showed; low-volume queries may be omitted.

| Query | Page | Impressions | Clicks | Avg. position |
|---|---|---:|---:|---:|
| reduce image file size | /image-size-reducer | 1 | 0 | 100 |
| decrease photo size | /image-size-reducer | 1 | 0 | 53 |
| how to reduce picture mb | /image-size-reducer | 1 | 0 | 69 |
| how to reduce the mb of a photo | /image-size-reducer | 1 | 0 | 93 |
| reduce picture file size | /image-size-reducer | 1 | 0 | 93 |
| photo quality reducer | /image-size-reducer | 1 | 0 | 93 |
| 256 kb | /image-size-reducer | 1 | 0 | 50 |
| 256kb | /image-size-reducer | 1 | 0 | 55 |
| 32kb | /image-size-reducer | 1 | 0 | 54 |
| decrease image | /image-size-reducer | 1 | 0 | 96 |
| de video a foto | /converter | 1 | 0 | 59 |

Page-level data returned 14 impressions for /image-size-reducer (average position 68.1) and 1 impression for /converter (position 59); both had zero clicks. These small counts are early signals only, not stable ranking evidence.

## First implemented optimization

For /image-size-reducer:
- Updated title to `Reduce Image File Size Online | CleanExif`.
- Updated meta description to describe the 100 KB–1 MB presets and custom target accurately.
- Revised the tool-guide introduction to lead with the real user task: reducing image file size for uploads, forms and documents.
- Kept format and browser capability claims qualified. AVIF availability remains conditional on browser encoding support in the detailed tool content.

## Cannibalization rules

- Keep informational "what is EXIF", "how to inspect", and device-specific how-to searches on their existing blog articles.
- Keep transactional/action intent on the relevant tool page.
- Do not create separate thin pages for minor wording variants such as "reduce picture MB" and "reduce photo size"; consolidate them into /image-size-reducer.
- Keep GPS removal distinct from general EXIF removal, while explaining that the current re-encoding workflow may remove other common metadata too.
- Keep the scanner (read-only inspection) distinct from the cleaner (create a separate cleaned copy).

## Measurement and constraints

- Search Console is connected; GA4 was not connected at the time of review.
- Current query data shows very low impressions and no clicks. No traffic or conversion forecast is justified from this sample.
- Keyword volume, KD, and live SERP overlap were not purchased in this pass because the connected SEO research account reported only 3 remaining credits. Do not invent those metrics.
- Review Search Console again after Google has recrawled the changed page. Do not repeatedly request indexing for every minor copy edit.
- Keep processing client-side and preserve the existing privacy, format, and file-limit qualifications.


## Full-site crawl findings (11 Dec 2026)

A 34-URL crawl completed successfully. All 34 sampled URLs returned HTTP 200, were marked indexable, and appeared in the sitemap. The crawler reported three overlong titles: the Image Size Reducer page and two blog articles. This PR shortens all three. The crawl also reported nine JavaScript-rendering warnings on informational/legal pages because the non-rendered crawler saw zero body words; these warnings are not proof Google cannot index those pages. Verify with a rendered crawl or URL Inspection before changing index directives. The homepage's prerendered HTML contained 148 words; compare the rendered homepage before deciding whether to expand visible copy.
