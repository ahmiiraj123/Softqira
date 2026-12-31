# SEO evidence and maintenance

Google Autocomplete (public suggestions endpoint, `client=firefox&hl=en&gl=gb`, checked 31 December 2026) returned the following relevant strings; these are **observed suggestions, not query counts, traffic forecasts, competition scores or current positions**. No account Search Console data was accessible during this measurement.

| Seed | Observed relevant autocomplete suggestions | Destination |
| --- | --- | --- |
| link in bio | link in bio, link in bio means, link in bio instagram, link in bio free, link in bio tiktok, link in bio tools | home and /learn/what-is-link-in-bio |
| free link in bio | free link in bio page, free link in bio website, free link in bio tools, free link in bio for instagram | home |
| linktree alternative | linktree alternatives, linktree alternatives free, linktree alternatives for instagram, linktree alternatives for business | /learn/free-linktree-alternative |
| how to add multiple links | how to add multiple links in instagram bio, how to add multiple links to tiktok bio | /learn/instagram-tiktok-bio-links |
| digital business card link | digital business card link free, digital business card url, digital business card with clickable links | /learn/digital-business-card |
| link in bio for small business | link in bio for small business, link in bio examples | /learn/business-bio-link |
| link group | mostly WhatsApp groups and unrelated company names | no separate keyword page; explain grouping URLs naturally |
| softqira links | no suggestions | brand name in titles and metadata; do not assert demand |

Source query pattern: `https://suggestqueries.google.com/complete/search?client=firefox&hl=en&gl=gb&q=<encoded query>`. Avoid collecting personal search histories. Validate impressions, clicks, CTR and query/page combinations once the verified Search Console property is accessible. Prioritize existing pages with meaningful impression evidence and revise their actual content. Avoid auto-creating doorway pages or showing user queries as page titles. Google already matches passages on one helpful page to multiple query variants.

Official guidance:
- https://developers.google.com/search/docs/fundamentals/creating-helpful-content
- https://developers.google.com/search/docs/essentials/spam-policies
- https://developers.google.com/search/docs/fundamentals/seo-starter-guide
- https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls
- https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap
- https://developers.google.com/search/docs/appearance/structured-data/article

Deployment: include seo.mjs with all existing Worker modules. Server-rendered marketing guides are deliberately nested to avoid reserving any existing public profile handle, have fixed canonical URLs and do not query the database. Sitemap publishes only curated marketing URLs; private dashboards and user-specific profiles are not added. No automated rank-checking, no new paid services. After release submit the updated sitemap through verified Google Search Console and use live URL Inspection on home and each guide; a sitemap is only a discovery hint. Ranking and indexing remain outside our control.
