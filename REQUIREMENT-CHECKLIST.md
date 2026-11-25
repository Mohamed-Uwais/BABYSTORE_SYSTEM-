# LITTORA requirement checklist

Status meanings
- V — implemented and verified within the stated evidence.
- R — implemented, awaiting complete review or acceptance.
- N — requested implementation is missing or incomplete; implementation gaps are named below.
- B — blocked by the named external dependency.

This checklist records requirement-level acceptance. Partial implementations remain N until the named gaps are implemented; unverified implemented controls are R. Passing tests do not establish completion of a module.

## Working approach
- V Original folder and main branch inspected. Existing changes and nine untracked product images retained.
- V Isolated authenticated review API at 127.0.0.1:15222 with littora_print_test on port 13323. Database directory checked before migrations.
- R Manageable batches and local UI/API checks. Complete acceptance remains open.
- N Cleanup inventory, preservation of recoverable obsolete work, removal of confirmed unnecessary files.
- R Existing source, assets, tests, migrations, lockfiles, example configuration and deployment instructions retained.
- B Manual local acceptance → Git integration/push → VPS retrieval/build/migrations → deployment → verification depends on user acceptance and user-operated deployment.
- N Check automatic deployment before any push instructions. No push instructions issued.

## Website
- N Retain existing URLs/data and verify Shop, Blog, About, Contact, Track Order, search, cart, checkout and POS integration.
- R Continuous homepage, smooth scrolling and active sections. See current integration evidence; full UI acceptance pending.
- R Partial-name and tolerant search, live suggestions and alternatives. See current integration evidence; full UI acceptance pending.
- R Combined category filters, sort, selected indicators, clear-all and preserved state. See current integration evidence; full UI acceptance pending.
- N Diapers — brand, size, tape/pant, pack pieces, price, availability.
- N Toys — type, age, brand, price, availability.
- N Flowers/decor — bouquet, hanging flowers, vase, bonsai, colour, material, price, availability.
- R POS-managed product/variant attributes, media, specifications, variants, related products, quick shopping and price per diaper. See current integration evidence; full UI acceptance pending.
- R Manual visibility plus automatic unsellable hiding with manual hiding preserved on restock. See current integration evidence; full UI acceptance pending.
- R Server price/discount/stock checks and new-order discount allocations. Full checkout acceptance pending.
- R Repeat orders with current prices and stock. See current integration evidence; full UI acceptance pending.
- N Shared Sri Lankan phone normalization for all four specified formats.
- R POS-managed pages, sections/order/visibility, banners, offers, menus, video, social links, FAQs, policies, blogs and appearance. See current integration evidence; full UI acceptance pending.
- R Draft, preview, publish and revision restore. See current integration evidence; full UI acceptance pending.
- R Instagram, YouTube, TikTok and Facebook links/icons. See current integration evidence; full UI acceptance pending.
- R Editable validated video/animation uploads, playback controls and static fallbacks. See current integration evidence; full UI acceptance pending.
- R Layered premium visual design, perspective, lighting, depth, motion and transitions. See current integration evidence; full UI acceptance pending.
- R Touch, keyboard, reduced motion, standard/enhanced/off modes, stable layouts and scrolling. See current integration evidence; full UI acceptance pending.
- N WebP optimization preserving originals/transparency, loading performance, accessibility, SEO, metadata, robots, sitemap and favicon.
- N Actual browser performance measurement.

## Billing
- R Expanded bill workspace replacing catalogue cards; item/variant, quantity, MRP, discount and total.
- R MRP/sale/final-price distinction, editable quantity, price permissions, per-unit/line discounts.
- R Promotions, manual discounts, coupons and final amounts on screen/receipt.
- R Immediate name/SKU/barcode search, variants, pack quantity, price, stock, arrows/Enter/Escape.
- R Repeated variant scans, protected editor input, removal/undo, identifiable held bills and recovery.
- R Hold/recovery preserves customer, variants, discounts, coupons, fulfilment and payments. Full regression pending.
- R F2 confirmed cancellation outside editors, F7 hold/resume, F8 permission-controlled returns, Delete selected line, Ctrl+K search, Ctrl+Enter payment review, F1/? guide, F4 camera, Escape dismiss.
- B F3 drawer operation depends on printer/drawer model, connection and actual equipment.
- R Enter confirms payment only in payment confirmation; persisted sale opens receipt. Duplicate sale protection exists.
- B Silent printing, physical print failure/reprint and drawer command deduplication depend on supported hardware integration.
- V Cash tender 5000 against 4675 retains 4675 and change 325; split change comes from cash, checked by backend tests.

## Returns, receipts and sharing
- R Original paid item allocation, unrelated discounts protected, cumulative quantity/refund rounding and remaining-quantity checks.
- R Returned item/variant/quantity/refund/reason/restock records; full disposition and original-price audit presentation pending.
- R Atomic replacement bill with original return credit, residual refund/store credit and retry protection.
- R New sale promotion/coupon/manual/loyalty allocations persisted. Full promotion combinations pending.
- R Historical missing discount evidence requires owner allocation approval with reason and reconciliation.
- R Historical receipt search; barcode does not determine historical price.
- N Permission-controlled unlinked returns with approved amount and audit.
- V FIFO crossing batches and original-cost saleable restoration verified in synthetic workflow.
- R Non-restocked returns excluded from sellable restoration. Full damaged/quarantine inventory workflow pending.
- R Receipt image download and WhatsApp/open-chat fallback.
- B Actual recipient attachment/share acceptance depends on supported device sharing capability; no real messages sent.

## Orders and delivery
- N Separate authoritative fulfilment, customer payment and courier settlement status across operational screens, tracking and reporting.
- R External courier POS billing records confirmed fulfilment and COD.
- N Placed → Confirmed → Processing → Packed → Shipped → Delivered, pickup → Collected.
- N Icons, staff, timestamps, sequential transitions, audited corrections and exception actions.
- R External courier saved-customer/tracking validation.
- N Create shipment → obtain tracking → finalize, assigned courier display, matching tracking links and relevant actions.
- B Shipment creation/status APIs depend on verified courier documentation, credentials and sandbox access.
- N Parcel transfer fields, immutable submission snapshot, duplicate prevention, failures/retries and exception queue.
- N Delivery/tracking motion and depth.
- N Courier-compatible labels with recipient/sender/return, order/tracking, COD/prepaid, parcel count and supported barcode.

## COD and settlement
- V Synthetic 4900 merchandise entitlement plus 600 delivery produces 5500 COD and 4900 expected remittance.
- V Explicit allocation limits, partial balance, concurrent retry and reversal tested through authenticated API.
- R Explicit allocation UI and preview, receiving method/account, order/tracking lookup and history.
- V Authenticated synthetic test applied unapplied receipt once under concurrent retry, retained original business receipt date/account, created zero new cash, and reversed allocation/source in dependency order. UI acceptance remains R.
- R Reversals retain history and restore balances, owner permission enforced. Full UI review pending.
- R Added separate retained delivery, extra courier fee, approved deduction/reason and business receipt date. Unit tests verify fee limits and unresolved shortages. Full API/UI acceptance remains pending.
- N Unsettled/Partially settled/Settled authoritative status including settled order views and legacy reconciliation.
- N Batch/partial settlements with all fee/difference/reversal combinations.
- N Delivered-independent settlement and customer-to-courier payment exclusion across all business balances/reports.

## Customers and loyalty
- N Every saved customer as loyalty; anonymous sales create no individual walk-in profile.
- R Original customer bill detail, receipt values, returns, payment methods, reprint/download/share. Cross-screen review pending.
- R Existing loyalty ledger preserved.
- R Rs150 earns one point; Rs1 redemption; 1000 minimum/10000 maximum, balance/value caps and wholesale exclusion.
- R Delivery/discount/redemption exclusions and return point restoration/reversal.
- V User confirmed existing per-bill loyalty rounding. Retain until explicitly changed.
- B Automatic WhatsApp offers/reminders depend on provider access, templates and marketing consent configuration.
- N Preferences, frequency limits, unsubscribe and delivery logs.
- N Credit reminders after seven days overdue, remaining debt, staff notifications, deduplication, stop-on-settlement and repeat frequency.

## Inventory and FIFO
- V New products allow duplicate names with distinct SKUs; backend requires SKU/retail price and validates supplied numeric attributes. Synthetic API and unit tests passed.
- N Optional category attributes and removal of remaining category/label requirements in creation UI.
- V New product/opening-batch omitted cost remains NULL; known zero remains distinct. Existing historical values are preserved. API checked.
- N Evidence workflow for assigning subsequently established costs to an existing unknown-cost batch (distinct from undocumented quantities).
- N Editable images/video/animation after creation.
- N Category/brand/low-stock/visibility filters and dated sales/price/margin sorting.
- R Cost hiding on order detail/return APIs; complete API/export/label permission audit pending.
- R Internal SKU barcodes and batch labels; hardware readability pending.
- V Stock adjustments/counts update FIFO batches transactionally, require reasons, reject stale counts, and deduplicate concurrent retries. Additions require actual cost; removals retain exact batch evidence. API verified.
- V Owner/admin reconciliation adds evidenced receipt batches matching undocumented quantities without changing physical count or historical sale costs. Concurrent API checks passed.
- R Adjustment/count/reconciliation UI implemented; current browser verification blocked by automation URL-policy detection.
- N Locations/transfers, bulk edit/import preview, complete archival, batch/expiry, ageing, supplier comparisons, reorder and exception workflows.
- N Consistent physical/reserved/sellable/damaged stock definitions.
- V FIFO oldest receipt consumption, cross-batch cost 600 and profit 1900 acceptance fixture.
- R Receipt dates/remaining quantities/landed costs, exact sale allocations, latest purchase cost separated from sale snapshots.
- R Transactional stock protection and linked returns; concurrent last-unit sale and return retries checked.
- R Historical missing batch evidence blocks invented attribution and saleable restoration.
- R Warranty terms and unresolved/sale/delivery/collection policy editing, per-unit serial validation, immutable sold snapshots, receipt/customer bill history and audited owner/admin activation implemented. Authenticated synthetic checks pass; browser/physical receipt review pending. Historical unknown terms/dates are not backfilled.
- B Warranty start-date policy requires confirmation.

## Purchasing
- R Single editable quantity/unit cost/line total table; name/SKU/barcode lookup and camera entry.
- B Physical scanner input requires actual hardware verification.
- R Supplier, invoice date/reference, duplicate invoice warning, partial receiving and receipt retry safety.
- R Actual transport/other charges, separate third-party obligations, line/shared allocations.
- R Quantity/value/weight/manual allocations and backend preview. Quantity/value/weight/manual rounding tests pass; full UI acceptance pending.
- R Cent-reconciled landed batches and prevention of repeat receipt charges.
- R Merchandise/transport/receipt charges, total, previous payment/current payment/balance, method/account, registered paid-by and separate operator.
- R Optional JPG/PNG/PDF attachment, preview/download; PNG authenticated transfer verified, JPG/PDF acceptance pending.
- N Supplier-facing PO image sharing, supplier references, cost comparison and shortage/damage receiving.
- R Payment history and owner reversal with reason, concurrent retry tested.
- N Audited late-cost adjustments preserving historical profit.

## Daily summary, reports and dashboard
- N Owner unrestricted historical roll-up/drill-down with accurate costs.
- V Shared cashier API policy: Asia/Colombo day, newest created_at/id order, whole-bill cap 51785, stop without skipping, newest oversized bill restriction. Authenticated boundary tests passed. Browser acceptance remains R.
- R Sales lists/detail/returns/search/pagination, sales exports, dashboard/chart summaries and customer-scoped older bills use the shared policy; authenticated HTTP checks passed for tested paths. Historical analytics reject cashier requests and packing excludes totals. Complete cross-module permission acceptance remains pending.
- R Exact original FIFO costs preserved on new sales.
- R Credit/COD collection report uses business receipt dates and frozen per-receipt FIFO cost allocations for new collections; reversal negates stored amounts. Unknown historical allocation remains unknown.
- R Unified counter/credit/COD/refund collection facts, explicit fees/deductions/unapplied receipts and dated reversals implemented and API-tested; UI acceptance and evidence-backed historical reconciliation remain open. See collection/cash batch evidence below.
- R Transaction versus collection metrics labelled in Reports and Daily Summary; API agreement verified, visual acceptance pending.
- R Actual cash/card/bank receipts, repayment methods, evidenced refunds, expenses, purchase payments, observed opening, audited movements and expected/count closing revisions implemented. Unknown disbursements/costs/dates remain unresolved. Operational credit/overdue history retained; full UI acceptance pending.
- N Facts/dimensions, historical attributes, incremental ETL/data quality, time/category drill-down, slice/dice, comparisons, ageing, retention, courier KPIs and refresh time.
- N Missing-cost visibility and forecasting gated on adequate actual history.

## Settings and delivery rates
- R Receipt/barcode printing settings.
- N Central business identity/logo/phones/address/sender/return/social/opening hours/receipt policies/warranty/currency/timezone/permissions acceptance.
- R Courier/zone first/additional kg rates, effective dates, packaging and product weight validation implemented and API-verified. Manual delivery-charge override approval remains outside this batch.
- V Shared kilogram calculation: remainder <=300g down, >300g up, minimum 1kg, packaging included before rounding. Unit and API boundary checks passed.
- R Missing weight/rate blocks new delivery quotes; rate/weights/packaging/customer-charge snapshots saved. Actual courier fees remain separate settlement facts. UI acceptance pending.

## Printing additions
- V 58mm/80mm/A4 save/reload and preview/copy checks were run in Edge in the printing batch.
- R Width/margins/font/logo/visible fields and long names/discounts/coupons/returns/split payment/tender/change layout.
- R Test print, copy-marked reprint and printer-independent image exports.
- R Label dimensions/gaps/margins/columns, product/variant quantities, barcode/SKU/name/variant/selling price options.
- R Cost-free labels, barcode proportions/quiet space, preview and calibration.
- B Physical receipt fit, label scan-readability, silent print and drawer checks depend on actual printer/scanner/drawer models, connection types and media dimensions.

## Verification and handover
- V Backend suite last run 47/47 and frontend build passed before this continuation.
- R HTTP synthetic tests cover purchase/payment retries, FIFO crossing, targeted discounts, loyalty limits, partial returns, concurrent exchange/refunds and COD allocation/reversal.
- N Full permissions, delivery 300/301g, cashier cap/date, original-price preservation, complete status and courier concurrency acceptance.
- R Local browser checks cover printing, Billing load, purchase preview and settlement history. New allocation/reversal UI acceptance pending.
- N Full end-to-end regression, actual browser performance measurements and all requested hardware/integration acceptance.
- B Manual deployment handover awaits local acceptance. Production access remains outside development scope.

## Current localhost review
1. Open http://127.0.0.1:15222/purchasing/8 for partial receiving and allocation previews.
2. Open http://127.0.0.1:15222/purchasing/11 for unknown-cost confirmation.
3. Open http://127.0.0.1:15222/reports and choose Settlements, review-cod, View Orders for remittances and history.
4. Open http://127.0.0.1:15222/orders and inspect ORD-2026-000015 for the latest settlement verification fixture.
5. Open http://127.0.0.1:15222/settings for receipt and label settings.

Restart from C:\Users\User\BABYSTORE-POS using & .\scripts\restart-print-review.ps1.

## Current verification evidence — 2026-11-24
- Current backend suite: 79 passed, zero failed. Both POS and website builds passed for the kilogram-rate/status batch. Builds and API tests do not establish browser acceptance. Previous counts below are historical evidence.
- Production-schema review (user-requested priority): all 42 exported tables compared with canonical/full/VPS schemas, 40 active migrations and preserved integration migrations. Synthetic upgrade, source-schema gate, incomplete-schema/data-conflict rejection, 40 evidence-backed baseline records, retry, schema-drift rejection and 22 read-only preflight result sets passed on isolated MySQL 8.0.45. Evidence: database/reviewed-upgrade/rehearsal.json and migration-review.json. No production connection or mutation. Real-data reconciliation and restored-backup rehearsal remain required; discount vocabulary and credit event/reporting defects are now fixed. Wider N items and browser acceptance remain open.
- Authenticated `.print-test/cashier-boundaries.cjs` passed exact cap, previous-day denial, deterministic equal timestamps, stop-before-exceeding, oversized newest bill, pagination/search/export, direct bill access, scoped older operational history and owner/admin access. Additional product cost redaction, packing total omission and historical analytics denial passed.
- `.print-test/stock-adjustments.cjs` passed cross-batch removal, cost evidence, concurrent retry, stale count, missing cost, evidenced addition and reconciliation. Latest fixture STOCK-ef8b00db; separate LEGACY/UNKNOWN fixtures share that suffix.
- `.print-test/credit-reversal.cjs`: ORD-2026-000021 concurrent repayment/reversal each changed debt once; collected merchandise netted to zero. Read-only authenticated verification confirmed the stored FIFO cost and its exact opposite reversal. Immutable allocation rounding/reversal unit tests pass; full courier API acceptance of the new snapshot remains R.
- Migrations 039–042 applied only after database name/data-directory checks. Existing missing migrations 002/006 were applied to the isolated database. Catalogue now responds successfully; no production configuration changed.
- Browser automation stopped because it could not identify the current browser URL with policy confidence. No new browser/UI verification claimed this continuation. Earlier printing evidence remains historical evidence, not a fresh full regression.
- Source changes and nine product images retained. No push, merge, deployment or production changes.
- Remaining N entries above are implementation gaps, not external blockers. Provider/hardware dependencies do not establish completion of independent work.

## Consolidated local release preparation — 2026-11-24
- V Canonical variant discount amount/percent plus backward-compatible fixed/percentage input aliases. Inventory loads/saves both fields; Billing uses discounted catalogue price; cashier backend validation and website checkout share the calculation. Purchasing costs/landed-cost calculations remain separate from retail discounts. Existing promotion/manual bill-discount vocabulary is intentionally separate.
- V Daily credit receipts/reversals use business dates once each; last repayment excludes reversed receipts. HTTP totals matched isolated receipt facts: 2026-11-21 = 800.00 and 2026-11-24 = -200.00. Legacy manual repayments need reconciliation rather than assumed receipt attribution.
- V Warranty HTTP fixture REL-5ab0bd0f / ORD-2026-000022: aliases persist, serials captured, sale date recorded, collection date initially unknown, concurrent activation creates one audited event, overwrite refused, customer history retains terms, later product edit leaves original terms/price unchanged, duplicate serials rejected. Activation deliberately requires an owner/admin assertion that the configured event happened today; unresolved policies and historical events are not assigned dates.
- V Refreshed 42-table schema rehearsal on MySQL 8.0.45; 40 audited baseline records/retry, source and drift rejection, unresolved 013 refusal, and 22 preflight result sets passed. No production connection. Artifacts in database/reviewed-upgrade remain conditional on real-data rehearsal.
- R POS http://127.0.0.1:15222/settings and website http://127.0.0.1:15223/ returned HTTP 200; website public API proxy returned isolated catalogue data. These are HTTP checks, not visual/browser checks.
- R Active checkout now contains selectively integrated studio, attributes, product media, typo search, homepage controls and repeat-order screen. Archived financial code was not merged. Connected API evidence below supersedes the earlier missing-feature audit; complete browser acceptance remains pending.
- B Physical printer/scanner/drawer verification and real courier/WhatsApp credentials/provider verification remain external dependencies. Visual review remains pending under the existing browser restriction.

Combined review: Inventory → edit REL-5ab0bd0f variants; inspect discount and warranty policy fields. Billing → add those variants and enter serials. Orders → ORD-2026-000022 → review immutable warranty, receipt preview/copy/image export. Customers → original bill/warranty link. Reports → collections and daily credit values; compare business dates, including reversed receipt ORD-2026-000021. Website → Shop and existing pages; missing integration features above are not claimed delivered.

Restart POS from the original folder: `& .\scripts\restart-print-review.ps1`. Website in a separate PowerShell terminal: `$env:LITTORA_REVIEW="1"; npm --prefix website run dev -- --host 127.0.0.1 --port 15223 --strictPort`. Do not start a second listener if the existing website process is healthy. Private local credentials remain in `.print-test/review-login.json`; do not commit/share them.

Manual release gates: accept local review; inspect the intended diff and preserve existing unrelated work/images; verify external Git/VPS deployment hooks (no tracked GitHub/GitLab workflow found); user integrates/commits/pushes the accepted release manually. Before production DDL, restore a complete production backup in isolation, run data-preflight.sql, resolve evidence-backed historical questions, check source schema, apply upgrade-schema.sql, check target schema, then record the reviewed baseline. Use `node scripts/baseline-reviewed-schema.cjs <private-connection.json> --source`, then after the reviewed SQL `node scripts/baseline-reviewed-schema.cjs <private-connection.json>`, and only after reconciliation add `--record`. Never use the generic migration runner to infer missing history. On the VPS retrieve the exact accepted revision without discarding local configuration, install locked dependencies with `npm ci` in backend/frontend/website, run both builds, freeze all writers and take/verify the final backup before repeating approved migration steps. Restart the actual configured service only after all gates pass, then verify login, permissions, a controlled sale/return, inventory and collections. VPS path/service manager and external hooks are not established here; do not invent commands for them. DDL is not file-transaction rollback-safe: restore the matching backup/application before writers resume; after new writes, recovery requires reconciling those writes/PITR. Production-data rehearsal has NOT been performed.

## Website integration in progress — 2026-11-24
- R Selectively integrated studio publication/revisions, category attributes, product metadata/media, typo search/live suggestions, managed homepage/navigation/appearance and repeat-order UI into original checkout. Existing finance, FIFO, warranty and cashier modules retained. Migrations renumbered 045–048; no branch switch or merge.
- V Connected local studio HTTP checks: unpublished isolation, stale-save rejection, signed preview, publication, restoration to draft and explicit republish. Synthetic content restored after test.
- V Reservation fixture ORD-2026-000023 blocked POS oversell; rejection released reservation without increasing physical stock. Physical adjustment and status bypass guards added; acceptance/concurrent returns and cross-module regression still pending. Historical pending orders are not automatically assigned holds.
- V Backend suite 76 passed; POS and website builds passed before the latest status/adjustment guard edits. Schema rehearsal 022–048 and 44 audited baseline entries/retry passed; 22 preflight sets passed.
- R Product media, category UI, repeat order and motion/navigation are implemented but awaiting connected acceptance checks; do not treat earlier N entries as verified until those checks pass. Browser/hardware checks remain pending.
- N Remaining independent POS gaps above remain in scope; this entry is progress evidence, not a release handover.

- V Latest website integration evidence: category version conflicts, product/variant attributes, filter results, specification readback, typo search and anonymous Studio denial passed. ORD-2026-000027 concurrent acceptance consumed physical stock and FIFO allocations once; repeat-order mobile mismatch denied. Repeat-order catalogue/availability path passed. Broader unavailable/repriced cart and media-upload acceptance remain pending.

## Focused stabilisation acceptance — 2026-11-24
- V Existing review database littora_print_test on 127.0.0.1:13323 backed up before additive reconciliation. scripts/stabilise-local-review.cjs checks the data directory, imports only missing rehearsed tables/columns, expands enums without removing values, widens excerpt/counter storage, verifies required columns/types/indexes/relationships and refuses unresolved 013 candidates. Existing IDs/rows, nullable unknowns, compatible signed local identifiers/order fields and original financial evidence retained. Repeating the procedure required no further additive repairs.
- V Local ledger now contains 44 active migration filenames with local_migration_effect_reviews checksum/effect evidence. Existing ledger dates retained. These are reviewed current effects, not proof of historical execution, and are not production-baseline approval. Rehearsed target: database/reviewed-upgrade/rehearsal.json. Existing local nullable/image-order differences are deliberately preserved; production fingerprint gate remains strict.
- V Shopping UI now calls POST /api/public/cart/quote; quote signature and expected total are submitted to checkout. Search/product/cart routes remain connected. Shared server pricing ignores client prices, applies tier/promotion/coupon rules and current configured delivery charges; checkout recalculates and refuses stale/tampered totals. Variant price validation and promotion revalidation occur during the order transaction.
- V scripts/test-shopping-journey.cjs final fixture Journey 1108a24b: accepted ORD-2026-000034, cancelled ORD-2026-000035. Two units at current discounted 400 => paid snapshot 800/FIFO cost 200. Concurrent identical website submissions returned one order; reserved units blocked POS oversell; concurrent acceptance deducted once; concurrent linked return refunded 400 once and restored physical stock to 3; concurrent cancellation released holds without adding physical stock. Synthetic delivery zone: first/pack fee 600+100 => 700 for two packs, quote total reconciled. This verifies existing pack-based delivery rules; requested kg/300g rate functionality remains outside this focused batch and incomplete.
- V Credit regression ORD-2026-000032: repayment/reversal concurrent requests changed debt once and collected recognition netted zero. Warranty regression REL-163e6f28 / ORD-2026-000033 passed original snapshot preservation, activation retry and serial validation. Backend suite: 76 passed/0 failed. Both frontend builds passed after quote UI integration. No later frontend edits. No production connection or real external courier/WhatsApp submissions; review launcher blocks outbound integrations.
- R Browser journey, keyboard/touch and receipt appearance remain unverified under the existing browser automation restriction. API integration and successful builds do not establish visual acceptance.

Review walkthrough: open http://127.0.0.1:15223/shop and search Journey 1108a24b; choose Test pack, add to cart, choose pickup or the named synthetic delivery zone and inspect the server quote. Use a new synthetic order for live acceptance/cancellation. In POS http://127.0.0.1:15222/orders inspect ORD-2026-000034 (accepted/partially returned) and ORD-2026-000035 (cancelled). The original bill records unit price 400, paid amount 800, FIFO cost 200; linked refund is 400. Physical test stock is 3. Cost display requires owner/admin. Check existing warranty bill ORD-2026-000033 and receipt/label settings separately. Credentials remain private in ignored .print-test/review-login.json.

Reproduce local setup from the original folder: ensure isolated MySQL on port 13323, run node scripts/rehearse-schema-upgrade.cjs C:\Users\User\Downloads\littora-production-schema.json to reconstruct fresh isolated reference schemas, then node scripts/stabilise-local-review.cjs to reconcile only littora_print_test while backing it up. Start with & .\scripts\restart-print-review.ps1; website uses $env:LITTORA_REVIEW="1" then npm --prefix website run dev -- --host 127.0.0.1 --port 15223 --strictPort. Rehearsal requires the reviewed export and private local MySQL configuration; never substitute production credentials. Local effect-review records are separate from the production baseline script.

Focused later-commit review set (in addition to pre-existing uncommitted integration dependencies): scripts/stabilise-local-review.cjs, scripts/test-shopping-journey.cjs, backend/src/services/cartQuote.js, backend/src/controllers/publicController.js, backend/src/models/orderModel.js, backend/src/routes/publicRoutes.js, backend/test/phase1.test.cjs, website/src/pages/Checkout.jsx and this checklist. All other existing website integration files/migrations remain dependencies requiring review; do not stage ignored .print-test backups/credentials or uploads.

Production prerequisites unchanged: actual restored-data rehearsal, migration 013/payment evidence, historical costs/credit/courier/purchase reconciliation, pending-order reservation reconciliation and reviewed deployment hooks. Remaining full-scope N items above are not completed by this batch. Pause after this local acceptance handover.

## Owner acceptance and checkpoint candidate — 2026-11-24
- V Owner reports completing the requested focused localhost walkthrough and that all tested functions passed. Scope: the focused database/shopping-workflow batch handed over with Journey 1108a24b, ORD-2026-000034 accepted/linked return and ORD-2026-000035 cancelled. This is owner-reported acceptance, separate from automated/API evidence; it is not full-project completion, production approval or physical hardware verification.
- Existing evidence retained: 76 backend tests pass, both builds pass, connected quote/checkout/reservation/acceptance/cancellation/FIFO/linked-return checks and credit/warranty regressions pass. No application code changed while preparing this checkpoint; no builds/tests repeated.
- Checkpoint candidate: 104 exact paths below, relative to C:\Users\User\BABYSTORE-POS. Includes the previously uncommitted website dependencies, 045–048 migrations, Sharp package/lockfile, warranty/discount/credit corrections, reviewed schema-only upgrade artifacts and generic local reproduction/test scripts. No files staged and no commit created.
- Static dependency review: no missing relative imports; 44 active migration files with unique numbers; hashes match reviewed rehearsal. 018–021 remain absent active numbers; preserved effects are explicitly renumbered 045–048, not double-applied. Schema-only reviewed artifacts contain definitions/hashes/synthetic evidence, not production rows or private raw export.
- Excluded and preserved: scripts/start-print-review.cjs and website/vite.config.js (localhost-specific configuration edits); backend/src/services/publicTracking.js and backend/src/services/websiteSitemap.js (unfinished/unwired helper implementations). No included import depends on those excluded helpers. Their intended functionality remains incomplete. Existing ignored credentials, .print-test databases/backups/logs/fixtures, uploads, raw production-schema export and build outputs are excluded.
- Candidate is an accepted development checkpoint, not a deployable whole-project release. Current configured delivery remains pack-based; kg rates, broader fulfilment/reporting/POS gaps and full cross-module/media/provider acceptance remain open. Historical pending-order holds and historical financial evidence still need reconciliation. Production data rehearsal remains required. Preview needs PUBLIC_URL and WEBSITE_STUDIO_ENABLED at runtime; private configuration is not included.
- Commit message: Checkpoint accepted shopping workflow and website integration

Exact checkpoint file manifest (do not stage directories broadly):
<!-- checkpoint-files:start -->
REQUIREMENT-CHECKLIST.md
backend/package-lock.json
backend/package.json
backend/src/controllers/contentController.js
backend/src/controllers/insightController.js
backend/src/controllers/publicController.js
backend/src/middleware/trackingLimiter.js
backend/src/middleware/websiteMediaUpload.js
backend/src/models/catalogAttributesModel.js
backend/src/models/dailySummaryModel.js
backend/src/models/inventoryModel.js
backend/src/models/orderModel.js
backend/src/models/productModel.js
backend/src/models/publicModel.js
backend/src/models/reportModel.js
backend/src/models/websiteProductModel.js
backend/src/models/websiteStudioRepository.js
backend/src/routes/catalogRoutes.js
backend/src/routes/orderRoutes.js
backend/src/routes/productRoutes.js
backend/src/routes/publicRoutes.js
backend/src/routes/websiteStudioRoutes.js
backend/src/server.js
backend/src/services/cartQuote.js
backend/src/services/catalogAttributes.js
backend/src/services/publicContent.js
backend/src/services/stockReservations.js
backend/src/services/websiteArticles.js
backend/src/services/websiteImage.js
backend/src/services/websiteMedia.js
backend/src/services/websiteStudio.js
backend/src/utils/catalogSearch.js
backend/src/utils/socialLinks.js
backend/src/utils/variantInput.js
backend/src/utils/warranty.js
backend/test/catalogAttributes.test.cjs
backend/test/catalogSearch.test.cjs
backend/test/phase1.test.cjs
backend/test/release-inputs.test.cjs
backend/test/websiteStudio.test.cjs
database/migrations/045_website_studio.sql
database/migrations/046_category_filters.sql
database/migrations/047_website_product_content.sql
database/migrations/048_website_reservations.sql
database/reviewed-upgrade/data-preflight.sql
database/reviewed-upgrade/migration-review.json
database/reviewed-upgrade/rehearsal.json
database/reviewed-upgrade/upgrade-schema.sql
frontend/src/App.jsx
frontend/src/components/Receipt.jsx
frontend/src/components/Warranty.jsx
frontend/src/components/WebsiteArticlesEditor.jsx
frontend/src/components/WebsiteImageUpload.jsx
frontend/src/components/WebsiteMediaEditor.jsx
frontend/src/components/WebsiteSettingsEditor.jsx
frontend/src/pages/Billing.jsx
frontend/src/pages/Customers.jsx
frontend/src/pages/Inventory.jsx
frontend/src/pages/Orders.jsx
frontend/src/pages/WebsiteContent.jsx
frontend/src/pages/WebsiteFilters.jsx
scripts/baseline-reviewed-schema.cjs
scripts/rehearse-schema-upgrade.cjs
scripts/stabilise-local-review.cjs
scripts/test-shopping-journey.cjs
shared/mobilePhone.mjs
shared/motionPolicy.mjs
shared/websiteContentDefaults.mjs
shared/websiteOptions.mjs
website/src/App.jsx
website/src/api/client.js
website/src/components/Announcement.jsx
website/src/components/CartDrawer.jsx
website/src/components/ChatWidget.jsx
website/src/components/DepthSurface.jsx
website/src/components/Footer.jsx
website/src/components/Header.jsx
website/src/components/HeroImage.jsx
website/src/components/HomeSections.jsx
website/src/components/ImageGallery.jsx
website/src/components/Layout.jsx
website/src/components/ManagedHero.jsx
website/src/components/ManagedMedia.jsx
website/src/components/ManagedPage.jsx
website/src/components/PageHero.jsx
website/src/components/ProductCard.jsx
website/src/components/PromoBanner.jsx
website/src/components/SEO.jsx
website/src/components/SocialIcon.jsx
website/src/components/StoreMotion.jsx
website/src/components/WhatsAppButton.jsx
website/src/components/useDialogFocus.js
website/src/context/CartContext.jsx
website/src/context/ContentContext.jsx
website/src/index.css
website/src/pages/About.jsx
website/src/pages/Blog.jsx
website/src/pages/BlogPost.jsx
website/src/pages/Checkout.jsx
website/src/pages/Contact.jsx
website/src/pages/Home.jsx
website/src/pages/ProductDetail.jsx
website/src/pages/Shop.jsx
website/src/pages/TrackOrder.jsx
<!-- checkpoint-files:end -->

Manual commands from C:\Users\User\BABYSTORE-POS after reviewing the file list:
```powershell
$checkpointText = Get-Content -LiteralPath .\REQUIREMENT-CHECKLIST.md -Raw
$checkpointBlock = [regex]::Match($checkpointText, "(?s)<!-- checkpoint-files:start -->\r?\n(.*?)\r?\n<!-- checkpoint-files:end -->").Groups[1].Value
$checkpointFiles = @($checkpointBlock -split "\r?\n" | Where-Object { $_.Trim() })
if ($checkpointFiles.Count -ne 104) { throw "Unexpected checkpoint file count" }
git diff --cached --name-only
# Continue only if the index is empty; otherwise review existing staged work first.
git add -- $checkpointFiles
git diff --cached --name-only
git diff --cached --stat
git diff --cached --check
git diff --cached
# After confirming the staged files exactly match the manifest:
git commit -m "Checkpoint accepted shopping workflow and website integration"
```
No push/deployment instructions are part of this checkpoint. Pause for owner review.

## Kilogram delivery and independent status batch — 2026-11-24
- Checkpoint 1484320 remains intact; no commit/push/merge/deployment or production access. Existing localhost configuration edits and unrelated helper files retained.
- V Additive migration 049_delivery_rates_and_fulfilment.sql applied only to isolated review DB after backup. Historical orders retain existing delivery_fee and NULL delivery_calculation/fulfilment_status; no historical weights, dates, payment evidence or costs invented. Legacy completed fulfilment is explicitly review_required; existing trustworthy pending/confirmed/processing/packed/shipped/delivered states are displayed compatibly.
- V New versioned courier/zone rate records: first kg, extra kg, packaging grams, effective dates, operator. Latest eligible start/version wins; orders retain their actual calculation/rate snapshot. Rates require Settings permission. Missing product weights, zone or effective rate block shipping; zero packaging/rates can be deliberately configured. New orders use kg rates; legacy base/pack fees remain stored but do not price new deliveries.
- V Shared POS/website backend quote calculates actual variant weights and quantities with packaging, 300g remainder boundary and minimum 1kg. Checkout recalculates under transaction and rejects mismatched charge. Product creation now persists supplied weight; editing still validates it. Product/rate changes do not rewrite sold snapshots/charges.
- V Separate authoritative operational fields: fulfilment_status with staff/timestamp events; payment_status from original payment and non-reversed credit receipts; settlement_status from courier entitlement/allocated remittance facts. Delivered does not mean customer payment verified or courier settled. Website bank transfers remain verification_required; COD remains awaiting collection/confirmation. Historical reconciliation_required remains explicit. Existing financial/return transaction status is retained separately.
- V Sequential delivery: Placed → Confirmed → Processing → Packed → Shipped → Delivered. Pickup: Placed → Confirmed → Processing → Packed → Collected. POS persistence initially confirms fulfilment, never packs/completes it. Concurrent next-action retries add one event; arbitrary skips rejected. Owner/admin corrections require reasons and do not alter stock/financial snapshots. Pending acceptance/rejection routes retain original reservation/FIFO transactions.
- R Orders, packing queue, Deliveries, customer history and website tracking consume shared statuses/timelines. Next-action buttons and correction controls are implemented. Pickup courier assignment rejected in backend and courier/label controls hidden. Warranty activation now uses actual Delivered/Collected fulfilment rather than billing completion. Visual/keyboard acceptance of this batch pending under existing browser restriction.
- V API fixture KG-55da91a6: ORD-2026-000039 delivered then explicitly corrected to Packed for review; ORD-2026-000040 Collected. Products 1280g/1281g + 20g packaging give 1300g/1301g parcels billed 1kg/2kg at 600/700. Missing weight rejected; changing rate first kg to 900 preserved original order 600. Staff/timestamps, sequential/concurrent transitions, owner corrections, cashier denial, customer history/website/delivery agreement and historical preservation passed. Synthetic cashier credentials never printed/saved.
- V External COD fixture ORD-2026-000045: courier-specific kg rate 600; 4900 merchandise +600 delivery; partial/full remittance and reversals changed settlement status independently. Delivered with remaining settlement stayed partially_settled. No actual courier request or external message sent; review launcher blocks outbound integrations.
- V Shopping regression Journey ef91022c / ORD-2026-000041 accepted, ORD-2026-000042 cancelled: authoritative quote, order/acceptance/refund/cancel retries, FIFO and linked-refund checks passed using kg quote. Warranty REL-47b6c9d9 / ORD-2026-000043 passed with collection recorded before activation. Credit ORD-2026-000044 repayment/reversal netted once.
- V 79 backend tests pass; both builds pass. Fresh schema rehearsal 022–049, 45 evidence-backed baseline records/retry/rejection and 22 preflight result sets passed on isolated MySQL 8.0.45. Reviewed upgrade artifacts refreshed; restored production-data rehearsal still required separately. No tests performed on production.

Review: http://127.0.0.1:15222/settings → delivery tab → Kilogram delivery rates; inspect KG-55da91a6 zone and version history (first 600, later 900; snapshots retain 600). Inventory → KG-55da91a6 variants → weights. Billing → choose zone/courier and weighted variants; missing weights must block delivery quote. Orders → 039/040, packing queue and Deliveries → next actions/corrections. Customers → matching bills. Website http://127.0.0.1:15223/track with order ORD-2026-000039 and synthetic mobile 0778899123; confirm Packed correction and payment/settlement separation. Original delivery total remains 600. ORD-2026-000045 shows Delivered plus Partially settled. Existing private login remains ignored .print-test/review-login.json.

Restart unchanged: & .\scripts\restart-print-review.ps1. Website if stopped: $env:LITTORA_REVIEW="1"; npm --prefix website run dev -- --host 127.0.0.1 --port 15223 --strictPort. No new owner acceptance recorded for this batch; pause for local review. Full-project N items remain open.

## Owner acceptance: kilogram delivery and status checkpoint — 2026-11-24
- V Owner reports all requested localhost checks passed for this batch: kilogram courier/zone rates, packaging, 300g boundary/minimum kilogram, missing weights, saved charges, independent statuses, sequential timelines/next actions, pickup courier/label exclusions and existing workflow compatibility. Acceptance is owner-reported and scoped to the requested walkthrough; it does not mark the full application complete, approve production migration or verify actual hardware/provider integrations.
- Checkpoint 1484320 preserved as current HEAD. New candidate is exactly 34 files below; no staging/commit performed. The earlier 104-file manifest belongs to the already-created checkpoint and must not be reused for this batch.
- Existing verification evidence: 79 backend tests passing; both application builds passing; kilogram/status API integration, accepted shopping/FIFO/linked-return, warranty and credit regressions passing; external COD settlement independence checked; migration 049 isolated rehearsal and 45-migration baseline checks passing. No code changes, tests or builds repeated during this documentation/checkpoint preparation.
- Candidate includes migration 049, matching schema-only reviewed upgrade/rehearsal artifacts and changed dependency/test files. All 45 migration numbers are unique, hashes match the manifest and relative dependency resolution has no missing files. Historical order charges/evidence remain preserved. Production-data rehearsal and wider checklist gaps remain open.
- Excluded unchanged from prior scope: scripts/start-print-review.cjs and website/vite.config.js (local-only configuration edits); backend/src/services/publicTracking.js and backend/src/services/websiteSitemap.js (unrelated unfinished helpers). Ignored credentials, .print-test data/backups/logs, raw exports, uploads and generated builds are not candidates. Test scripts read ignored local credentials; no credential values are included. Reviewed JSON artifacts contain schema/hash/synthetic evidence, not private row exports.
- Commit message: Add kilogram delivery rates and independent fulfilment statuses

Exact file manifest, relative to C:\Users\User\BABYSTORE-POS:
<!-- delivery-checkpoint-files:start -->
REQUIREMENT-CHECKLIST.md
backend/src/controllers/insightController.js
backend/src/controllers/orderController.js
backend/src/models/courierModel.js
backend/src/models/customerModel.js
backend/src/models/deliveryModel.js
backend/src/models/orderModel.js
backend/src/models/productModel.js
backend/src/models/publicModel.js
backend/src/routes/deliveryRoutes.js
backend/src/routes/orderRoutes.js
backend/src/services/cartQuote.js
backend/src/services/deliveryQuote.js
backend/src/services/orderProgress.js
backend/src/utils/deliveryKg.js
backend/test/deliveryKg.test.cjs
backend/test/phase1.test.cjs
database/migrations/049_delivery_rates_and_fulfilment.sql
database/reviewed-upgrade/migration-review.json
database/reviewed-upgrade/rehearsal.json
database/reviewed-upgrade/upgrade-schema.sql
frontend/src/components/AppHeader.jsx
frontend/src/components/DeliveryRates.jsx
frontend/src/components/OrderProgress.jsx
frontend/src/pages/Billing.jsx
frontend/src/pages/Customers.jsx
frontend/src/pages/Deliveries.jsx
frontend/src/pages/Orders.jsx
frontend/src/pages/Settings.jsx
scripts/rehearse-schema-upgrade.cjs
scripts/test-delivery-status.cjs
scripts/test-shopping-journey.cjs
website/src/pages/Checkout.jsx
website/src/pages/TrackOrder.jsx
<!-- delivery-checkpoint-files:end -->

Manual staging/review commands (owner executes):
```powershell
Set-Location C:\Users\User\BABYSTORE-POS
$checkpointHead = git rev-parse --short=7 HEAD
if ($checkpointHead -ne "1484320") { throw "Checkpoint changed; review the base before staging" }
if (@(git diff --cached --name-only).Count) { throw "Review existing staged work first" }
$checkpointText = Get-Content -LiteralPath .\REQUIREMENT-CHECKLIST.md -Raw
$checkpointBlock = [regex]::Match($checkpointText, "(?s)<!-- delivery-checkpoint-files:start -->\r?\n(.*?)\r?\n<!-- delivery-checkpoint-files:end -->").Groups[1].Value
$checkpointFiles = @($checkpointBlock -split "\r?\n" | Where-Object { $_.Trim() })
if ($checkpointFiles.Count -ne 34) { throw "Unexpected checkpoint file count" }
git add -- $checkpointFiles
git diff --cached --name-only
git diff --cached --stat
git diff --cached --check
git diff --cached
# Commit only after confirming the staged contents match the manifest:
git commit -m "Add kilogram delivery rates and independent fulfilment statuses"
```
No push, deployment or production action is part of this checkpoint. Paused for owner review.

## Collection reporting and daily cash reconciliation — local review (2026-11-24)
- Base checkpoint 7d1b2df retained on main in the original folder. Removed only the confirmed ANSI Git pager log whose root filename began "and independent fulfilment statuses". Excluded review configuration, unfinished publicTracking/websiteSitemap helpers, images and unrelated work preserved. No commit/stage/push/deployment/production access.
- V Authenticated report facts combine retained counter money, credit receipts/reversals and courier remittance headers once. Allocations recognise merchandise and original FIFO cost proportionally on business dates; reuse of unapplied remittance does not recognise a second receipt. Actual delivery receipts, retained courier delivery, fees, deductions, expenses and purchase payments are separate. Applied return credits are noncash settlement; their backing evidence and penny rounding are checked. New credit allocations include prior return-credit settlement; historical saved allocations are not rewritten.
- V Refund evidence records actual disbursement/completed noncash settlement only; it never sends money, issues credit or moves stock again. Supports mixed monetary/noncash settlement, active-evidence duplicate protection, original collected fraction/FIFO snapshots and dated reversals. Unsupported discounts/costs/collection evidence remain unresolved. Later collection changes flag the saved refund allocation for reconciliation rather than silently rewriting history. Historical undated facts are listed separately and excluded from dated totals; final profit stays unresolved when selected facts lack evidence.
- V Observed opening cash, retained cash receipts, actual cash expense/purchase/refund payments and signed drawer movements determine expected closing. Counts and shortage/overage explanations are append-only, staff-attributed revisions. Late facts invalidate the previous closing fingerprint; no balancing transaction is invented. Movement reversals retain original history and use their actual business date. Previous recorded physical count/opening difference is shown without assuming intervening periods reconciled. Cash accounts are explicitly combined; this is not per-device hardware drawer accounting.
- R Collections and Daily Summary screens expose these facts, supporting cash transactions, return evidence, counts/revisions and unresolved history; transaction-based cards/legacy profit views are labelled separately. Legacy missing FIFO cost is shown unresolved instead of a false complete profit. Browser/keyboard/visual acceptance of these new screens remains pending under the existing browser restriction; API success and builds are not UI acceptance.
- V Cash write retries retain opaque per-user submission keys across lost responses/reloads, block changed-payload retries and confirm from saved history. Read deduplication already scopes requests by current auth token. Owner/admin report access passes; cashier full collections/cash reads/writes denied without hidden financial data. Existing Asia/Colombo whole-bill cap boundaries (exact cap, oversized newest, equal timestamp tie-break, no skipping, previous day, direct IDs/search/export/pagination) and older operational credit access passed regression.
- V Migration 050 applied only to guarded localhost littora_print_test:13323 after local backup. Additive tables; no financial historical backfill. Fresh schema-only rehearsal through 050, 46 effect-backed baseline records/retry/rejection and 22 preflight result sets passed. Production-data rehearsal and historical data reconciliation remain mandatory separately; DDL rollback still requires a matched backup/restore strategy.
- V Final backend suite: 87/87. Final POS build passed. Website source unchanged in this batch; prior successful website build retained, not rerun/claimed new. Authenticated collection/cash fixture COLLECT-3e6fcee0, synthetic business date 2026-12-06, counter ORD-2026-000062, credit ORD-2026-000063, return #35: retained cash tender, duplicate/concurrent refund/repayment/movement/count, partial collections 300 with FIFO cost 60, actual refund 500/FIFO reversal 100, closing revisions and cross-day reversal passed. Closing revisions expected/count 850/840, 950/940, 650/640; each shortage 10 with explanations. Next day reversal +100 leaves original closing unchanged. These future dates are deliberately synthetic, not claims of business receipt today.
- V Focused regressions: shopping Journey 37e13d33 (055 accepted/056 cancelled), credit reversal bill 054, courier bill 059 partial/unapplied reuse/dependent reversals/business dates and independent settlement status passed. Intermediate failed/stale-service synthetic runs were retained, not deleted to hide failures. Final fixture above passed after restarting only the identified local review API.
- Pending: owner review of new screens, historical refund-disbursement/discount/FIFO/date/balance evidence and restored production-data rehearsal. Physical scanner/printer/drawer and real courier/WhatsApp remain unverified external dependencies. Wider N items in this checklist remain open; this batch is not full-project acceptance.

Review walkthrough: sign in with the private ignored .print-test/review-login.json at http://127.0.0.1:15222. Reports → Collections, set from/to 2026-12-06; inspect partial receipt sources, evidenced refund, FIFO costs and the undated-history queue. In the cash section inspect three revisions ending expected 650, counted 640, shortage 10 with staff/explanations; do not re-enter the existing opening. Choose 2026-12-07 to inspect the +100 reversal without changing the original day. Open Daily Summary for 2026-12-06 and compare collection totals to Reports; transaction figures are labelled separately. Optional new manual count/movement needs its actual business date and explicit audit explanation. Evidence controls record an existing actual settlement, not a new payout.

Local services: POS/API http://127.0.0.1:15222, website http://127.0.0.1:15223. API restart: & .\scripts\restart-print-review.ps1. Website if stopped: $env:LITTORA_REVIEW="1"; npm --prefix website run dev -- --host 127.0.0.1 --port 15223 --strictPort. Credentials remain private; no values included here. No production instructions or Git actions are authorised by this review handover.

## Owner acceptance: Collections/cash reconciliation — 2026-11-25
- V Owner reports all requested Collections, closing counts, reversal-date and Daily Summary walkthrough checks passed. Acceptance is scoped to this batch only; historical-data reconciliation, hardware/provider verification, restored production-data rehearsal and wider checklist gaps remain open.
- Base remains 7d1b2df. Reviewed candidate includes exactly the following 24 files. Excludes scripts/start-print-review.cjs, website/vite.config.js, publicTracking.js, websiteSitemap.js, ignored credentials/data/uploads/builds. Migration 050 and upgrade dependencies included. 87 tests, POS build and local financial/schema evidence above reused without rerun for acceptance documentation.
<!-- collections-checkpoint-files:start -->
REQUIREMENT-CHECKLIST.md
backend/src/controllers/reportController.js
backend/src/models/collectionModel.js
backend/src/models/customerModel.js
backend/src/models/dailySummaryModel.js
backend/src/routes/reportRoutes.js
backend/src/utils/counterCollections.js
backend/src/utils/unifiedCollections.js
backend/src/models/cashDayModel.js
backend/src/models/refundEvidenceModel.js
backend/src/utils/cashReconciliation.js
backend/test/cashReconciliation.test.cjs
backend/test/financialSubmission.test.cjs
database/migrations/050_cash_reconciliation_and_refund_evidence.sql
database/reviewed-upgrade/migration-review.json
database/reviewed-upgrade/rehearsal.json
database/reviewed-upgrade/upgrade-schema.sql
frontend/src/components/CollectionReport.jsx
frontend/src/pages/DailySummary.jsx
frontend/src/pages/Reports.jsx
frontend/src/components/CashDayReport.jsx
frontend/src/utils/financialSubmission.mjs
scripts/rehearse-schema-upgrade.cjs
scripts/test-collections-cash.cjs
<!-- collections-checkpoint-files:end -->
- Commit message: Unify collection reporting and audit daily cash reconciliation
- A private ignored .print-test/collections-checkpoint.patch freezes this exact candidate before subsequent Inventory/Purchasing edits, including newly created files. It contains source/schema/test changes only, not database records or credentials. Use the patch to stage the accepted checkpoint independently of later working edits; do not git add shared artifacts from the later batch instead.
Manual commands (owner only; none executed here):
```powershell
Set-Location C:\Users\User\BABYSTORE-POS
if ((git rev-parse --short=7 HEAD) -ne '7d1b2df') { throw 'Review checkpoint base first' }
if (@(git diff --cached --name-only).Count) { throw 'Review existing staged work first' }
git apply --cached --check .print-test/collections-checkpoint.patch
git apply --cached .print-test/collections-checkpoint.patch
git diff --cached --name-only
git diff --cached --stat
git diff --cached --check
git diff --cached
# Only after reviewing the exact 24-file manifest above:
git commit -m "Unify collection reporting and audit daily cash reconciliation"
```
No push/deployment action is part of this checkpoint. Inventory/Purchasing work continues separately in the working tree; this acceptance does not cover it.
