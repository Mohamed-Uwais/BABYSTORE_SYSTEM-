# LITTORA requirement checklist

Current follow-up evidence (2026-11-30): owner-entered inventory boundary follow-up to committed `4bb6823`; 127 backend unit tests passed (zero failed/skipped), nine focused isolated inventory checks, six guarded clone-rehearsal gates, changed inventory/report read checks, and both frontend builds passed. These local results do not establish restored-production-data or browser acceptance. Previous 16 guarded release checks remain historical evidence, not newly rerun results.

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
- V Removed only the obsolete, unreferenced review-prototype after preserving an ignored ZIP and its committed recovery source. Product images, application source and unrelated local configuration retained.
- R Existing source, assets, tests, migrations, lockfiles, example configuration and deployment instructions retained.
- B Manual local acceptance → Git integration/push → VPS retrieval/build/migrations → deployment → verification depends on user acceptance and user-operated deployment.
- B Previous repository deployment findings reused; external VPS hooks/services remain unknown. Manual push instructions below are gated on owner verification that a push will not auto-deploy. No new deployment investigation or production access.

## Website
- R Existing Shop/Blog/About/Contact/Track/cart/checkout URLs retained; HTTP routes and connected shopping API verified. Full browser acceptance remains pending.
- R Continuous homepage, smooth scrolling and active sections.
 See current integration evidence; full UI acceptance pending.
- R Partial-name and tolerant search, live suggestions and alternatives.
 See current integration evidence; full UI acceptance pending.
- R Combined category filters, sort, selected indicators, clear-all and preserved state.
 See current integration evidence; full UI acceptance pending.
- R Diaper category templates and POS definitions/variant values support brand, size, tape/pant, pieces, combined price/availability filtering. Existing catalogue values require actual POS assignment, never inferred.
- R Toy template supports type/age/brand/price/availability through existing category filters. UI acceptance pending.
- R Decor template supports bouquets/hanging flowers/vases/bonsai/colour/material plus brand/price/availability. UI acceptance pending.
- R POS-managed product/variant attributes, media, specifications, variants, related products, quick shopping and price per diaper.
 See current integration evidence; full UI acceptance pending.
- R Manual visibility plus automatic unsellable hiding with manual hiding preserved on restock.
 See current integration evidence; full UI acceptance pending.
- R Server price/discount/stock checks and new-order discount allocations. Full checkout acceptance pending.
- R Repeat orders with current prices and stock.
 See current integration evidence; full UI acceptance pending.
- V Shared normalization for 07XXXXXXXX, 7XXXXXXXX, +947XXXXXXXX and 947XXXXXXXX; unit boundaries and authenticated alias lookup verified.
- R POS-managed pages, sections/order/visibility, banners, offers, menus, video, social links, FAQs, policies, blogs and appearance.
 See current integration evidence; full UI acceptance pending.
- R Draft, preview, publish and revision restore.
 See current integration evidence; full UI acceptance pending.
- R Instagram, YouTube, TikTok and Facebook links/icons.
 See current integration evidence; full UI acceptance pending.
- R Editable validated video/animation uploads, playback controls and static fallbacks.
 See current integration evidence; full UI acceptance pending.
- R Layered premium visual design, perspective, lighting, depth, motion and transitions.
 See current integration evidence; full UI acceptance pending.
- R Touch, keyboard, reduced motion, standard/enhanced/off modes, stable layouts and scrolling.
 See current integration evidence; full UI acceptance pending.
- R WebP decoding/validation with private originals and transparency preservation verified by HTTP. Existing SEO/metadata/favicon/accessibility/optimized hero assets retained; published sitemap/robots wired through API and website dev proxy. Production reverse-proxy integration and browser acceptance pending.
- B Actual browser loading/performance measurement remains unperformed under the existing browser automation safety restriction; build size and HTTP timing are not substitutes.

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
- R Credit-invoice returns: debt first, no cash, surplus credit only for exchange/store balance; no automatic debt carry or double use. Atomic mixed credit/COD handling, exact original FIFO/discounts, deferred courier-backed income and actual return/reversal dates API verified. New UI acceptance pending.
- R Mixed credit/COD return workflow implemented and API-verified for partial/full remittances, fees, separate customer debt/held courier funds, deferred credit, concurrent retries and dated reversals. Only the specific missing/conflicting-evidence case is blocked for reconciliation; no global unsettled-COD restriction. UI acceptance pending.
- R Original paid item allocation, unrelated discounts protected, cumulative quantity/refund rounding and remaining-quantity checks.
- R Returned item/variant/quantity/refund/reason/restock records; full disposition and original-price audit presentation pending.
- R Atomic replacement bill with original return credit, residual refund/store credit and retry protection.
- R New sale promotion/coupon/manual/loyalty allocations persisted. Full promotion combinations pending.
- R Historical missing discount evidence requires owner allocation approval with reason and reconciliation.
- R Historical receipt search; barcode does not determine historical price.
- R Owner/admin-approved unlinked payout, original evidence explicitly unknown, quarantine/disposal, audited dated recovery and retry/permission checks implemented/API verified; UI review pending.
- V FIFO crossing batches and original-cost saleable restoration verified in synthetic workflow.
- R Linked/unlinked damaged quarantine and inspected original-cost release/disposal implemented/API verified. Expired or unknown-cost goods cannot be released; UI review pending.
- R Receipt image download and WhatsApp/open-chat fallback.
- B Actual recipient attachment/share acceptance depends on supported device sharing capability; no real messages sent.

## Orders and delivery
- R Separate authoritative fulfilment/customer payment/courier settlement status implemented. Original delivery/status batch owner accepted; new paid-to-courier evidence and website collections API verified, expanded UI review pending.
- R External courier POS billing records confirmed fulfilment and COD.
- V Sequential delivery and pickup timelines, correct pickup ending and cross-screen/API agreement verified; owner accepted delivery/status batch.
- R Icons/next actions/staff/timestamps/audited corrections implemented; transitions/concurrency and permissions API verified, prior timeline owner acceptance retained.
- R External courier saved-customer/tracking validation.
- B Assigned courier/manual tracking and matching HTTPS links implemented. Real create-shipment → provider tracking → finalise requires verified courier documentation/access. No fake tracking finalises an order.
- B Shipment creation/status APIs depend on verified courier documentation, credentials and sandbox access.
- R Recipient/phone/address/city/description/packaging-inclusive weight/order/COD/sender/return/parcel count snapshot, one preparation/order, retry/cancel and exception queue implemented; disabled/mock HTTP checks passed, real submissions blocked.
- R Existing delivery/tracking motion/depth retained; visual/reduced-motion browser acceptance pending.
- R Generic shipping label includes original COD/payment evidence, recipient/sender/return/order/tracking and explicit parcel count, safe print DOM and Code128. Courier-specific format approval and physical barcode readability remain B.

## COD and settlement
- V Synthetic 4900 merchandise entitlement plus 600 delivery produces 5500 COD and 4900 expected remittance.
- V Explicit allocation limits, partial balance, concurrent retry and reversal tested through authenticated API.
- R Explicit allocation UI and preview, receiving method/account, order/tracking lookup and history.
- V Authenticated synthetic test applied unapplied receipt once under concurrent retry, retained original business receipt date/account, created zero new cash, and reversed allocation/source in dependency order. UI acceptance remains R.
- R Reversals retain history and restore balances, owner permission enforced. Full UI review pending.
- R Added separate retained delivery, extra courier fee, approved deduction/reason and business receipt date. Unit tests verify fee limits and unresolved shortages. Full API/UI acceptance remains pending.
- V Allocation-based Unsettled/Partially settled/Settled verified, including deduction-only settlement and reversal. Unsupported historical entitlement is reconciliation-required.
- R Explicit multi-order allocation supports partial/batch receipts, actual fees, approved deductions, unapplied balances and dependency-safe reversals; focused API/unit boundaries pass. Expanded UI acceptance pending.
- V Delivered does not settle; evidenced customer payment to courier does not create business receipt. Accepted new website COD creates one supported merchandise obligation; API verified.

## Customers and loyalty
- R Saved real customers are loyalty (legacy walk-in profiles eligible); anonymous POS sales retain null customer. Existing ledgers/balances preserved; API creation and loyalty unit rules verified, UI review pending.
- R Original customer bill detail, receipt values, returns, payment methods, reprint/download/share. Cross-screen review pending.
- R Existing loyalty ledger preserved.
- R Rs150 earns one point; Rs1 redemption; 1000 minimum/10000 maximum, balance/value caps and wholesale exclusion.
- R Delivery/discount/redemption exclusions and return point restoration/reversal.
- V User confirmed existing per-bill loyalty rounding. Retain until explicitly changed.
- B Automatic WhatsApp offers/reminders depend on provider access, templates and marketing consent configuration.
- R Marketing/service consent defaults off, frequency limits, signed confirmation/unsubscribe, unavailable/mock outbox and logs implemented. HTTP unsubscribe/repeat/cancellation verified; no sent/delivered claim.
- R Worker/explicit queue checks support >7 days (not exactly seven), actual due-date evidence, remaining partial debt, scoped staff notices, deduplication/repeat frequency and stop-on-settlement/unsubscribe. HTTP boundaries verified; missing due dates/legacy receipt attribution stay unresolved.

## Inventory and FIFO
- V New products allow duplicate names with distinct SKUs; backend requires SKU/retail price and validates supplied numeric attributes. Synthetic API and unit tests passed.
- R Only SKU/retail required; name defaults to SKU, category/label optional. Category attributes remain optional and validated. Synthetic creation and builds pass; UI review pending.
- V New product/opening-batch omitted cost remains NULL; known zero remains distinct. Existing historical values are preserved. API checked.
- R Owner/admin can record actual cost evidence for remaining unknown-cost batches with audit and retry protection. Original unknown record, physical quantity and historical sales/costs/dates preserved; API verified. UI review pending.
- R Existing POS product content/media editor retained; validated image optimization added. Player controls/static fallbacks implemented; video playback/browser review pending.
- R Inventory filters and owner/admin dated net-sales/FIFO-margin sorting implemented; cashier cost/margin denied, price sorting retained. Build/API checks pass; UI review pending.
- R Cost hiding on order detail/return APIs; complete API/export/label permission audit pending.
- R Internal SKU barcodes and batch labels; hardware readability pending.
- V Stock adjustments/counts update FIFO batches transactionally, require reasons, reject stale counts, and deduplicate concurrent retries. Additions require actual cost; removals retain exact batch evidence. API verified.
- V Owner/admin reconciliation adds evidenced receipt batches matching undocumented quantities without changing physical count or historical sale costs. Concurrent API checks passed.
- R Adjustment/count/reconciliation UI implemented; current browser verification blocked by automation URL-policy detection.
- R Locations/transfers, atomic CSV count/retail/threshold import preview, recorded-date batch ageing, supplier invoice-cost comparison, minimum-threshold reorder and receipt-exception workflows implemented/API verified. UI acceptance pending. Reorder is a threshold rule, not an unsupported forecast.
- R Safe archival/explicit variant restore, optional batch reference/expiry metadata, expired stock exclusion across POS/quote/FIFO/sitemap, custody holds and inspected disposition implemented/API verified. Historical metadata remains NULL until evidenced.
- R Stock controls define saleable pool, active reservations, available sellable and evidenced purchase quarantine; physical is saleable pool plus remaining recorded quarantine. Historical unrecorded damaged/disposed/returned quantities and locations remain unresolved, not inferred from a non-restock flag.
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
- R Optional JPG/PNG/PDF attachment: all three authenticated round-trips verified; visual rendering/download acceptance pending. PDF preview sandboxed.
- R Supplier-facing PNG generation/device sharing/download-plus-chat fallback, original supplier cost comparison and cumulative shortage/damage receiving implemented. API receiving/cost evidence verified; PNG visual/OS-sharing review pending. No message sent during development.
- R Audited supplier-specific SKU reference mapping and name/SKU/barcode/reference search implemented; unique supplier-code conflicts rejected; API verified, UI review pending.
- R Payment history and owner reversal with reason, concurrent retry tested.
- R Audited late acquisition costs split exact cents between evidenced remaining FIFO stock and a dated consumed-stock expense. Sold/returned original allocations unchanged; source supplier freight residual creates zero new payable. API retry/concurrency/rounding verified; UI acceptance pending. No unsupported historical costs or payment balances invented.

## Daily summary, reports and dashboard
- R Owner/admin collection analytics support historical date/source/method/category roll-up/drill-down using saved allocations/FIFO; missing original costs suppress definitive profit. API reads verified; UI acceptance pending.
- V Shared cashier API policy: Asia/Colombo day, newest created_at/id order, whole-bill cap 51785, stop without skipping, newest oversized bill restriction. Authenticated boundary tests passed. Browser acceptance remains R.
- R Sales lists/detail/returns/search/pagination, sales exports, dashboard/chart summaries and customer-scoped older bills use the shared policy; authenticated HTTP checks passed for tested paths. Historical analytics reject cashier requests and packing excludes totals. Complete cross-module permission acceptance remains pending.
- R Exact original FIFO costs preserved on new sales.
- R Credit/COD collection report uses business receipt dates and frozen per-receipt FIFO cost allocations for new collections; reversal negates stored amounts. Unknown historical allocation remains unknown.
- R Unified counter/credit/COD/refund collection facts, explicit fees/deductions/unapplied receipts and dated reversals implemented and API-tested; UI acceptance and evidence-backed historical reconciliation remain open. See collection/cash batch evidence below.
- R Transaction versus collection metrics labelled in Reports and Daily Summary; API agreement verified, visual acceptance pending.
- R Actual cash/card/bank receipts, repayment methods, evidenced refunds, expenses, purchase payments, observed opening, audited movements and expected/count closing revisions implemented. Unknown disbursements/costs/dates remain unresolved. Operational credit/overdue history retained; full UI acceptance pending.
- R Uniquely keyed receipt/return/expense/settlement facts, sold product/category snapshots, incremental derived refresh/history, quality flags, period comparisons, daily/method/source/category drill-down, ageing, retention and courier fulfilment KPIs implemented. Repeated unchanged refresh produces zero inserts/updates/retirements; UI review pending.
- V Unknown original FIFO/undocumented stock suppress full cost/profit/valuation. Reorder is a labelled threshold rule. Forecasting remains unavailable without validated sufficient real history/model acceptance.

## Settings and delivery rates
- R Receipt/barcode printing settings.
- R Existing identity/logo/contact/social/policy/appearance/permissions retained; sender/return/opening hours/receipt/warranty text/hardware configuration/provider states/reminder limits centralised. Only supported LKR/Asia-Colombo accepted; audited optimistic saves tested. UI acceptance pending.
- R Courier/zone first/additional kg rates, effective dates, packaging and product weight validation implemented and API-verified. Owner/admin delivery-charge overrides require a reason and save calculated/approved amount/staff in the original order snapshot; cashier refusal API verified.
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
- V Current suite 118/118; POS and website builds pass. Evidence and limitations dated 2026-11-26 below supersede historical counts.
- R HTTP synthetic tests cover purchase/payment retries, FIFO crossing, targeted discounts, loyalty limits, partial returns, concurrent exchange/refunds and COD allocation/reversal.
- R API/unit boundaries pass for permissions, 300/301g, cashier date/cap, original price/FIFO snapshots, sequential status and concurrent courier/collection operations. Browser and physical/provider acceptance remain pending.
- R Local browser checks cover printing, Billing load, purchase preview and settlement history. New allocation/reversal UI acceptance pending.
- R Focused cross-module API/database regressions, 107 backend tests and both builds pass. Browser interaction/loading measurements and actual hardware/provider acceptance remain pending; tests are not complete UI acceptance.
- B Manual deployment handover awaits local acceptance. Production access remains outside development scope.


- V Owner-reported combined review acceptance (2026-11-26): requested combined localhost walkthrough passed. Hardware/provider verification and production safety/data gates remain separate; this does not mark the whole project complete.
## Historical localhost review — superseded by combined candidate below
1. Open http://127.0.0.1:15222/purchasing/8 for partial receiving and allocation previews.
2. Open http://127.0.0.1:15222/purchasing/11 for unknown-cost confirmation.
3. Open http://127.0.0.1:15222/reports and choose Settlements, review-cod, View Orders for remittances and history.
4. Open http://127.0.0.1:15222/orders and inspect ORD-2026-000015 for the latest settlement verification fixture.
5. Open http://127.0.0.1:15222/settings for receipt and label settings.

Restart from C:\Users\User\BABYSTORE-POS using & .\scripts\restart-print-review.ps1.

## Historical verification evidence — 2026-11-24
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

## Inventory/Purchasing batch — local review, 2026-11-25
- Base 7d1b2df preserved. Collections/cash owner acceptance is recorded above; its exact 24-file candidate was frozen before these working edits in ignored .print-test/collections-checkpoint.patch (SHA256 11DCDB243E9CADF3B37C673B3148B82513591648D1720342107DBFD37DBC116A). Its index-only applicability check still passes. Nothing staged or committed. Use that frozen patch, not git add on shared files now extended for 051, to checkpoint only the accepted Collections work. Later Inventory/Purchasing edits remain unstaged for separate review.
- V Migration 051 adds six operational evidence tables. Applied only to guarded littora_print_test:13323 after a fresh local backup; existing data, costs, dates and product images retained. Existing 050 and excluded local configuration/helpers untouched. Reviewed upgrade includes 051; fresh snapshot reconstruction/upgrade passed. 47 baseline records/effect audits, retry/drift/source/ambiguous-013 rejection checks and 22 read-only preflight result sets passed. No production-data rehearsal or production access.
- V Cumulative partial receipts distinguish saleable now, damaged now (quarantine) and final shortage now. Temporarily missing units stay open. Complete quantity equals saleable received + damaged received + final shortage, never fabricated stock. Retries with identical keys produce one receipt/charge; changed evidence rejected. Preview and commit allocate transport/other charges over actual goods, including quarantine, with cent reconciliation. Original receipt date/cost is retained on inspected quarantine release; disposal/supplier return reduces only physical quarantine. Supplier credits and cash receipts are never inferred from a disposition.
- V Supplier balances use confirmed original invoice + signed, audited credit/debit notes less non-reversed payments; unknown historical obligations remain NULL. Third-party charges remain separate. Existing payment breakdown/registered paid-by/operator/reversal workflow retained. Supplier original invoice-cost comparison is separate from late-cost history. Purchase routes, invoices/exports/comparisons and financial mutations require owner/admin; inventory operational reads redact cost fields and financial evidence.
- V Late acquisition costs are idempotent/audited and split exact cents between evidenced remaining units and a business-dated period expense for consumed stock. Revaluation creates explicitly audited zero-receipt revision batches retaining original receipt timestamps; no new physical units or duplicate receiving quantity. Sold FIFO and linked-return original costs remain unchanged. Unknown remaining costs block capitalization. Expense-only treatment is explicit, not a historical-profit rewrite. Original supplier-freight residual after shortages is visible and can be allocated exactly once with zero new payable, avoiding double billing.
- V Noncash damaged-stock disposal and known-cost negative counts/adjustments are separately reported expenses on their business dates. Missing loss-cost evidence flags reconciliation. Actual supplier bank payments are read consistently as bank_transfer; actual payments, inventory valuation and expense recognition remain separate. Positive counts do not manufacture business cash receipts.
- V Stock controls define physical (saleable pool + evidenced remaining purchase quarantine), reserved (active website holds) and sellable (pool minus holds). Undocumented stock remains explicit; unrecorded historical damage/disposal/return disposition and location evidence remain unknown. Unassigned location is not an invented historical warehouse. Audited transfers move remaining batch positions without changing FIFO cost/global stock; FIFO sales and negative counts decrement positions transactionally. Inspected returns preserve original FIFO restoration. Active website reservation protection retained. Billing search and low-stock purchasing now subtract active reservations while retaining separate pool/reserved figures; the numeric Billing API contract is preserved.
- V Atomic CSV count import previews up to 200 existing SKUs with optional retail/threshold changes. Stale previews, duplicate/malformed SKUs, invalid numbers and missing acquisition costs are rejected; a failure on another row rolls back all stock/price changes. Counts retain individual adjustment evidence/reasons. Owner/admin remaining unknown-cost evidence creates a documented costed revision without replacing original unknown history. Batch recorded-date ageing, minimum-threshold reorder rules, supplier cost comparison and operation history implemented; no unsupported forecast or historical location/cost assumed.
- V Frontend stock/receiving/late-cost/credit mutations retain opaque per-user keys/hashes across lost responses and reloads. Different pending operations require server confirmation of the original result; financial payloads/credentials are not stored in retry slots. Concurrent duplicate operations and competing last-unit sales verified.
- V JPG, PNG and a valid one-page synthetic PDF invoice authenticated upload/download byte round-trips passed. R Visual invoice preview, supplier PO PNG rendering/wrapping and OS file-sharing still require owner review. Supplier PNG controls offer supported share sheet or download plus open-chat fallback; no sending/delivery assertion. Real messaging is not automatic and was not used in tests.
- R New Inventory/Purchasing UI controls build successfully and call tested endpoints, but browser/keyboard/visual acceptance remains pending under the existing browser automation restriction. This is not new owner acceptance. Counted_stock includes reserved units in the saleable pool and excludes quarantine; legacy adjustment labels and the batch API now state the same definitions. Global archival/optional expiry workflows and supplier-specific item-reference search remain N outside the controls implemented here; wider checklist N items are not marked complete. Physical barcode/scanner/printer/drawer and real courier/WhatsApp provider verification remain external dependencies.
- V Current backend suite 90/90 and POS build passed. Website source unchanged; prior successful website build evidence retained, not rerun as new acceptance. Authenticated integration fixture STOCK-a115e87e: completed PO-2026-0012 (id19), sale ORD-2026-000077, partial review PO-2026-0013 (id20). Main SKU has 5 saleable units, supplier invoice balance 900, threshold reorder 3. Original two sold units cost 240, linked one-unit return cost 120. Additional 80 charge capitalized 50 and expensed 30; original-freight residual 20 expensed with zero extra payable; a separate real synthetic 0.01 charge revalues remaining stock by exactly one cent. Partial SKU has 3 saleable +2 quarantined, 1 ordered unit still outstanding.
- V API checks cover simultaneous receipt, location, transfer, quarantine, supplier note/payment, late-cost and import retries; changed/stale submissions; multi-row rollback; unknown-cost evidence; direct cost permission denial; JPG/PNG/PDF transfer; one successful and one rejected competing last-unit sale; original paid/FIFO values and report expense/method agreement. Unit fixtures updated only for added location/receipt metadata. New unit tests cover location consumption, malformed CSV and safe lost-response/reload keys.
- V Connected regression Journey aadd8cd5: ORD-2026-000075 accepted /076 cancelled, concurrent quote/order/accept/return/cancel with original amounts/FIFO and reservation protection passed. Collections regression COLLECT-948a2e6a (synthetic 2026-12-08; bills072/073) passed partial FIFO collection, cash/refund/count/movement retries, reversal dates, shortage revisions, permissions and Daily Summary agreement. Existing owner-accepted fixtures retained; new synthetic data not mistaken for historical business evidence.

Local review (one walkthrough):
1. Sign in at http://127.0.0.1:15222 using private ignored .print-test/review-login.json. Purchasing → Supplier balances/cost comparisons; filter STOCK-a115e87e. Open /purchasing/19 (PO-2026-0012): inspect original quantities, final shortage 2, supplier credit -200, payment/reversal, separate carrier obligations, late allocations and original-freight allocation with zero payable. Compare bill ORD-2026-000077 original FIFO/linked return. Do not record another payment merely to inspect history.
2. Open /purchasing/20 (PO-2026-0013): 3 saleable, 2 damaged, 1 outstanding. Inspect partial receiving fields and preview. For an optional synthetic final receipt, enter saleable now 1 with explanation; or explicitly classify the final missing unit as a final shortage. Quarantine never becomes saleable by completing the PO.
3. Inventory → Stock definitions/locations/quarantine/counts → filter STOCK-a115e87e. Main SKU: physical/sellable 5, reserved 0, reorder minimum 3; partial SKU: physical5, sellable3, quarantine2. Inspect batches/age/location and operation history. With an audit explanation, optional synthetic release/dispose/supplier-return of one partial quarantine unit should affect only the chosen disposition; release retains original acquisition cost, disposal creates a noncash expense, supplier return creates no automatic cash/credit. Transfers require a real available batch quantity and two different locations.
4. CSV preview example: sku,counted_stock,retail_price,low_stock_threshold followed by STOCK-a115e87e,5,550,8. Review unchanged physical quantity before optionally committing with an explanation. A stale preview must require reload. Positive quantity differences require evidenced actual unit cost and do not replace supplier receiving.
5. Purchasing → completed PO → View saved invoice / download. Generate supplier PO PNG and inspect long-name wrapping/readability. Use Download to review locally; sharing/chat buttons are optional user-operated external actions and need not be used for acceptance. No development message was sent. Reports → Collections on 2026-11-25 shows separate noncash losses/late expenses and actual purchase payments; unresolved return/historical cash evidence remains explicit, so do not expect an invented definitive closing balance.

Services/restart unchanged: POS/API http://127.0.0.1:15222; website http://127.0.0.1:15223. & .\scripts\restart-print-review.ps1 restarts only the identified local API. Website if needed: $env:LITTORA_REVIEW="1"; npm --prefix website run dev -- --host 127.0.0.1 --port 15223 --strictPort. Production-data rehearsal, actual historical reconciliation and later owner-operated Git/deployment remain separate. No commit, push, branch merge, production connection/deployment or real external messaging performed.

## Combined acceptance candidate — 2026-11-26

Current source is C:\Users\User\BABYSTORE-POS, main, HEAD 5952db32e68d66e204c4af644982d90503a57c6e. Checkpoints 1484320/7d1b2df/5952db3 remain intact. No staging, commit, push, merge, deployment, production connection or real courier/WhatsApp submission performed. Owner reports that the combined localhost review passed on2026-11-26. This records software walkthrough acceptance only; hardware/provider checks, unresolved historical evidence and production release gates remain separate. It does not authorize the agent to stage, commit, push or deploy.

The older checkpoint manifests, frozen patches, fixture references and test counts above are historical, not instructions to stage this candidate. Use only the final manifest/patch below. Original nine product images and unrelated local configuration are preserved. The obsolete review-prototype was unreferenced by the applications; its 22 tracked files are removed from the candidate, recoverable from HEAD and ignored .print-test/preserved-review-prototype-20261126.zip. Existing requirements/discovery documents remain. Neither archived branch code nor removed proposal previews count as a delivered application.

| Area | Implemented and API/unit verified | Awaiting combined review / exact limits |
|---|---|---|
| Billing/printing | Accepted bill workspace/shortcuts/payment-change handling preserved; original product/MRP/credit snapshots and later website-receipt history, safe return print DOM | New receipt wrapping, 58/80/A4 visible fields/copy/image/label calibration visually review. F3 and physical scanner/printer/drawer remain unverified; scanner prefix requirement below |
| Returns/FIFO | No cash for credit invoices: original debt reduced first; surplus exchanged/held once, with debt reduction excluded from exchange funding; mixed credit/COD held-money backing and dated recognition; original-cost collection rebasing, frozen original receipts and dated source-reversal exceptions verified. Targeted original-paid allocations and linked replacement credit retained; cross-batch FIFO, original-cost saleable returns; linked/unlinked quarantine/release/disposal, owner-approved payout and dated payout recovery; expired/unknown-cost release refused | New UI/exports/physical custody review; unsupported historical original sale, discount or cost evidence remains unknown. Unknown-cost unlinked goods cannot be sold |
| Inventory/Purchasing | Partial receipts/shortages/damage, charge preview quantity/value/weight/manual allocation, exact landed-cost cents, registered payer/operator, payment/reversal, separate third-party obligations, late costs without historical-profit rewrite; stock custody/locations/transfers/count/import/ageing/reorder/cost comparisons, separately labelled latest-receipt and next-FIFO costs; supplier references/archive/expiry; image/PDF attachments | UI/PO-image rendering/device sharing pending. Reorder is a minimum-threshold rule, not a validated forecast. Existing purchases enter actual net unit costs; no historical supplier-discount evidence is fabricated |
| Customers/loyalty/reminders | Saved customer eligibility, preserved original receipts/ledgers, fixed per-bill rounding and existing redemption rules; consent/due-date controls, >7-day remaining-debt queue, staff notices, dedupe/frequency/unsubscribe/logs | Expanded UI and marketing content/preferences review; no live sender/delivery callbacks. Missing agreed due dates or historical receipt attribution require evidence |
| Credit/COD/collections | Retained counter receipts, partial credit/website receipts, courier remittances/unapplied reuse, actual fees/deductions, dated reversals/refunds/cash closing; original FIFO recognition once; new accepted website COD obligation once; paid-to-courier creates no business cash | Existing accepted collection screens preserved; new website receipt/deduction/reconciliation UI review. Unknown original balances/costs/receipts do not become known zero |
| Fulfilment/delivery/settings | Accepted kilogram rates, packaging/boundaries/snapshots and independent status timeline preserved; owner delivery override audit; matching courier links/correction history; immutable disabled/mock parcel preparation/exception queue; central operational configuration | Real courier adapter/create-tracking-finalise and provider-compatible labels need documentation/access. Generic label has explicit actual parcel count and original COD evidence. No simulated preparation becomes a real shipment |
| Permissions/reports/dashboard | Shared cashier bill cap retained; delivery financial redaction; owner-only historical settlement/account histories; collection analytics, period/source/method/category drill-down, retained sold attributes, incremental derived refresh/history/quality; unsupported cost valuation unresolved; unsafe bulk historical rewrites refused | New charts/screens visual review; historical unknown category/identity/cost shown with limitations. No forecast asserted without adequate validated real history/model |
| Website | Existing content studio draft/preview/publish/restore, search/suggestions/combined filters/variant media/repeat/current quote/checkout/reservations retained and exercised; category templates, expired availability, image decoding/WebP/original preservation, published sitemap/robots wiring | New category definitions/values require truthful POS configuration, not generated product facts. Touch/keyboard/media playback/3D/reduced-motion/accessibility, SEO rendering and measured browser performance remain manual/unverified. Production sitemap needs reverse-proxy rule |

### Verification evidence (current)

- Backend 118/118 passed, zero failed/skipped; isolated doubles refuse normal database configuration in unit mode. Logs: ignored .print-test/release-unit.log. Both builds pass: .print-test/release-pos-build.log and release-web-build.log. Build sizes/times are not browser loading measurements.
- STOCK-3d22d6ce: PO-2026-0014 id21, partial PO-2026-0015 id22, sale ORD-2026-000095. Guarded API/DB regression passed partial/concurrent receiving, quarantine/shortage, transfers/FIFO/linked returns, supplier credits/payment reversal, late-cost cents, residual freight without extra payable, atomic import rollback/stale preview, cost evidence/permission and JPG/PNG/PDF round trips. Main SKU 5 saleable, supplier balance900; late80 split50 capitalised/30 expense. Partial SKU3 saleable/2 quarantine/1 outstanding.
- Journey a7d700db: ORD-2026-000204 accepted/FIFO/linked partial return and 205 cancelled. Server price400 ignores forged client price; tampered total rejected; duplicate/concurrent checkout/accept/return/cancel once, available/held stock protection and final physical3 verified.
- RELEASE-bfbbedb0: bills110/111, synthetic customer30, 2026-11-26. Optional category/name and mobile alias, original-cost quarantine/release, unlinked payout125/recovery without second stock movement, exact7 vs9-day reminders/partial-debt update/unsubscribe, supplier references/archive, disabled/mock parcel snapshots, website courier entitlement/customer-payment exclusion, owner-only delivery override, cashier historical-settlement/administration/report/response restrictions passed. Real messages0. Original settings restored after the run.
- RELFIN-aaade9e8: expiry sale201, original website order202 id435 and credit203. Expired sale/quote/return blocked; expiry-today eligible; stock hold/disposal, partial cash1200 tender1500/change300 plus bank800, concurrent retry/reversal/replacement receipt and stock unchanged passed. Original name/MRP/price/FIFO/credit snapshot survived edits/repayment; repeat uses current1500. Atomic opening import keeps missing cost NULL. Two unchanged reporting refreshes insert/update/retire0. Future reversal2026-11-27 is deliberately synthetic.
- SETTLE-0a2f31a2: courier bill225, credit226, return-credit courier replacement228, 2026-11-26. Merchandise4900+delivery600, partial1500, received2000/applied1000/unapplied1000 then reused once with zero extra cash; actual additional fee100, shortage100 left open until expressly approved zero-cash deduction; dependency/concurrent reversals restore4900 and net original FIFO/receipt recognition0. Credit repayment/reversal each once. Bulk balance rewriting refused; incomplete FIFO valuation remains NULL. Earlier depleted FIFO-VERIFY helper failed rather than being restocked/falsified; this committed test now owns fresh fixtures.
- KG-36b72321: bills100/102. Packaging1300/1301g boundary, missing weight, shared POS/web rate, immutable old charge, concurrent transitions, pickup Collected, staff/timestamps/correction and cross-screen permission/history checks passed.
- COLLECT-78b583d7: synthetic business date2026-12-14, bills229/230. Partial collections/FIFO, receipt/refund/count/movement retries, dated reversals, late-fact invalidation, final expected650/count640/shortage10 and Daily Summary agreement passed. Synthetic future dates are not assertions of actual business receipts.
- Nested website-receipt FIFO cost aliases are redacted in allowed older customer history; owner evidence retained. Shared cashier HTTP boundary fixture passed exact51785, equal timestamp/id tie-break, stop-before-exceeding/no skipping, previous-day/direct-ID/search/pagination/export, oversized newest, hidden totals and owner/admin unrestricted access. Synthetic cap records were cancelled and its test user disabled afterward; normal review data was not reset.
- Website HTTP draft isolation/stale-save/preview/publish/restore/republish passes; original published content restored. Final runtime smoke:23 authenticated endpoints,7 POS HTML routes,10 website routes including proxied sitemap/robots pass. HTML200 is not proof of interactive or visual behaviour.
- Schema-only snapshot reconstruction of42 exported tables through022–054 passes.50 unique active migration numbers (001–017,022–054),50 evidence-backed baseline records/audits with source/incomplete/013/conflict/drift/retry gates,25 post-upgrade read-only preflight result sets pass. Existing review DB741 required columns, enum members, optional category nullability and50 local effect hashes verified read-only. Local backups precede051–054; no reset or historical data backfill. Strict production fingerprints are not relaxed to match local nullable/collation variations.

- CREDIT-RETURN-9b505580: bills242/243/244/245/246. Debt-first Rs3000 owed minus500 =>2500; no cash; surplus only funds exchange/store credit; replacement paid separately, no automatic debt carry. Later collections/FIFO, original snapshots, duplicate requests, stale previews, stored credit once and source-reversal dating pass. These new-policy fixtures supersede the earlier carried-debt test expectations; old saved transactions remain unchanged.
- Local reproduction: isolated empty clone littora_stabilise_mwx0cymp of the42 supplied source definitions was upgraded through the guarded stabilise-local-review procedure twice. All50 effect baselines and ledger dates stayed unchanged on retry; FK dependencies/nullable category handled without resets or blind markings. This is schema reproduction, not production-data rehearsal.

- MIXED-RETURN-1d892003: bills231/232 partial remittance and deferred credit;233 discounted/full return;234/235 repayment/exchange/quarantine;236 concurrent return/remittance;237 deliberately missing historical split;239/240/241 multi-line exchange/residual store credit. API/DB checks pass: debt cancellation does not reduce courier entitlement; actual held-money evidence is separate from business cash; surplus issued/consumed once; fee, partial/full remittance, next-day recognition and later reversal retain original dates/costs; multi-line residual remains spendable; repayment reversals and mismatched-customer exchange refuse unsafe posting; both reporting screens agree. Synthetic27/28 dates are deliberate tests, not actual receipts.
- No schema change was needed for this continuation: new return, deferred-credit and reversal-date entries use existing audited inventory_operations JSON records. Migrations051–054 and the reviewed50-effect upgrade target are unchanged. Final schema read checks741 required columns/50 hashes; production-data rehearsal remains mandatory.

### One combined localhost walkthrough

POS/API http://127.0.0.1:15222; website http://127.0.0.1:15223. Private login only in ignored C:\Users\User\BABYSTORE-POS\.print-test\review-login.json; MySQL credentials only in ignored .print-test/client.cnf. Do not include either in screenshots, exports or Git. Reauthenticate after an API restart (the local JWT changes).

1. Inventory/Purchasing: open PO21/22 (STOCK-3d22d6ce). Expect main saleable5; partial receipt3 saleable/2 quarantine/1 outstanding, supplier900 balance, late80 allocation50 stock/30 expense. Review allocation previews, invoice attachments, original-cost history and warranty settings; unknown evidence stays unknown.
2. Website: search Journey a7d700db (current400), select/cart/quote/pickup. Existing204/205 show accept/return versus cancellation. A fresh test order must reserve stock, prevent POS overselling and deduct/release once. Review Studio draft/preview/publish/restore and media/appearance manually; no live messaging or courier submission.
3. Debt-first example: CREDIT-RETURN-9b505580 bill242 retains the original5000/paid2000 evidence and the first500 return reducing3000 debt to2500. Later collections and a second500 return leave customer store credit500 (balance -500). Bills243/244 show exchange replacement paid500 separately; no debt-reduction value funds it.
4. Mixed COD: MIXED-RETURN-1d892003 bills231/232. Customer balance0 after surplus500 is issued/spent; courier still owes250 after the recorded later remittance reversal. On2026-11-26 original231 net merchandise/FIFO0; replacement232 recognises250/FIFO50. On27 it recognises another250/50; on28 the dated reversal is -250/-50. The original partial business receipt200 and actual fee50 remain separate; customer payment1100 to courier is not business cash. Settlement preview distinguishes credit backing from remaining goods. Bill237 alone is deliberately blocked for missing historical split evidence.
5. Multi-line credit: bills239/240/241 show return1500, exchange credit500 plus residual store1000 spent once. Customer balance0, courier entitlement1400 fully settled, original merchandise/FIFO net0 and replacement bills total1500/FIFO300. Bills234/235 additionally show original repayment chargeback: debt200 restored and a dated reconciliation warning; original receipts remain unchanged.
6. Reports/Settings/printing: COLLECT-78b583d7 on synthetic2026-12-14 reconciles expected cash650/count640/shortage10; compare Daily Summary and supporting entries. Review new receipt return/business-date details, 58/80/A4 wrapping, labels/image exports, owner/cashier screens and warranty history. Physical scan/print/drawer, visual/touch/keyboard/media/accessibility/performance checks remain manual/pending. Leave live courier/WhatsApp disabled and warranty start policy unresolved. Existing shortcut guide remains in Billing (F3 requests drawer; hardware pending).

Restart only identified review services:
```powershell
Set-Location C:\Users\User\BABYSTORE-POS
& .\scripts\restart-print-review.ps1
# Only if the website is stopped; keep this terminal running:
$env:LITTORA_REVIEW="1"
npm --prefix website run dev -- --host 127.0.0.1 --port 15223 --strictPort
```
No normal production .env is used by the guarded review API. Unrelated local launcher/proxy overrides stay excluded; the required no-fixture-import launcher hunk is included.

### Exact omissions and release blockers

- R Mixed credit/COD return code is implemented and API-verified. Bill-specific reconciliation is still required when original loan/courier splits, original discounts/FIFO evidence, customer-to-courier payment proof or prior return allocations are missing/conflicting, or a later funding chargeback invalidates an already-used credit. No global unsettled-COD return block remains. This is an evidence gate, not an unavailable live provider integration.

- R New UI/visual/keyboard/touch/media playback/share-sheet/export/wrapping accessibility and actual browser loading/performance measurements are not verified by the current tool evidence. Prior owner acceptance is preserved, not extended to this candidate. Browser automation remains under the existing safety restriction; no bypass attempted.
- B Physical printer/scanner/drawer models/connections/media dimensions, scanner editor-prefix configuration, silent print/command delivery and scan-readability need actual hardware. Supported settings/templates exist; no hardware success asserted.
- B Real courier adapter, authenticated status mapping/webhook and official label/create-tracking-finalise flow are unavailable pending courier documentation, API/sandbox credentials and approved format. Real WhatsApp adapter, templates/account credentials/marketing approvals/callbacks are unavailable. Configuration, queue/mock snapshots and unavailable states work; live integration code is not represented as delivered or verified. No real development messages/submissions.
- B Warranty start-date policy still needs owner selection. Capability supports unresolved/sale/delivery/collection without inventing historical starts. Adequate real historical data/model acceptance is required for forecasting; only explicit threshold reorder rules are supplied.
- B Historical costs/negative or undocumented stock, opening balances, customer/courier obligations, payment conversions, original targeted discounts, original identity/category, supplier obligations and receipt/refund dates require original evidence. They are data questions, not permission to auto-fill or rewrite ledgers. Unlinked quarantine without original cost remains unavailable. Bulk "fix" actions refuse rewriting incomplete history.
- B Production-data backup/restore rehearsal remains required separately. No production rows or current VPS state were accessed. Schema-only success is insufficient production approval. Export fingerprint/database defaults/extra views/triggers/events/routines and historical013 candidates must be reviewed against the actual restored backup. Actual VPS checkout/service/upstream paths and external auto-deployment behaviour are not established by this local work.

### Live-database safety review — 2026-11-26

- V Owner-reported combined localhost walkthrough acceptance retained. Business logic and frontend sources remain unchanged. The focused safety checks below used only the isolated review runtime/disposable sentinel schemas; no production target or legacy fixture payload was run.
- V The candidate adds no persisted review/live database records, DB dumps, private exports, local databases, uploaded fixture media or .print-test files. Existing15 legacy SQL payloads are retained unchanged with target-guard headers, never executed at startup. Current source contains no removed startup credential; Git history/removal diff still exposes the old value. Keep the ignored frozen patch private and rotate the credential wherever still used.
- V Normal backend npm start is node src/server.js, frontend/website builds are Vite. These entrypoints do not invoke migrations, schema imports, seeds, reset scripts or test generators. The startup reminder worker can maintain real configured reminder queues; it does not seed synthetic sales. Reviewed manual deployment invokes only the explicit reviewed SQL/baseline gates. Actual external VPS service wrappers remain unverified; no production access occurred.
- FIXED legacy execution:15 retained SQL files require explicit scratch opt-in plus actual UUID/port/datadir/database checks before their first legacy statement. Production and the accepted review DB are refused, even with opt-in. Original SQL/schema payloads are unchanged. The allowlist/runner are scripts/local-fixture-safety.cjs and scripts/run-local-fixture.cjs; backend/sync_schema.js refuses non-scratch configuration before opening a pool and verifies actual identity before DDL. Review startup no longer imports fixtures. Normal production startup/deployment invokes none of these tools. Never use mysql --force.
- FIXED current-source credential:start-dev.ps1 reads private backend environment/configuration, contains no hardcoded DB credential and logs no values. PowerShell AST/removal checks passed without executing development startup. Git history was not rewritten. Owner must rotate the exposed credential wherever still used, including production if reused; no production credential was inspected or rotated.
- FIXED mutation-test target refusal:all11 HTTP test entrypoints require LITTORA_REVIEW_TESTS=1 and await the shared guard before the body/direct DB mutation. It independently checks MySQL UUID/schema/port/datadir, authenticates nonce-bound actual API pool identity before requests and forces redirect:error. API middleware refuses marked traffic in normal/production mode, missing proof and mismatched actual pools before route handlers. Ordinary application traffic is unchanged. Private key:.print-test/review-api.key (ignored). Loopback alone is not accepted.
- Explicit exception: scripts/baseline-reviewed-schema.cjs and backend/src/migrate.js are manual migration tools, not production-refusing tests. Baseline takes an explicit private target and --record writes only reviewed migration metadata after schema/hash/data gates. Generic migrate reads backend .env and can replay historical DML if unbaselined: never use it first on the live database.

#### Focused isolation checks and retained legacy sources

- Backend118/118 passed, including7 new isolation tests: missing opt-in/key/proof, production configuration, mismatched actual pools, non-review origins and redirects fail closed. Ordinary traffic remains unchanged.
- Actual isolated HTTP: independently verified database/API identity; missing-proof mutation403; valid proof reaches ordinary auth401; normal health200. No business mutation performed.
- All15 SQL guards refused the accepted review database even with valid opt-in/UUID/datadir. Missing opt-in and wrong UUID prevented sentinel insertion; only opted-in littora_fixture_2441b062e6 allowed a sentinel row. No legacy payload ran and no accepted review records were reset/imported. All15 payloads match committed source after newline normalization.
- PowerShell AST and credential-removal checks passed without running start-dev.ps1. Frontend sources are unchanged; accepted build evidence retained. Schema contract/50 migrations/approved upgrade SQL unchanged; guarded-source hashes are recorded separately, not asserted as a new production-data rehearsal.
- Set $env:LITTORA_REVIEW_TESTS="1" before HTTP integration scripts. Never copy .print-test/key/credentials/DBs/backups/logs into production. Normal review URLs and private-login location remain unchanged.

Guarded legacy SQL retained (not deleted):
- backend/reset_db.sql
- backend/seed_blog.sql
- backend/seed_website_demo.sql
- backend/fix_vps_data.sql
- backend/migrations/add_expense_tracking.sql
- backend/migrations/split_store_credit_pay_later.sql
- database/seed_demo_data.sql
- database/fix_credit_signs.sql
- scripts/print-fixtures.sql
- database/blog_data.sql
- database/blog_insert.sql
- database/babystore_schema.sql
- database/full_schema.sql
- database/full_sync.sql
- database/vps_schema_sync.sql

#### Every reviewed upgrade statement affecting existing table definitions

upgrade-schema.sql contains92 statements:45 CREATE TABLE,31 direct ALTER TABLE, and4 SET/PREPARE/EXECUTE/DEALLOCATE sequences. Its direct and dynamic branches contain ZERO business-row INSERT/UPDATE/DELETE/REPLACE/TRUNCATE/DROP/LOAD DATA/import commands. All45 new tables begin empty. The complete31 direct ALTER statements and4 conditional branches are enumerated below; line numbers refer to the unchanged upgrade SQL, not this checklist.

| SQL line | Direct DDL (each statement separately) |
|---|---|
| 6 | `ALTER TABLE quotations ADD COLUMN updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP` |
| 7 | `ALTER TABLE store_settings ADD COLUMN wa_notify_confirmed TINYINT(1) NOT NULL DEFAULT 0, ADD COLUMN wa_notify_shipped TINYINT(1) NOT NULL DEFAULT 0, ADD COLUMN wa_notify_delivered TINYINT(1) NOT NULL DEFAULT 0` |
| 10 | `ALTER TABLE store_settings ADD COLUMN receipt_paper ENUM('58mm','80mm','A4') NOT NULL DEFAULT '80mm'` |
| 15 | `ALTER TABLE store_settings ADD COLUMN receipt_width_mm SMALLINT UNSIGNED NULL, ADD COLUMN receipt_margin_mm TINYINT UNSIGNED NOT NULL DEFAULT 4, ADD COLUMN receipt_font_px TINYINT UNSIGNED NOT NULL DEFAULT 11, ADD COLUMN receipt_show_logo TINYINT(1) NOT NULL DEFAULT 1` |
| 23 | `ALTER TABLE store_settings ADD COLUMN label_width TINYINT UNSIGNED NOT NULL DEFAULT 60, ADD COLUMN label_height TINYINT UNSIGNED NOT NULL DEFAULT 40, ADD COLUMN label_gap TINYINT UNSIGNED NOT NULL DEFAULT 2, ADD COLUMN label_margin TINYINT UNSIGNED NOT NULL DEFAULT 2, ADD COLUMN label_columns TINYINT UNSIGNED NOT NULL DEFAULT 1, ADD COLUMN label_name TINYINT UNSIGNED NOT NULL DEFAULT 1, ADD COLUMN label_price TINYINT UNSIGNED NOT NULL DEFAULT 1, ADD COLUMN receipt_customer TINYINT UNSIGNED NOT NULL DEFAULT 1, ADD COLUMN receipt_cashier TINYINT UNSIGNED NOT NULL DEFAULT 1, ADD COLUMN receipt_contact TINYINT UNSIGNED NOT NULL DEFAULT 1` |
| 37 | `ALTER TABLE order_payments ADD COLUMN cash_tendered DECIMAL(10,2) NULL` |
| 38 | `ALTER TABLE orders ADD COLUMN receipt_coupon_code VARCHAR(100) NULL, ADD COLUMN receipt_coupon_amount DECIMAL(10,2) NULL` |
| 42 | `ALTER TABLE stock_batches ADD COLUMN purchase_order_item_id INT UNSIGNED NULL, ADD INDEX idx_receipt_line (purchase_order_item_id), ADD CONSTRAINT fk_stock_batch_po_item FOREIGN KEY (purchase_order_item_id) REFERENCES purchase_order_items(id)` |
| 59 | `ALTER TABLE order_items ADD COLUMN fifo_cost_total DECIMAL(16,2) NULL, ADD COLUMN refund_paid_amount DECIMAL(12,2) NULL` |
| 61 | `ALTER TABLE order_returns ADD COLUMN fifo_cost_total DECIMAL(16,2) NULL` |
| 68 | `ALTER TABLE order_items ADD COLUMN discount_allocation JSON NULL` |
| 106 | `ALTER TABLE purchase_orders ADD COLUMN finance_tracked TINYINT NOT NULL DEFAULT 0` |
| 110 | `ALTER TABLE purchase_orders ADD COLUMN submission_key VARCHAR(120) NULL UNIQUE, ADD COLUMN submission_hash CHAR(64) NULL` |
| 114 | `ALTER TABLE purchase_orders ADD COLUMN invoice_reference VARCHAR(100) NULL, ADD COLUMN invoice_date DATE NULL, ADD INDEX purchase_supplier_invoice (supplier_id,invoice_reference)` |
| 165 | `ALTER TABLE courier_remittances ADD business_receipt_date DATE NULL` |
| 166 | `ALTER TABLE courier_remittance_lines ADD courier_fee DECIMAL(12,2) NOT NULL DEFAULT 0, ADD other_deduction DECIMAL(12,2) NOT NULL DEFAULT 0, ADD deduction_reason VARCHAR(500) NULL, ADD retained_delivery DECIMAL(12,2) NOT NULL DEFAULT 0, ADD fifo_cost_total DECIMAL(14,2) NULL` |
| 175 | `ALTER TABLE courier_remittances ADD source_remittance_id INT UNSIGNED NULL, ADD CONSTRAINT fk_remittance_source FOREIGN KEY(source_remittance_id) REFERENCES courier_remittances(id)` |
| 204 | `ALTER TABLE users MODIFY role ENUM('owner','cashier','admin') NOT NULL DEFAULT 'cashier'` |
| 227 | `ALTER TABLE product_variants MODIFY cost_price DECIMAL(10,2) NULL DEFAULT NULL` |
| 228 | `ALTER TABLE stock_batches MODIFY unit_cost DECIMAL(10,2) NULL` |
| 233 | `ALTER TABLE credit_receipts ADD COLUMN recognized_fifo_cost DECIMAL(16,2) NULL` |
| 234 | `ALTER TABLE courier_remittance_lines ADD COLUMN recognized_fifo_cost DECIMAL(16,2) NULL` |
| 250 | `ALTER TABLE courier_remittance_lines ADD COLUMN recognized_deduction_cost DECIMAL(16,2) NULL` |
| 254 | `ALTER TABLE product_variants ADD COLUMN warranty_terms JSON NULL` |
| 255 | `ALTER TABLE order_items ADD COLUMN warranty_snapshot JSON NULL, ADD COLUMN warranty_serials JSON NULL, ADD COLUMN warranty_start_date DATE NULL` |
| 331 | `ALTER TABLE orders ADD COLUMN delivery_calculation JSON NULL, ADD COLUMN fulfilment_status VARCHAR(30) NULL` |
| 473 | `ALTER TABLE order_returns ADD COLUMN disposition VARCHAR(30) NULL` |
| 474 | `ALTER TABLE products MODIFY COLUMN category_id INT UNSIGNED NULL` |
| 479 | `ALTER TABLE stock_batches ADD COLUMN batch_reference VARCHAR(100) NULL, ADD COLUMN expires_on DATE NULL` |
| 480 | `ALTER TABLE order_items ADD COLUMN product_snapshot JSON NULL` |
| 515 | `ALTER TABLE orders ADD COLUMN credit_balance_snapshot JSON NULL` |

| SQL line | Conditional DDL branch (guarded by current metadata) |
|---|---|
| 130 | `SET @ddl = IF(EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='order_deliveries' AND column_name='settled'),'SELECT 1','ALTER TABLE order_deliveries ADD settled BOOLEAN NOT NULL DEFAULT FALSE')` |
| 132 | `SET @ddl = IF(EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='order_deliveries' AND column_name='settled_at'),'SELECT 1','ALTER TABLE order_deliveries ADD settled_at TIMESTAMP NULL')` |
| 149 | `SET @ddl = IF((SELECT column_type FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='customers' AND column_name='customer_type') = 'enum(''walk_in'',''loyalty'')','ALTER TABLE customers MODIFY customer_type ENUM(''walk_in'',''loyalty'',''courier'') NOT NULL DEFAULT ''walk_in''','SELECT 1')` |
| 239 | `SET @visibility_ddl = (SELECT IF(COUNT(*)=0, 'ALTER TABLE products ADD COLUMN show_on_website BOOLEAN NOT NULL DEFAULT TRUE', 'SELECT 1') FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='products' AND column_name='show_on_website')` |

Existing rows are retained, but DDL can populate newly added fields with defaults. Receipt/label/notification defaults are configuration values. finance_tracked=0 means legacy purchase finance is unproven. A newly added quotations.updated_at default can reflect migration time, not an evidenced historical edit. Conditional settled=false/show_on_website=true require settlement/visibility review if the columns were absent; existing columns/values are retained. New financial, FIFO, discount, identity, warranty, fulfilment and credit snapshots remain NULL where unknown. Making existing cost/category fields nullable does not convert existing zeros or invent actual costs. DDL commits implicitly; no transaction wrapper guarantees rollback.

#### Data writes outside the reviewed upgrade SQL — separate approval/evidence gates

1. Historical migration013 has one UPDATE joining order_payments to positive credit-issued ledger rows and changing store_credit to pay_later. It is deliberately NOT executed by the reviewed upgrade SQL. Its join alone does not prove the meaning/amount of each payment; review and approve exact historical rows from original evidence first. The baseline tool refuses unresolved candidates. Do not blindly replay013 or any legacy correction/reset SQL.
2. After all gates pass, baseline --record performs INSERT INTO migration_baseline_audit and INSERT INTO schema_migrations per verified migration (up to50 each); no orders, balances, stock or payments are changed. Existing unmatched baseline records are refused, not silently overwritten. These inserts record current effect verification, not historical execution dates.
3. No automatic business-data reconciliation is supplied. A restored production backup still requires individual reconciliation of original payment meanings/dates, FIFO quantities/costs and return allocations, opening/customer/supplier/courier balances, remittances/fees, pending reservations/expiry, duplicate mobiles, original discounts/warranty/status/identity and singleton settings. Unknown values stay unknown. Protect actual media/configuration and prove backup/restore/PITR before production SQL.

The identified code safety findings are fixed. Remaining gates are owner-controlled rotation wherever the exposed credential is still used, production-data backup/restore rehearsal and existing deployment/data decisions. No live DB replacement, test import or production-target test execution is authorized.

### Reviewed final commit candidate (owner actions only)

Safety code fixes are included. Complete any required exposed-credential rotation before publication; owner acceptance does not waive production-data/release gates. Base must remain5952db3 and index must be empty. Exact final manifest follows; D paths are obsolete prototype removals. Includes051–054, all current Inventory/Purchasing dependencies, newly wired sitemap/tracking helpers, safe configuration example and regression scripts. website/vite.config.js includes only the two new generic5001 sitemap/robots proxy entries in the frozen patch; it excludes the existing LITTORA_REVIEW API/uploads overrides. scripts/start-print-review.cjs includes only removal of fixture import; unrelated local Studio/PUBLIC_URL flags remain excluded/preserved. No credentials, DB backups/raw exports/uploads/private originals/builds/ignored helper state included.

<!-- final-candidate-files:start -->
M .gitignore
A backend/.env.example
M backend/fix_vps_data.sql
M backend/migrations/add_expense_tracking.sql
M backend/migrations/split_store_credit_pay_later.sql
M backend/reset_db.sql
M backend/seed_blog.sql
M backend/seed_website_demo.sql
M backend/src/controllers/courierController.js
M backend/src/controllers/insightController.js
M backend/src/controllers/orderController.js
M backend/src/controllers/productController.js
M backend/src/controllers/purchaseOrderController.js
M backend/src/controllers/reportController.js
M backend/src/controllers/settlementController.js
A backend/src/middleware/operationalDelivery.js
A backend/src/middleware/reviewIsolation.js
M backend/src/middleware/uploadMiddleware.js
A backend/src/models/archiveControls.js
M backend/src/models/cashDayModel.js
M backend/src/models/collectionModel.js
M backend/src/models/courierModel.js
A backend/src/models/creditReturnFunding.js
M backend/src/models/customerModel.js
M backend/src/models/dailySummaryModel.js
M backend/src/models/financialEngine.js
M backend/src/models/inventoryModel.js
A backend/src/models/inventoryOperations.js
M backend/src/models/orderModel.js
A backend/src/models/productImport.js
M backend/src/models/productModel.js
M backend/src/models/publicModel.js
M backend/src/models/purchaseOrderModel.js
M backend/src/models/refundEvidenceModel.js
A backend/src/models/releaseAnalytics.js
A backend/src/models/releaseSettings.js
A backend/src/models/reminders.js
M backend/src/models/reportModel.js
A backend/src/models/reportRefresh.js
A backend/src/models/returnControls.js
M backend/src/models/settlementModel.js
A backend/src/models/shipmentPreparation.js
A backend/src/models/stockControls.js
A backend/src/models/storeCreditApplication.js
A backend/src/models/websiteCollections.js
M backend/src/routes/customerRoutes.js
M backend/src/routes/insightRoutes.js
M backend/src/routes/inventoryRoutes.js
M backend/src/routes/koombiyoRoutes.js
M backend/src/routes/orderRoutes.js
M backend/src/routes/productRoutes.js
M backend/src/routes/publicRoutes.js
M backend/src/routes/purchaseFinance.js
M backend/src/routes/purchaseOrderRoutes.js
A backend/src/routes/purchasingControls.js
A backend/src/routes/releaseOperations.js
M backend/src/routes/reportRoutes.js
M backend/src/routes/settingsRoutes.js
M backend/src/routes/settlementRoutes.js
M backend/src/server.js
A backend/src/services/batchLocations.js
M backend/src/services/cartQuote.js
M backend/src/services/catalogAttributes.js
A backend/src/services/courierCreditReturns.js
A backend/src/services/courierEntitlement.js
A backend/src/services/courierReversalDate.js
A backend/src/services/fundingReversals.js
M backend/src/services/orderProgress.js
A backend/src/services/publicTracking.js
A backend/src/services/returnCreditBacking.js
A backend/src/services/stockExpiry.js
A backend/src/services/websiteSitemap.js
M backend/src/utils/counterCollections.js
A backend/src/utils/courierReturnCredit.js
A backend/src/utils/creditReturnMath.js
M backend/src/utils/fifo.js
M backend/src/utils/financialVisibility.js
M backend/src/utils/orderNotifier.js
M backend/src/utils/salesAccess.js
M backend/src/utils/settlementAllocation.js
M backend/src/utils/unifiedCollections.js
M backend/sync_schema.js
A backend/test/courierCreditReturns.test.cjs
A backend/test/courierReturnCredit.test.cjs
A backend/test/creditReturnMath.test.cjs
M backend/test/phase1.test.cjs
M backend/test/purchaseOrderNumber.test.cjs
A backend/test/releasePolicies.test.cjs
A backend/test/reviewIsolation.test.cjs
M backend/test/settlementAllocation.test.cjs
A backend/test/stockControls.test.cjs
M backend/test/unifiedCollections.test.cjs
M backend/test/variantInput.test.cjs
M database/babystore_schema.sql
M database/blog_data.sql
M database/blog_insert.sql
M database/fix_credit_signs.sql
M database/full_schema.sql
M database/full_sync.sql
A database/migrations/051_inventory_receiving_controls.sql
A database/migrations/052_release_workflows.sql
A database/migrations/053_batch_metadata_and_report_refresh.sql
A database/migrations/054_receipt_credit_snapshot.sql
M database/reviewed-upgrade/data-preflight.sql
M database/reviewed-upgrade/migration-review.json
M database/reviewed-upgrade/rehearsal.json
M database/reviewed-upgrade/upgrade-schema.sql
M database/seed_demo_data.sql
M database/vps_schema_sync.sql
M deployment/performance-cache.nginx.conf
M frontend/src/api/client.js
M frontend/src/components/CollectionReport.jsx
M frontend/src/components/PurchaseFinance.jsx
A frontend/src/components/PurchasingControls.jsx
M frontend/src/components/Receipt.jsx
A frontend/src/components/ReleaseControls.jsx
M frontend/src/components/ShippingLabel.jsx
A frontend/src/components/StockControls.jsx
M frontend/src/pages/Billing.jsx
M frontend/src/pages/Customers.jsx
M frontend/src/pages/Dashboard.jsx
M frontend/src/pages/Deliveries.jsx
M frontend/src/pages/Inventory.jsx
M frontend/src/pages/Orders.jsx
M frontend/src/pages/PurchaseOrderDetail.jsx
M frontend/src/pages/Purchasing.jsx
M frontend/src/pages/Reports.jsx
M frontend/src/pages/Settings.jsx
M frontend/src/pages/WebsiteFilters.jsx
A frontend/src/utils/inventorySubmission.mjs
A frontend/src/utils/stockCSV.mjs
M README.md
M REQUIREMENT-CHECKLIST.md
D review-prototype/app.js
D review-prototype/assets/diapers-xl.webp
D review-prototype/assets/diapers.webp
D review-prototype/assets/family-640.webp
D review-prototype/assets/family-960.webp
D review-prototype/assets/inter-400.woff2
D review-prototype/assets/inter-600.woff2
D review-prototype/assets/inter-700.woff2
D review-prototype/assets/littora-logo.webp
D review-prototype/assets/wipes.webp
D review-prototype/BRAND-REVISION.md
D review-prototype/brand.css
D review-prototype/build_preview.py
D review-prototype/category-controls.js
D review-prototype/desktop-preview.html
D review-prototype/facets.js
D review-prototype/facets.test.cjs
D review-prototype/index.html
D review-prototype/mobile-preview.html
D review-prototype/PROPOSAL.md
D review-prototype/README.md
D review-prototype/style.css
A scripts/local-fixture-safety.cjs
M scripts/print-fixtures.sql
M scripts/rehearse-schema-upgrade.cjs
A scripts/review-test-guard.cjs
A scripts/run-local-fixture.cjs
M scripts/stabilise-local-review.cjs
M scripts/start-print-review.cjs
M scripts/test-collections-cash.cjs
A scripts/test-credit-return-funding.cjs
M scripts/test-delivery-status.cjs
A scripts/test-inventory-purchasing.cjs
A scripts/test-mixed-credit-cod-returns.cjs
A scripts/test-release-accounting.cjs
A scripts/test-release-http.cjs
A scripts/test-release-permissions.cjs
A scripts/test-release-schema.cjs
A scripts/test-release-settlements.cjs
A scripts/test-release-workflows.cjs
M scripts/test-shopping-journey.cjs
A shared/categoryFilterTemplates.mjs
M start-dev.ps1
M website/index.html
M website/vite.config.js
<!-- final-candidate-files:end -->

Commit message: Complete debt-first credit returns and reconcile courier-backed collections

The ignored .print-test/final-release.patch freezes this candidate against5952db3, including new files/removals and the selective website proxy hunk. Do not use older checkpoint patches or git add . / git add -A. If any included source changes after freeze, review/regenerate before staging.
```powershell
Set-Location C:\Users\User\BABYSTORE-POS
if ((git --no-pager rev-parse --short=7 HEAD) -ne '5952db3') { throw 'Review changed base' }
if (@(git --no-pager diff --cached --name-only).Count) { throw 'Review pre-existing staged work' }
$expectedPatchHash=(Get-Content -LiteralPath .print-test/final-release.sha256 -Raw).Trim()
$actualPatchHash=(Get-FileHash -LiteralPath .print-test/final-release.patch -Algorithm SHA256).Hash
if ($actualPatchHash -ine $expectedPatchHash) { throw 'Candidate patch changed; review again' }
git apply --cached --check .print-test/final-release.patch
# Owner stages only after combined acceptance and patch/manifest review:
git apply --cached .print-test/final-release.patch
git --no-pager diff --cached --name-status
git --no-pager diff --cached --stat
git --no-pager diff --cached --check
git --no-pager diff --cached
# Only after the staged diff matches the reviewed manifest:
git commit -m "Complete debt-first credit returns and reconcile courier-backed collections"
```
No commands above have been staged/committed by the agent. Source tests/builds and schema rehearsal have passed with their stated limitations; this does not approve production deployment.

### Ordered manual publication, deployment and recovery

Do not execute production steps until combined local acceptance, restored production-data rehearsal, data decisions and backup/restore gates pass. Previous repository deployment findings are reused; absence of repository workflows never proves external auto-deployment absent. Owner must establish that pushing cannot trigger an unreviewed webhook/poller/service/scheduled deployment before any push. No repeated production investigation was performed here.

1. Obtain a consistent production DB backup plus matching code commit, uploads/private media and protected configuration, recording version/defaults/object inventory privately. Restore to a genuinely isolated database/host with external jobs/messages disabled. Do not put the backup in Git or restore over the local review database. Use the current candidate and verify the restored source matches the42-table reviewed fingerprint; if it differs, STOP and review/rehearse that source rather than relaxing hashes.
2. On that isolated restored backup, use a private connection JSON (host,port,user,password,database), never backend .env discovery. Run source check, apply reviewed upgrade SQL once, inspect partial DDL errors, run the25 post-upgrade diagnostics, reconcile013 row candidates using original evidence, then check/record baseline only after all gates pass. Reconcile actual counts/allocations/payment dates/balances independently, preserving unsupported values; no mass payment conversion or invented FIFO/settlement backfill. Repeat core sale/return/collection/permission workflows and restore recovery proof. Current local schema rehearsal is NOT this step.
```bash
# Owner; RESTORED isolated database only in this rehearsal:
node scripts/baseline-reviewed-schema.cjs "$BASELINE_CONFIG" --source
mysql --defaults-extra-file="$DB_CNF" "$DB_NAME" < database/reviewed-upgrade/upgrade-schema.sql
mysql --defaults-extra-file="$DB_CNF" "$DB_NAME" < database/reviewed-upgrade/data-preflight.sql
# STOP for any unresolved013 candidate/schema/data conflict; approve exact evidence first.
node scripts/baseline-reviewed-schema.cjs "$BASELINE_CONFIG"
node scripts/baseline-reviewed-schema.cjs "$BASELINE_CONFIG" --record
node scripts/baseline-reviewed-schema.cjs "$BASELINE_CONFIG"
```
The generated upgrade contains only reviewed missing effects022–054 plus missing legacy prerequisites; it is NOT safe for arbitrary newer/partial schemas. DDL commits implicitly. Never use mysql --force, canonical reset dumps, seed data, blind migration replays or fabricated evidence. A failed statement requires inspecting actual committed effects before a revised reviewed resume. The source gate refuses an already-upgraded source.

3. After owner local acceptance and external auto-deployment gate, perform the reviewed commit above. Obtain current remote main information manually; nothing here assumes current GitHub/VPS matches local HEAD. Do not force-push or blindly merge changed history.
```powershell
git --no-pager remote get-url origin
# Expected repository: Mohamed-Uwais/BABYSTORE_SYSTEM-.git
git fetch origin
git --no-pager log --left-right --oneline HEAD...origin/main
git merge-base --is-ancestor origin/main HEAD
if ($LASTEXITCODE -ne 0) { throw 'Review remote divergence; do not push/merge blindly' }
# Only after all release and external deployment gates above:
git push origin HEAD:main
git --no-pager rev-parse HEAD
```
4. On the VPS, owner identifies the actual existing checkout, running commit, service/process manager, API upstream, all writers/jobs/webhooks and protected environment/media paths. These values are not known from this local session; substitute verified values, do not guess service names. Freeze writers and take/verify a fresh matched final backup before replacing running code/dependencies. Capture an actual rollback commit and recovery point. A current VPS commit is not asserted here.
5. Owner retrieves exactly the approved commit into the existing VPS checkout using a clean, reviewed fast-forward (no reset/force; preserve private uploads/configuration). If checkout is dirty/diverged or production source fingerprint has changed since rehearsal, STOP. In maintenance, install locked dependencies separately and build both apps:
```bash
git fetch origin
git --no-pager status --short
git --no-pager log -1 --oneline
# Only after checking cleanliness/ancestry and recording the approved hash:
git merge --ff-only "$RELEASE_COMMIT"
npm --prefix backend ci
npm --prefix frontend ci
npm --prefix website ci
npm --prefix frontend run build
npm --prefix website run build
```
6. With writers still frozen, repeat the proven source check/upgrade/preflight/row-evidence reconciliation/baseline check+record against the explicitly verified production target. These are OWNER actions after successful restored-data rehearsal; the agent has not executed them. Do not run the generic migration runner first. Preserve broader historical enums/nulls; never mark unapplied file numbers just because some effects exist.50 baseline records are current-effect evidence, not invented historical execution dates.
7. Preserve real environment secrets; configure PUBLIC_URL to the actual storefront, WEBSITE_STUDIO_ENABLED=true for signed previews and a strong private JWT. Leave real messaging/courier modes unavailable until verified adapters/access exist. Configure required category values, weights/rates/packaging/sender/return settings using actual facts. Merge only the exact sitemap.xml/robots.txt reverse-proxy routes into the real storefront server block using its verified upstream (example in deployment/performance-cache.nginx.conf); do not replace existing virtual hosts. Validate nginx -t before owner reload. Preserve old fingerprinted frontend assets for open sessions.
8. Owner restarts only the identified application services and verifies login, owner/cashier boundaries, original receipt/history, controlled quote/reservation/accept-or-cancel/FIFO/linked return, partial credit/COD receipt/reversal, daily cash and sitemap/robots on the real domains. Inspect startup/error/DB logs without exposing secrets. Confirm provider modes and warranty policy are as intended. Hardware scan/print/drawer checks remain separate. Reopen writers only after successful verification and monitor exception/unresolved queues.
9. Recovery before reopening writers: restore the matched DB backup, protected files and recorded old code/builds together, validate, then restart the identified services. Code rollback alone cannot undo additive DDL/new financial facts. After new writes, restoring an old dump would lose transactions: coordinate PITR or evidence-backed reconciliation of intervening writes first. No automatic down-migration or history rewrite is supplied or implied.

### LF migration integrity follow-up — 2026-11-26

- Parent checkpoint `123dc45` preserved. No application behaviour changes. `.gitattributes` fixes LF for active migration SQL and reviewed SQL/JSON; the rehearsal generator rejects CR bytes and writes LF output with one final newline.
- Corrected 17 reviewed hashes (023–038 and 044). All 50 active migration files equal the parent Git blobs exactly; executable upgrade SQL is unchanged. No sidecar migrations or integrity bypasses.
- Fresh schema-only rehearsal: local MySQL 8.0.45, 42 supplied table definitions, schemas `littora_upgrade_mwxj4f3m_source` / `littora_upgrade_mwxj4f3m_target`. Existing review data untouched. The nine rehearsal gates passed; source/target fingerprints are unchanged. This is not production-data reconciliation.
- Clean candidate exports: Git Linux-style checkout (`core.autocrlf=false`, `core.eol=lf`), Windows checkout (`core.autocrlf=true`) and raw Git archive each verified all 50 exact-byte migration hashes and 33 upgrade hash headers. No reliance on unstaged migration copies. Native Linux runtime is unavailable (WSL not installed); Linux checkout byte behaviour was exercised through Git on Windows.
- The unchanged baseline CLI and upgrade SQL from the clean Linux-style export passed source verification, upgrade, target verification, 50 baseline/audit records and an idempotent record retry in new isolated schema `littora_upgrade_mwxjjt1m_export`. Retry preserved every baseline/audit row and timestamp. Modified exported migration bytes were rejected by the strict verifier before connection, then restored and rechecked.
- Follow-up manifest: `.gitattributes`; `scripts/rehearse-schema-upgrade.cjs`; `database/reviewed-upgrade/migration-review.json`; `database/reviewed-upgrade/rehearsal.json`; `database/reviewed-upgrade/upgrade-schema.sql`; `REQUIREMENT-CHECKLIST.md`. Real staging index remains untouched. Local-only `scripts/start-print-review.cjs` and `website/vite.config.js` are excluded and byte-preserved; ignored evidence/configuration under `.print-test` is excluded.
- Production backup/restore rehearsal on MySQL 8.0.46 and actual data reconciliation remain owner tasks. Known VPS facts supplied by owner: checkout `/var/www/babystore`, PM2 `pos-api` / `chatbot`, sudo MySQL authentication works, `/usr/bin/mysqldump` exists, Docker absent. No production command was executed here. Awaiting grouped read-only capacity, service-path, scheduled-writer and media/symlink facts before tailoring the executable backup/isolated-instance restore procedure. No maintenance has started.

### Historical financial reconciliation holds — 2026-11-29 follow-up candidate

- Owner-reported VPS evidence: matched backup `/var/backups/babystore/20261129T043846Z` passed; production writers resumed after 04:40:06–04:40:36 UTC maintenance. Separate MySQL 8.0.46 restore matched all 42 original table counts/checksums. Original-schema recovery proof passed. Rehearsal instance uses a dedicated OS identity/socket, no TCP/events, systemd filesystem restrictions and an additional named AppArmor profile; production's profile was not edited. The agent executed no VPS actions.
- Owner confirmed historical `store_credit` meant `pay_later`. Forty payment rows across 38 orders were flagged. Thirty-five orders matched debt amounts; Order47 showed distinct customer/courier accounts, not proven duplicate entries; Order71's two issuances reconcile. Orders9 and64 remain explicitly UNKNOWN. No balance, receipt, FIFO cost, historical date or ledger deletion is authorised to force agreement.
- V Local implementation: `scripts/reconcile-historical-credit.cjs` creates a private, owner-reviewed, exact-instance-bound plan. An explicit plan SHA256 is required for application. It snapshots original payments, ledger, account balances, items, returns and sale FIFO allocations. Only non-held payment labels may be classified; amounts/dates/balances/costs stay unchanged. Unknown orders retain their original labels under hashed holds. Operations/audits are atomic, source-change guarded and safe on identical/concurrent retry. Rehearsal plans cannot be replayed on production. No automatic startup/seed/reset action invokes this tool.
- V Existing `inventory_operations` stores classifications and holds; no new SQL migration or DDL is required. All 50 migration SQL bytes/hashes and source/target schema fingerprints remain unchanged. Baseline now requires a snapshot-verified enforced hold for every deferred013 candidate, still rejects uncovered/changed evidence, and explicitly records that historical013 DML was NOT executed for held rows. `financial_reconciliation_complete:false` remains visible. This is reviewed deferral, not proof of repaired history.
- V Backend/API enforcement: held orders and dependent customer/courier accounts block billing, credit repayments/reversals, returns/exchanges, adjustments, courier assignment/settlement and financial ledger mutations. Original bills/history remain readable. Recorded uncertain customer balances are labelled as recorded and the usable balance is NULL. Cashier restrictions remain; owner evidence endpoints exclude original snapshot/cost payloads from other users.
- V Reporting policy: documented money receipts remain separate; held merchandise/FIFO-profit allocations are excluded with reconciliation flags. Collections is explicitly incomplete, including undated hold facts. Dashboard/aggregate financial-report endpoints return409 while holds exist rather than publish unsupported totals. Affected courier balances/settlement amounts are unresolved. This deliberately limits functionality until evidenced resolution; it is not unrestricted financial acceptance.
- R POS UI: global warning and owner hold list, qualified order/payment status, unresolved customer balance, and receipt annotations preserving original recorded payment labels alongside audited classification. Production builds pass; manual visual/thermal-layout acceptance remains pending. No physical hardware/provider verification is claimed. No automatic hold-release control is supplied.
- V Final local evidence: 122/122 unit tests, zero skipped; 16 integration checks in `.print-test/historical-reconciliation-results.json`, log `.print-test/hold-integration.log`. A new guarded `littora_fixture_*` database is constructed from the reviewed schema-only JSON, never production rows. It reproduces unknown amounts, separate/shared courier accounts and split issuance. Tests cover atomic rollback, concurrent/idempotent application, target-instance binding, hold tamper refusal, unchanged balances/ledger/FIFO/NULL historical costs, authenticated HTTP restrictions, owner/cashier evidence access, preserved receipt labels, incomplete collection facts, and a successful unrelated cash checkout consuming one FIFO unit at its actual Rs150 cost. POS/website builds passed (`.print-test/hold-pos-build.log`, `hold-website-build.log`); these are not browser loading measurements.
- R Synthetic full POS review: `http://127.0.0.1:15224`; private login `.print-test/historical-review-login.json`. Restart only this extra local service using `node .print-test/start-historical-review.cjs` after stopping its recorded PID from `.print-test/historical-review-pid.txt` (verify process command first). This ignored helper uses only the verified scratch fixture and blocks outbound provider sockets. Existing15222/15223 review services/configuration are preserved. Walkthrough: open the hold warning and original `SYNTHETIC-HOLD-9` / `SYNTHETIC-HOLD-64` bills; affected balances must say unresolved, refund/repayment must be refused; `SYNTHETIC-HOLD-71` retains original payment-label evidence; aggregate financial reports must not show definitive totals. Unrelated cash billing remains available. Full browser automation was not performed.
- R VPS application of THIS follow-up remains pending. Do not use the uploaded4a0fbd5 code to record a deferral that only the new backend can enforce. First owner-review/commit/upload this candidate, extract matching code into the existing isolated rehearsal release and install locked dependencies without scripts. Do NOT rerun022–054: that isolated database is already upgraded. Create a NEW private reconciliation config with `environment:"isolated_rehearsal"`, explicit `socketPath`, `expected_datadir`, database and user. Run plan creation with the registered owner ID, explicit `--hold 9,64` and the owner evidence reason, review the private plan, then apply with its exact SHA256. Expected unchanged-source outcome:36 classified orders,2 held orders;37 payment labels classified and3 original payment rows deferred. These counts are expectations from owner evidence, not claimed VPS results. Re-run strict target/preflight checks and baseline check/record/retry; false financial-reconciliation completeness is expected and must not be concealed. Repeat recovery proof separately without overwriting this held copy. Any source/snapshot difference stops the procedure.
- B Production release still needs that new restored-data proof plus owner acceptance of the visible operational/report restrictions. For any later live upgrade: freeze writers, take a fresh matched backup, install/build the matching reviewed backend/frontend, create a NEW production-bound reviewed plan during maintenance (never reuse the rehearsal plan), and resume only with the guard-bearing backend active. Production reconciliation CLI requires explicit `environment:"production"` and `--production-confirm DATABASE` in addition to the approved plan SHA. Do not deploy only the baseline-script change or run legacy013 wholesale. Existing recovery procedure applies; code rollback alone cannot undo classifications/audits or subsequent financial writes.
- Preserved: committed checkpoints through4a0fbd5, product images, local-only `scripts/start-print-review.cjs` and `website/vite.config.js`. No stage/commit/push/merge/deploy, production connection, external message, or invented historical evidence. The final follow-up manifest/patch under ignored `.print-test` excludes all private configuration, credentials, databases, dumps, uploads and local helpers. Historical acceptance/test counts above remain dated evidence, superseded for this candidate by the current122/16 results.


### Owner-entered opening inventory — 2026-11-30 (not a deployment approval)

- Owner superseded historical batch selection with a forward-looking opening boundary. Parent `4bb68238c5eb302d5c6b0fadec8e3d5eb514bbc9` is unchanged. No staging, commit, push, production connection, maintenance or deployment was performed. Original images, private configuration and unrelated local edits are preserved.
- V (local): migration 055 is schema-only plus `INSERT IGNORE inventory_cutover(id=1)`. It does not change existing business stock, batches, orders, customers, receipts, payments or supplier obligations. The reviewed upgrade includes 51 migration hashes and 90 target table contracts. Do not replay the full upgrade on an already upgraded restored database: the rehearsal tool applies only missing 055 to its disposable clone and refuses incompatible/partial effects.
- V (local): owner-only Inventory opening UI/API activate a real current-date boundary, snapshot every legacy variant/batch/location with audit hashes, and retain all legacy receipt quantities, remaining balances, costs and dates. Activation does not zero product stock. Legacy batches are excluded from the new active pool by the recorded maximum batch ID. Each explicit owner entry journals its individual before/after stock value, quantity, observed date, optional exact count timestamp, movement evidence and cost evidence. No purchase, cash payment, supplier debt, stale-loss expense or historical COGS is created.
- V (local): unentered items are unavailable, pending-cost quantities retain NULL cost and remain unavailable, stock reports disclose pending openings, unentered physical quantities are unknown rather than zero. Ready items alone can sell. Paused opening mode blocks writes except authenticated owner opening actions/login; resume explicitly acknowledges pending items stay unavailable. Entry requires the owner's count-to-boundary movement reconciliation attestation. The old November 29 CSV is preserved and cannot establish an exact count time or a new live boundary.
- V (local): pending orders/active reservations block activation without cancellation or quantity changes. Resolve them explicitly before the real cutover. Pre-boundary returns cannot replenish legacy batches: use quarantine/disposal under existing financial-evidence rules. An inspected, cost-evidenced post-boundary return lot may enter a new active batch, retaining original paid/FIFO evidence. Pre-existing quarantine lots remain historical and cannot also be released into opening stock.
- V (local): direct legacy chatbot order creation/cancellation is disabled after activation, with POS/website fallback. Chatbot stock queries hide unentered items. Existing financial holds and unknown historical costs/balances remain unresolved; opening inventory is not financial reconciliation.
- Verification: backend 127/127; focused DB checks in ignored `.print-test/cutover-local-results.json`; guarded tool passed on `littora_fixture_openingtestmx2vetrp`, private output `.print-test/boundary-runner-mx2vetnl`; strict schema verification recorded false (no baseline writes), source checksums unchanged. Source copy preserves actual charset/collation, all column metadata and data checksums. MySQL explicit/default charset rendering is reproduced from hash-verified encoding hints; the baseline hash gate is unchanged, never bypassed. Focused read checks confirmed current FIFO quantities, pending availability/valuation disclosure and labelled legacy evidence. Both frontend builds passed; browser/physical hardware/provider acceptance is NOT claimed.
- R: run `scripts/rehearse-inventory-boundary.cjs` against the recorded isolated restored source using explicit socket, actual UUID/datadir and owner inputs. It never mutates that source; trials append only to a new disposable clone. The runner requires `simulation_only:true`; supplied counts model a hypothetical future opening, never assert current live quantities or a reconciled movement bridge. It refuses executable DB objects, production targets, failed schema/hash checks, pending reservations/orders, and unavailable website-test prerequisites. Courier/WhatsApp/network/hardware actions are blocked. No synthetic customers, seed/reset scripts or fixtures are inserted by the owner-run tool. Anonymous trial bills/returns exist only in its disposable clone and must never be imported into production.
- R: actual restored-data rehearsal, owner UI review, fresh matched cutover backup/count boundary and movement reconciliation remain prerequisites. Hardware/provider checks and unresolved warranty start-date policy are unchanged. Candidate `4bb6823` alone does not contain this follow-up.

Owner-run sequence after rehearsal acceptance (production commands remain gated, not authorised by this note):
1. Review/commit the follow-up manually, build/export an immutable release, and verify its exact hashes on VPS. Keep secrets, uploads, review inputs, clones, dumps and `.print-test` outside Git/release payload.
2. Pause identified production writers only for a scheduled matched backup and timestamped count boundary. Capture actual database defaults, database/code/media/configuration and recovery state. Preserve/resume services through the existing separate-session recovery mechanism. The old November 29 backup cannot be treated as the new opening boundary.
3. Restore the new backup to separate isolated storage/socket with events/networking/external jobs disabled. Apply only effects missing on that source under the reviewed schema procedure; retain actual defaults. Reapply historical financial holds only against freshly verified snapshots; do not reuse stale snapshot approvals or invent balances. Run strict baseline checks and the guarded opening rehearsal. Stop on any blocker; never import the rehearsal database into production.
4. Only after those results pass: under a new explicit maintenance window and fresh recovery backup, apply reviewed missing production schema effects, record their verified effects through the reviewed baseline procedure, install the reviewed code/builds without overwriting uploads/private configuration, and start only the POS API initially. Do not run the generic migration runner on the unbaselined live database.
5. Inventory → Owner opening inventory: activate today's boundary with the writers paused; enter saleable-pool packs excluding damaged/quarantine/expired goods, evidence each actual unit cost, keep unknown costs blank, record observed date and exact time only if known, and document count/movement reconciliation. No historical PO selection is required. Verify pending items are unavailable; explicitly resume ready items, then perform targeted login/history/Billing/website checks. Legacy chatbot checkout remains disabled after opening.
6. Recovery: before new live transactions, restore the matched pre-change database/code/media/configuration together if the schema/code release must be rolled back (DDL is not transactionally reversible). After any new live transactions, stop writers and preserve another full snapshot; do not restore the earlier backup over new business activity. Reconciliation/recovery is then required. No automatic downgrade, bulk zeroing or test-data import is permitted.

- Owner-reported restored-data result (2026-11-30): opening rehearsal passed at `/var/backups/babystore/20261129T043846Z/inventory-opening-rehearsal-20261130T062945Z`. This is owner-supplied execution evidence, not an agent production connection. The simulation-only release flag remains false by design. Fresh matched backup/live boundary, actual owner opening entries and remaining hardware/provider/browser limitations still apply; no production activation or deployment is recorded.
