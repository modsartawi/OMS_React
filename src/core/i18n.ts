import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import common from '@/locales/en/common.json'
import home from '@/locales/en/home.json'
import auth from '@/locales/en/auth.json'
import deliveries from '@/locales/en/deliveries.json'
import document from '@/locales/en/document.json'
import uaAdmin from '@/locales/en/ua-admin.json'
import authzAdmin from '@/locales/en/authz-admin.json'
import activeSessions from '@/locales/en/active-sessions.json'
import simulation from '@/locales/en/simulation.json'
// POS Simulation's Arabic is PARTIAL (BackOffice spec 4190, ticket 957): the Seat words only. Every key not in it
// falls back to English through `fallbackLng`, as the whole screen did before.
import simulationAr from '@/locales/ar/simulation.json'
import bonusBuyDownload from '@/locales/en/bonus-buy-download.json'
import bonusBuyInquiry from '@/locales/en/bonus-buy-inquiry.json'
import bonusBuyMaintenance from '@/locales/en/bonus-buy-maintenance.json'
// Ticket 932: only the sales-area words (spec 4096 story 3); the rest falls back to English.
import bonusBuyMaintenanceAr from '@/locales/ar/bonus-buy-maintenance.json'
// Bonus Buy Bulk Change (oms 958, BackOffice spec 4190): EN + AR throughout (story 48).
import bonusBuyBulkChange from '@/locales/en/bonus-buy-bulk-change.json'
import bonusBuyBulkChangeAr from '@/locales/ar/bonus-buy-bulk-change.json'
import coupons from '@/locales/en/coupons.json'
import notifications from '@/locales/en/notifications.json'
import broadcast from '@/locales/en/broadcast.json'
import callcenter from '@/locales/en/callcenter.json'
// The console's Arabic is PARTIAL (574 is its first key set, the location link): a key it has
// not translated falls back to English through `fallbackLng`, as the header sentence expects.
import callcenterAr from '@/locales/ar/callcenter.json'
import eligibility from '@/locales/en/eligibility.json'
import authorizations from '@/locales/en/authorizations.json'
// Release approval number (ticket 751, BackOffice spec 3342): its own namespace so it ships EN + AR
// (the two older Nphies namespaces are English only).
import approvalRelease from '@/locales/en/approval-release.json'
import approvalReleaseAr from '@/locales/ar/approval-release.json'
// Undispense (ticket 898, BackOffice spec 3208): EN + AR, as the release page.
import undispense from '@/locales/en/undispense.json'
import undispenseAr from '@/locales/ar/undispense.json'
// 🚩 `loy`, not `member` — a DELIBERATE deviation from "namespace == feature
// name" (spec 231, ticket 233). The feature is `member` under the new `loy`
// area, and `member` is too generic a name for a global namespace.
import loy from '@/locales/en/loy.json'
// The Collections area's ONE namespace (spec 249, ticket 253) — one feature, four
// screens and both documents share it, so every later slice ADDS keys here rather
// than minting a second namespace or re-registering this one.
import collection from '@/locales/en/collection.json'
// 🚩 `reports`, not `retail-invoice` — the AREA's name rather than the feature's,
// and the one deliberate departure from "namespace == feature name" in this wave
// (spec 261, ticket 263). The second report screen JOINS this namespace instead of
// minting another, so every later slice ADDS keys to `reports.json` and must not
// re-register it here. An unregistered namespace renders raw keys to users and no
// gate catches it, which is why this registration lands in the area's first slice.
import reports from '@/locales/en/reports.json'
// 🚩 `settlement`, and NOT the `collection` namespace above (spec 267, ticket 268).
// The accountant's screen shares the Collections area, its URL prefix and its access
// probe, but it is its OWN feature — so "namespace == feature name" applies plainly
// here, and 269–273 add their keys to `settlement.json`. Sharing `collection.json`
// would put a second feature's growth inside a namespace the inquiry feature owns.
import settlement from '@/locales/en/settlement.json'
// The shared attachments panel's OWN words (spec 324, ticket 326) — the panel lives in
// `core/attachments`, not in a feature, so its namespace is named for it rather than for a
// feature. Only words that name no owner live here; a caller's words (the slip drawer's
// "slip", the order tab's "prescription") stay in the caller's namespace and are passed in.
import attachments from '@/locales/en/attachments.json'
// Central invoicing (BackOffice spec 2094, ticket 332). Namespace == the bulk screen's feature
// name (`features/oms/central-invoice`), and `core/central-invoice` — the delivery page's dialog
// and the verdict pill both features draw — speaks in it too, so a verdict reads the same in both.
import centralInvoice from '@/locales/en/central-invoice.json'
// 🚩 The first Arabic strings (BackOffice 2422): Mark delivered's reasons, refusals and
// dialog, so they ship with the feature rather than in a later sweep. A PARTIAL namespace —
// `lng` stays `en`, and once Arabic is switched on every key not in it falls back to English.
import documentAr from '@/locales/ar/document.json'
// Deliveries' Arabic is PARTIAL: only the LF returns queue's keys (ticket 764, spec 759 story 16). The
// rest of the list falls back to English through `fallbackLng`, as it did before this bundle existed.
import deliveriesAr from '@/locales/ar/deliveries.json'
// The Order / ERX list (ticket 786, BackOffice spec 3389) — namespace == feature name, Arabic in full.
import orders from '@/locales/en/orders.json'
import ordersAr from '@/locales/ar/orders.json'
// Donor requests (spec 430, ticket 431) — the first of the wave's five OMS screens. Namespace ==
// feature name; it ships its Arabic strings beside its English ones.
import donorRequests from '@/locales/en/donor-requests.json'
import donorRequestsAr from '@/locales/ar/donor-requests.json'
// Document payments (spec 430, ticket 433). Namespace == feature name, English and Arabic together.
import documentPayments from '@/locales/en/document-payments.json'
import documentPaymentsAr from '@/locales/ar/document-payments.json'
// Failed donor transfers (spec 430, ticket 434). Namespace == feature name, English and Arabic together.
import failedDonorTransfers from '@/locales/en/failed-donor-transfers.json'
import failedDonorTransfersAr from '@/locales/ar/failed-donor-transfers.json'
// Cities & districts (spec 430, ticket 436). Namespace == feature name, English and Arabic together.
import geography from '@/locales/en/geography.json'
import geographyAr from '@/locales/ar/geography.json'
// Document source users (spec 430, ticket 438). Namespace == feature name, English and Arabic together.
import documentSourceUsers from '@/locales/en/document-source-users.json'
import documentSourceUsersAr from '@/locales/ar/document-source-users.json'
// Coupons (spec 2463, tickets 439/440): a PARTIAL Arabic namespace — the delete and result-download
// strings only; every older coupons key falls back to English.
import couponsAr from '@/locales/ar/coupons.json'
// Material search (BackOffice spec 2544, ticket 451) — the Materials area's first namespace, English
// and Arabic together. It also holds the area's shared words: the menu group and all three leaf
// labels (`menu.*`), and the stock-cap refusal `@/core/materials/stock-cap` names.
import materialsSearch from '@/locales/en/materials-search.json'
import materialsSearchAr from '@/locales/ar/materials-search.json'
// Stock check (BackOffice spec 2544, ticket 453) — English and Arabic together.
import materialsStockCheck from '@/locales/en/materials-stock-check.json'
import materialsStockCheckAr from '@/locales/ar/materials-stock-check.json'
// GS1 check (BackOffice spec 2544, ticket 454) — English and Arabic together.
import materialsGs1Check from '@/locales/en/materials-gs1-check.json'
import materialsGs1CheckAr from '@/locales/ar/materials-gs1-check.json'
// Material detail (BackOffice spec 2544, ticket 452) — English and Arabic together.
import materialsDetail from '@/locales/en/materials-detail.json'
import materialsDetailAr from '@/locales/ar/materials-detail.json'
// The store sync console (spec 444, ticket 445). Namespace == feature name, and ENGLISH ONLY by
// ruling (BackOffice 2522 §3): there is no `ar` bundle, so Arabic falls back to these strings.
// 446–449 add their keys here rather than minting a second namespace.
import syncConsole from '@/locales/en/sync-console.json'
// …and a PARTIAL Arabic bundle since BackOffice spec 3913 (ticket 900): the disabled-store words only. Every key
// not in it still falls back to English through `fallbackLng`, as the whole console did before.
import syncConsoleAr from '@/locales/ar/sync-console.json'
import dataSync from '@/locales/en/data-sync.json'
// DataSync's Arabic is PARTIAL (spec 863: the jobs list's store search and failure-reason filter, ticket 867, and the re-run words,
// ticket 864); every key not in it falls back to English through `fallbackLng`.
import dataSyncAr from '@/locales/ar/data-sync.json'
// The SAP export console (BackOffice spec 2579, ticket 461). Namespace == feature name, and ENGLISH
// ONLY like the sync console (spec 2579 Out of Scope: no Arabic UI), so there is no `ar` bundle.
// 462–465 add their keys here rather than minting a second namespace.
import sapExportConsole from '@/locales/en/sap-export-console.json'
// Deliverect stores (BackOffice spec 2615, ticket 477) — the Deliverect area's first namespace, English
// and Arabic together. It also holds the area's shared words: the menu group and all four leaf labels
// (`menu.*`), and the reason dialog `@/core/deliverect/ReasonDialog` draws for every Deliverect write.
import deliverectStores from '@/locales/en/deliverect-stores.json'
import deliverectStoresAr from '@/locales/ar/deliverect-stores.json'
// Deliverect orders monitor (ticket 478), English and Arabic together.
import deliverectOrders from '@/locales/en/deliverect-orders.json'
import deliverectOrdersAr from '@/locales/ar/deliverect-orders.json'
// Deliverect catalog — the whitelist and platform exclusions (ticket 479), English and Arabic together.
import deliverectCatalog from '@/locales/en/deliverect-catalog.json'
import deliverectCatalogAr from '@/locales/ar/deliverect-catalog.json'
// Deliverect delivery platforms and terms (ticket 482), English and Arabic together.
import deliverectTerms from '@/locales/en/deliverect-terms.json'
import deliverectTermsAr from '@/locales/ar/deliverect-terms.json'
// HungerStation stores (BackOffice spec 3028, ticket 551) — the HungerStation area's first namespace,
// English and Arabic together. It also holds the area's shared words: the menu group and all three
// leaf labels (`menu.*`), the 555/556 placeholders, and the reason dialog
// `@/core/hungerstation/ReasonDialog` draws for every HungerStation write.
import hungerstationStores from '@/locales/en/hungerstation-stores.json'
import hungerstationStoresAr from '@/locales/ar/hungerstation-stores.json'
// HungerStation materials (BackOffice spec 3028, ticket 555). Namespace == feature name, English and
// Arabic together. The reason dialog's chrome stays in `hungerstation-stores` (the area's binding).
import hungerstationMaterials from '@/locales/en/hungerstation-materials.json'
import hungerstationMaterialsAr from '@/locales/ar/hungerstation-materials.json'
// HungerStation orders monitor (ticket 556), English and Arabic together.
import hungerstationOrders from '@/locales/en/hungerstation-orders.json'
import hungerstationOrdersAr from '@/locales/ar/hungerstation-orders.json'
// HungerStation promotions (BackOffice spec 3201, ticket 665), English and Arabic together.
import hungerstationPromotions from '@/locales/en/hungerstation-promotions.json'
import hungerstationPromotionsAr from '@/locales/ar/hungerstation-promotions.json'
// Hybris stock sync (BackOffice spec 3447, ticket 847) — the Hybris stock area's first namespace,
// English and Arabic together. It also holds the area's shared words: the menu group and its leaves
// (`menu.*`), the mode banner (`mode.*`), and the reason dialog `@/core/hybris-stock/ReasonDialog`
// draws for every Hybris stock write.
import hybrisStockStores from '@/locales/en/hybris-stock-stores.json'
import hybrisStockStoresAr from '@/locales/ar/hybris-stock-stores.json'
// Hybris stock materials (ticket 848), English and Arabic together. The reason dialog's chrome stays in
// `hybris-stock-stores` (the area's binding).
import hybrisStockMaterials from '@/locales/en/hybris-stock-materials.json'
import hybrisStockMaterialsAr from '@/locales/ar/hybris-stock-materials.json'
// Hybris stock push log (ticket 849), English and Arabic together.
import hybrisStockPushes from '@/locales/en/hybris-stock-pushes.json'
import hybrisStockPushesAr from '@/locales/ar/hybris-stock-pushes.json'
// Delivery statistics (BackOffice brief 2641, ticket 484). Namespace == feature name, English and
// Arabic together. 485–487 add their keys here rather than minting a second namespace.
import deliveryStatistics from '@/locales/en/delivery-statistics.json'
import deliveryStatisticsAr from '@/locales/ar/delivery-statistics.json'
import dispatchScorecard from '@/locales/en/dispatch-scorecard.json'
import dispatchScorecardAr from '@/locales/ar/dispatch-scorecard.json'
// The sourcing advisor's old order link (ticket 974, BackOffice 4397; the old advisor pages of ticket 738 are gone).
// Namespace == feature name, English and Arabic together.
import sourcingOrderLink from '@/locales/en/sourcing-order-link.json'
import sourcingOrderLinkAr from '@/locales/ar/sourcing-order-link.json'
// Sourcing simulator (BackOffice spec 4354, ticket 962). Namespace == feature name, English and Arabic together.
import sourcingSimulator from '@/locales/en/sourcing-simulator.json'
import sourcingSimulatorAr from '@/locales/ar/sourcing-simulator.json'
import sourcingResults from '@/locales/en/sourcing-results.json'
import sourcingResultsAr from '@/locales/ar/sourcing-results.json'
import sourcingRecord from '@/locales/en/sourcing-record.json'
import sourcingRecordAr from '@/locales/ar/sourcing-record.json'
// Weight sets (BackOffice spec 4354, ticket 967): the sets and versions, the candidate log, the marking screen.
import sourcingSets from '@/locales/en/sourcing-sets.json'
import sourcingSetsAr from '@/locales/ar/sourcing-sets.json'
// Sourcing planner data (BackOffice spec 4354, ticket 968). Namespace == feature name, English and Arabic together.
import sourcingPlanner from '@/locales/en/sourcing-planner.json'
import sourcingPlannerAr from '@/locales/ar/sourcing-planner.json'
// Pick support (BackOffice brief 2691, ticket 496). Namespace == feature name, English and Arabic
// together. `core/pick-support` — the diagnosis panel Document Details also draws (499) — speaks in
// it too, the `central-invoice` precedent. 497–499 add their keys here rather than minting another.
import pickSupport from '@/locales/en/pick-support.json'
import pickSupportAr from '@/locales/ar/pick-support.json'
// A donor request's codes in words (ticket 672, BackOffice spec 3242): `core/oms/donor-words` owns this namespace,
// so the donor request grid, the Delivery activity spine and the Pick support timeline say a hook reason alike.
import donorWords from '@/locales/en/donor-words.json'
import donorWordsAr from '@/locales/ar/donor-words.json'
// Serial refusals (BackOffice spec 3049 / ticket 3065, ticket 573). Namespace == feature name, English and Arabic together.
import serialRefusals from '@/locales/en/serial-refusals.json'
import serialRefusalsAr from '@/locales/ar/serial-refusals.json'
import bupaLineOutcomes from '@/locales/en/bupa-line-outcomes.json'
import bupaLineOutcomesAr from '@/locales/ar/bupa-line-outcomes.json'
// Expired approval picks (BackOffice spec 3849 / ticket 3874). Namespace == feature name, English and Arabic together.
import expiredApprovalPicks from '@/locales/en/expired-approval-picks.json'
import expiredApprovalPicksAr from '@/locales/ar/expired-approval-picks.json'
// The held-stock reports (BackOffice spec 3849 / ticket 3873). Namespace == feature name, English and Arabic together.
import heldStockReport from '@/locales/en/held-stock-report.json'
import heldStockReportAr from '@/locales/ar/held-stock-report.json'
// HQ's daily list of holds that should have ended (BackOffice spec 3849 / ticket 3872). Namespace == feature name, English and Arabic together.
import holdDailyList from '@/locales/en/hold-daily-list.json'
import holdDailyListAr from '@/locales/ar/hold-daily-list.json'
import storeStages from '@/locales/en/store-stages.json'
import storeStagesAr from '@/locales/ar/store-stages.json'
// Stock health (oms 912, BackOffice spec 4011). Namespace == feature name, English and Arabic together; the Arabic reasons
// are keyed by signal + verdict (the server sends English only).
import stockHealth from '@/locales/en/stock-health.json'
import stockHealthAr from '@/locales/ar/stock-health.json'
import demandPlanningRuns from '@/locales/en/demand-planning-runs.json'
import demandPlanningRunsAr from '@/locales/ar/demand-planning-runs.json'
// Demand planning's other orders (BackOffice spec 4716, oms 1035-1038): its own namespace, beside spec 4715's.
import demandPlanningOtherOrders from '@/locales/en/demand-planning-other-orders.json'
import demandPlanningOtherOrdersAr from '@/locales/ar/demand-planning-other-orders.json'
// Dead stock (BackOffice spec 4802, oms 1051-1052): its own namespace, so other specs' edits to the demand planning locale do not collide.
import demandPlanningDeadStock from '@/locales/en/demand-planning-dead-stock.json'
import demandPlanningDeadStockAr from '@/locales/ar/demand-planning-dead-stock.json'
// Special requests (BackOffice spec 4780, oms 1047 / 1048): the `special-requests` area's words, English and Arabic together.
import specialRequests from '@/locales/en/special-requests.json'
import specialRequestsAr from '@/locales/ar/special-requests.json'
// Store targets (BackOffice spec 4974, oms 1064): the `store-targets` area's words, English and Arabic together.
import storeTargets from '@/locales/en/store-targets.json'
import storeTargetsAr from '@/locales/ar/store-targets.json'
// Store targets' month (BackOffice spec 4974, oms 1063): the target owner's month, a store's month, corrections, my target.
import storeTargetMonths from '@/locales/en/store-target-months.json'
import storeTargetMonthsAr from '@/locales/ar/store-target-months.json'
// Field visits (BackOffice spec 4966, oms 1061): the `field-visits` area's words, English and Arabic together.
import fieldVisits from '@/locales/en/field-visits.json'
import fieldVisitsAr from '@/locales/ar/field-visits.json'
// Stock console (oms 940, BackOffice spec 4157). Namespace == feature name, English and Arabic together.
import stockConsole from '@/locales/en/stock-console.json'
import stockConsoleAr from '@/locales/ar/stock-console.json'
// Organisation (BackOffice spec 4456; oms 1001-1005): the hierarchy board and store duty, English and Arabic together.
import hierarchyBoard from '@/locales/en/hierarchy-board.json'
import hierarchyBoardAr from '@/locales/ar/hierarchy-board.json'
import storeDuty from '@/locales/en/store-duty.json'
import storeDutyAr from '@/locales/ar/store-duty.json'
// Store card (BackOffice spec 4682, ticket 4685).
import storeCard from '@/locales/en/store-card.json'
import storeCardAr from '@/locales/ar/store-card.json'
// Mini POS (oms 927, BackOffice spec 4063): the operations lead's three screens. Namespace == feature name, English and
// Arabic together; the menu group's labels live in `mini-pos-assignments` (the area's first namespace).
import miniPosAssignments from '@/locales/en/mini-pos-assignments.json'
import miniPosAssignmentsAr from '@/locales/ar/mini-pos-assignments.json'
import miniPosStores from '@/locales/en/mini-pos-stores.json'
import miniPosStoresAr from '@/locales/ar/mini-pos-stores.json'
import miniPosItems from '@/locales/en/mini-pos-items.json'
import miniPosItemsAr from '@/locales/ar/mini-pos-items.json'
// The Mini POS scorecard (oms 930, BackOffice 4075): the panel's money test and the weekly review, English and Arabic.
import miniPosScorecard from '@/locales/en/mini-pos-scorecard.json'
import miniPosScorecardAr from '@/locales/ar/mini-pos-scorecard.json'
import priceCommandCenter from '@/locales/en/price-command-center.json'
import priceCommandCenterAr from '@/locales/ar/price-command-center.json'
import decisions from '@/locales/en/decisions.json' // oms 1057
import decisionsAr from '@/locales/ar/decisions.json'
// Wasfaty (BackOffice spec 5005, oms 1066): one namespace per screen, English and Arabic together. `wasfaty-erxs` also
// holds the area's menu group label (`menu.group`); each leaf's label lives in its own screen's namespace.
import wasfatyErxs from '@/locales/en/wasfaty-erxs.json'
import wasfatyErxsAr from '@/locales/ar/wasfaty-erxs.json'
import wasfatyApprovals from '@/locales/en/wasfaty-approvals.json'
import wasfatyApprovalsAr from '@/locales/ar/wasfaty-approvals.json'
import wasfatyStores from '@/locales/en/wasfaty-stores.json'
import wasfatyStoresAr from '@/locales/ar/wasfaty-stores.json'
import wasfatyStaff from '@/locales/en/wasfaty-staff.json'
import wasfatyStaffAr from '@/locales/ar/wasfaty-staff.json'
import wasfatyItemBlocks from '@/locales/en/wasfaty-item-blocks.json'
import wasfatyItemBlocksAr from '@/locales/ar/wasfaty-item-blocks.json'
import wasfatyItemBlockImport from '@/locales/en/wasfaty-item-block-import.json'
import wasfatyItemBlockImportAr from '@/locales/ar/wasfaty-item-block-import.json'
import wasfatyDrugs from '@/locales/en/wasfaty-drugs.json'
import wasfatyDrugsAr from '@/locales/ar/wasfaty-drugs.json'
// Wasfaty+ orders (BackOffice spec 5048, oms 1071).
import wasfatyPlusOrders from '@/locales/en/wasfaty-plus-orders.json'
import wasfatyPlusOrdersAr from '@/locales/ar/wasfaty-plus-orders.json'
import commandCenter from '@/locales/en/command-center.json'
import commandCenterAr from '@/locales/ar/command-center.json'
// BackOffice spec 4504 (ticket 4509): Promotion performance, English and Arabic together (the page switches between them).
import promotionPerformance from '@/locales/en/promotion-performance.json'
import promotionPerformanceAr from '@/locales/ar/promotion-performance.json'
import shoppers from '@/locales/en/shoppers.json'
import shoppersAr from '@/locales/ar/shoppers.json'
// Insurance pattern cases (oms 922-924, BackOffice spec 4050): the `insurance` area's one feature, `patterns`. Its
// namespace also holds the area's words (the menu group and its leaves). English and Arabic together; 923 and 924 add
// their keys here rather than minting another namespace.
import insurancePatterns from '@/locales/en/insurance-patterns.json'
import insurancePatternsAr from '@/locales/ar/insurance-patterns.json'
// 4569 · Bupa Care Connect (BackOffice spec 4563)
import careConnect from '@/locales/en/care-connect.json'
import careConnectAr from '@/locales/ar/care-connect.json'
// 4567 · Tawuniya referrals (BackOffice spec 4563)
import insuranceReferrals from '@/locales/en/insurance-referrals.json'
import insuranceReferralsAr from '@/locales/ar/insurance-referrals.json'
// 1012 · Insurance invoices (BackOffice spec 4649)
import insuranceInvoices from '@/locales/en/insurance-invoices.json'
import insuranceInvoicesAr from '@/locales/ar/insurance-invoices.json'
// Insurance invoice cancellation (BackOffice spec 4960, oms 1060): the store's requests, the team's list, figures, reasons; English and Arabic.
import insuranceCancellation from '@/locales/en/insurance-cancellation.json'
import insuranceCancellationAr from '@/locales/ar/insurance-cancellation.json'
// POS transactions (oms 1013, BackOffice spec 4695): EN + AR throughout.
import posTransactions from '@/locales/en/pos-transactions.json'
import posTransactionsAr from '@/locales/ar/pos-transactions.json'
// Parked returns (BackOffice spec 4212, ticket 4224): the `returns` area's first feature, `parked-returns`. Its namespace
// also holds the area's words (the menu group and its leaves). English and Arabic together.
import parkedReturns from '@/locales/en/parked-returns.json'
import parkedReturnsAr from '@/locales/ar/parked-returns.json'
// Return pincode (BackOffice spec 4536, ticket 4541): the `returns` area's second feature, `return-pincode`. English and
// Arabic together.
import returnPincode from '@/locales/en/return-pincode.json'
import returnPincodeAr from '@/locales/ar/return-pincode.json'
// The insurance-rules area (BackOffice spec 3126, oms 607): every one of its namespaces, English and Arabic,
// is registered in `@/core/insurance-rules/locales` — a later slice edits THAT file, never this one.
import { INSURANCE_RULES_AR, INSURANCE_RULES_EN, INSURANCE_RULES_NS } from '@/core/insurance-rules/locales'
// Rule campaigns (BackOffice spec 2737, ticket 501) — the Campaigns area's list and workspace. ENGLISH
// ONLY by ruling for this wave: the UI's Arabic chrome is a later pass, so there is no `ar` bundle.
// (A campaign's own names and messages ARE bilingual — they are data the marketer enters, not keys.)
// 502–512, 515 and 516 add their keys to `campaign-workspace` rather than minting more namespaces.
import campaigns from '@/locales/en/campaigns.json'
import campaignWorkspace from '@/locales/en/campaign-workspace.json'
// Campaigns ▸ Priority (ticket 513) — its own namespace, English only by the same ruling.
import campaignPriority from '@/locales/en/campaign-priority.json'
import ruleSimulator from '@/locales/en/rule-simulator.json'
// Campaigns ▸ Sessions (ticket 518): support's view of the customer sessions, English only too.
import ruleSessions from '@/locales/en/rule-sessions.json'
// Campaigns ▸ Coupon finder and Customers (ticket 519): support's look-ups, English only too.
import couponFinder from '@/locales/en/coupon-finder.json'
import ruleCustomers from '@/locales/en/rule-customers.json'
// Admin ▸ Store engine switch (ticket 517): HQ flips a store's promotion engine, English only too.
import engineSwitch from '@/locales/en/engine-switch.json'
// Campaigns ▸ Campaign upload (ticket 530; 531 and 532 add their keys here): English only too.
import campaignUploads from '@/locales/en/campaign-uploads.json'
// The Promotions list and a promotion's page (ticket 534, BackOffice brief 2848): the rule engine's
// promotion, never a bonus buy's. English only, like the area's other namespaces.
import campaignPromotions from '@/locales/en/campaign-promotions.json'
// The Dispatch board (BackOffice spec 2952, ticket 541). Namespace == feature name, English and Arabic
// together. `core/dispatch` — the Release lock dialog Delivery details also draws (542) — speaks in it
// too, the `central-invoice` precedent.
import dispatchBoard from '@/locales/en/dispatch-board.json'
import dispatchBoardAr from '@/locales/ar/dispatch-board.json'
// The prescription session's code words (BackOffice spec 2994, ticket 544): `core/prescription-session`'s
// OWN namespace, named for it rather than for a feature (the `attachments` precedent), because Document
// Details (544) and the HQ list (545-548) say the same codes. English and Arabic together; 545-548 ADD
// their shared words here, a feature's own chrome stays in the feature's namespace.
import prescriptionSession from '@/locales/en/prescription-session.json'
import prescriptionSessionAr from '@/locales/ar/prescription-session.json'
// HQ prescription sessions (BackOffice spec 2994, tickets 545-548) — the feature's own chrome; the
// codes it shows read in `prescription-session` above. Namespace == feature name, English and Arabic.
import prescriptionSessions from '@/locales/en/prescription-sessions.json'
import prescriptionSessionsAr from '@/locales/ar/prescription-sessions.json'
// Serving lists (BackOffice spec 3042, tickets 567-571). Namespace == feature name, English and Arabic.
import servingLists from '@/locales/en/serving-lists.json'
import servingListsAr from '@/locales/ar/serving-lists.json'
// Document-type configuration (BackOffice spec 3148, ticket 3149). Namespace == feature name, English and Arabic.
import docTypeConfig from '@/locales/en/doc-type-config.json'
import docTypeConfigAr from '@/locales/ar/doc-type-config.json'
// Loyalty groups (BackOffice spec 3173, oms ticket 629). Its own namespace, English and Arabic (decision D1);
// `loy` stays English-only.
import loyGroups from '@/locales/en/loy-groups.json'
import loyGroupsAr from '@/locales/ar/loy-groups.json'
// The release download queue (ticket 791, BackOffice spec 3396). Namespace == feature name, English and Arabic.
import releaseQueue from '@/locales/en/release-queue.json'
import releaseQueueAr from '@/locales/ar/release-queue.json'
// The copilot (ticket 735, spec 734 D11): a top-level feature like `auth`, its own namespace. A PARTIAL Arabic
// `copilot` (869, BackOffice spec 3558 D12): the working state's live and tool steps, and (894) the page "What the copilot knows about me";
// (790) the house-rules screen and the answer it draws (`rules`, `answer`, `ask`, `refusal`, `trace`, `box`, guarded by
// `features/copilot/rules-i18n.test.ts`); the rest falls back to English.
import copilot from '@/locales/en/copilot.json'
import copilotAr from '@/locales/ar/copilot.json'
// Analytics boards (spec 766, ticket 767): the `analytics` area's first feature `boards`; namespace == feature name,
// English and Arabic together. Every later analytics screen (the home, boards, editors, TV mode) ADDS keys here.
import boards from '@/locales/en/boards.json'
import boardsAr from '@/locales/ar/boards.json'
// The help center (oms 951, BackOffice spec 4182): English and Arabic articles, its chrome in both.
import help from '@/locales/en/help.json'
import helpAr from '@/locales/ar/help.json'
// Item lists (oms 925, BackOffice spec 4057): the `analytics` area's `item-lists` feature, English and Arabic together.
import itemLists from '@/locales/en/item-lists.json'
import itemListsAr from '@/locales/ar/item-lists.json'
// The chart wrapper's words (`@/core/charts`) live in `common` (spec 766 §F); a PARTIAL Arabic `common`, those words only.
import commonAr from '@/locales/ar/common.json'
// The Mini POS phone app (BackOffice spec 4063, oms 928): its own Vite entry, `minipos/`, feature `mini-pos/phone`, English and Arabic together.
import miniPosPhone from '@/locales/en/mini-pos-phone.json'
// Inquiry export (BackOffice spec 4314, ticket 4318): Export month… on the inquiry screens and My exports, EN + AR.
import inquiryExport from '@/locales/en/inquiry-export.json'
import inquiryExportAr from '@/locales/ar/inquiry-export.json'
// Reporting console (BackOffice spec 4822, ticket 4830): the Reporting group's console, EN + AR.
import reportingConsole from '@/locales/en/reporting-console.json'
import reportingConsoleAr from '@/locales/ar/reporting-console.json'
import myReports from '@/locales/en/my-reports.json'
import myReportsAr from '@/locales/ar/my-reports.json'
import reportViewer from '@/locales/en/report-viewer.json'
import reportViewerAr from '@/locales/ar/report-viewer.json'
// Folders & permissions (BackOffice spec 4822, ticket 4835): the Reporting group's folder admin, EN + AR.
import reportFolders from '@/locales/en/report-folders.json'
import reportFoldersAr from '@/locales/ar/report-folders.json'
// Report runs (audit) (BackOffice spec 4822, ticket 4833): the auditor's search over every user's runs, EN + AR.
import reportAudit from '@/locales/en/report-audit.json'
import reportAuditAr from '@/locales/ar/report-audit.json'
// Running reports (BackOffice spec 4822, ticket 4834): the Reporting group's live view for the admin, EN + AR.
import runningReports from '@/locales/en/running-reports.json'
import runningReportsAr from '@/locales/ar/running-reports.json'
import miniPosPhoneAr from '@/locales/ar/mini-pos-phone.json'

// English-only today; the call-site contract (t('ns:key')) is frozen from day one
// so Arabic later is a locale folder + dir="rtl", not a codebase sweep.
i18n.use(initReactI18next).init({
  lng: 'en',
  fallbackLng: 'en',
  defaultNS: 'common',
  ns: ['common', 'home', 'auth', 'deliveries', 'orders', 'document', 'ua-admin', 'authz-admin', 'active-sessions', 'simulation', 'bonus-buy-download', 'bonus-buy-inquiry', 'bonus-buy-maintenance', 'coupons', 'notifications', 'broadcast', 'callcenter', 'eligibility', 'authorizations', 'approval-release', 'undispense', 'loy', 'collection', 'settlement', 'reports', 'attachments', 'central-invoice', 'donor-requests', 'document-payments', 'failed-donor-transfers', 'geography', 'document-source-users', 'materials-search', 'materials-stock-check', 'materials-gs1-check', 'materials-detail', 'sync-console', 'data-sync', 'sap-export-console', 'deliverect-stores', 'deliverect-orders', 'deliverect-catalog', 'deliverect-terms', 'hungerstation-stores', 'hungerstation-materials', 'hungerstation-orders', 'hungerstation-promotions', 'hybris-stock-stores', 'hybris-stock-materials', 'hybris-stock-pushes', 'delivery-statistics', 'pick-support', 'donor-words', 'campaigns', 'campaign-workspace', 'campaign-priority', 'rule-simulator', 'rule-sessions', 'coupon-finder', 'rule-customers', 'engine-switch', 'campaign-uploads', 'campaign-promotions', 'dispatch-board', 'dispatch-scorecard', 'sourcing-order-link', 'sourcing-simulator', 'sourcing-results', 'sourcing-sets', 'sourcing-planner', 'sourcing-record', 'prescription-session', 'prescription-sessions', 'serving-lists', 'serial-refusals', 'bupa-line-outcomes', 'expired-approval-picks', 'held-stock-report', 'hold-daily-list', 'store-stages', 'stock-health', 'stock-console', 'hierarchy-board', 'store-duty', 'store-card', 'mini-pos-assignments', 'mini-pos-stores', 'mini-pos-items', 'mini-pos-scorecard', 'price-command-center', 'doc-type-config', 'loy-groups', 'copilot', 'boards', 'help', 'item-lists', 'release-queue', 'mini-pos-phone', ...INSURANCE_RULES_NS, 'insurance-patterns', 'care-connect', 'insurance-referrals', 'insurance-invoices', 'insurance-cancellation', 'pos-transactions', 'parked-returns', 'return-pincode', 'bonus-buy-bulk-change', 'inquiry-export', 'command-center', 'promotion-performance', 'shoppers', 'demand-planning-runs', 'demand-planning-other-orders', 'demand-planning-dead-stock', 'reporting-console', 'my-reports', 'report-viewer', 'report-folders', 'report-audit', 'running-reports', 'special-requests', 'store-targets', 'store-target-months', 'field-visits', 'decisions', 'wasfaty-erxs', 'wasfaty-approvals', 'wasfaty-stores', 'wasfaty-staff', 'wasfaty-item-blocks', 'wasfaty-item-block-import', 'wasfaty-drugs', 'wasfaty-plus-orders'],
  resources: {
    en: {
      common,
      home,
      auth,
      deliveries,
      orders,
      document,
      'ua-admin': uaAdmin,
      'authz-admin': authzAdmin,
      'active-sessions': activeSessions,
      simulation,
      'bonus-buy-download': bonusBuyDownload,
      'bonus-buy-inquiry': bonusBuyInquiry,
      'bonus-buy-maintenance': bonusBuyMaintenance,
      'bonus-buy-bulk-change': bonusBuyBulkChange,
      coupons,
      notifications,
      broadcast,
      callcenter,
      eligibility,
      authorizations,
      'approval-release': approvalRelease,
      undispense,
      loy,
      collection,
      settlement,
      reports,
      attachments,
      'central-invoice': centralInvoice,
      'donor-requests': donorRequests,
      'document-payments': documentPayments,
      'failed-donor-transfers': failedDonorTransfers,
      geography,
      'document-source-users': documentSourceUsers,
      'materials-search': materialsSearch,
      'materials-stock-check': materialsStockCheck,
      'materials-gs1-check': materialsGs1Check,
      'materials-detail': materialsDetail,
      'sync-console': syncConsole,
      'data-sync': dataSync,
      'sap-export-console': sapExportConsole,
      'deliverect-stores': deliverectStores,
      'deliverect-orders': deliverectOrders,
      'deliverect-catalog': deliverectCatalog,
      'deliverect-terms': deliverectTerms,
      'hungerstation-stores': hungerstationStores,
      'hungerstation-materials': hungerstationMaterials,
      'hungerstation-orders': hungerstationOrders,
      'hungerstation-promotions': hungerstationPromotions,
      'hybris-stock-stores': hybrisStockStores,
      'hybris-stock-materials': hybrisStockMaterials,
      'hybris-stock-pushes': hybrisStockPushes,
      'delivery-statistics': deliveryStatistics,
      'dispatch-scorecard': dispatchScorecard,
      'sourcing-order-link': sourcingOrderLink,
      'sourcing-simulator': sourcingSimulator,
      'sourcing-results': sourcingResults,
      'sourcing-record': sourcingRecord,
      'sourcing-sets': sourcingSets,
      'sourcing-planner': sourcingPlanner,
      'pick-support': pickSupport,
      'donor-words': donorWords,
      campaigns,
      'campaign-workspace': campaignWorkspace,
      'campaign-priority': campaignPriority,
      'rule-simulator': ruleSimulator,
      'rule-sessions': ruleSessions,
      'coupon-finder': couponFinder,
      'rule-customers': ruleCustomers,
      'engine-switch': engineSwitch,
      'campaign-uploads': campaignUploads,
      'campaign-promotions': campaignPromotions,
      'dispatch-board': dispatchBoard,
      'prescription-session': prescriptionSession,
      'prescription-sessions': prescriptionSessions,
      'serving-lists': servingLists,
      'doc-type-config': docTypeConfig,
      'loy-groups': loyGroups,
      'release-queue': releaseQueue,
      copilot,
      boards,
      help,
      'item-lists': itemLists,
      'inquiry-export': inquiryExport,
      'reporting-console': reportingConsole,
      'my-reports': myReports,
      'report-viewer': reportViewer,
      'report-folders': reportFolders,
      'report-audit': reportAudit,
      'running-reports': runningReports,
      'serial-refusals': serialRefusals,
      'bupa-line-outcomes': bupaLineOutcomes,
      'expired-approval-picks': expiredApprovalPicks,
      'held-stock-report': heldStockReport,
      'hold-daily-list': holdDailyList,
      'store-stages': storeStages,
      'stock-health': stockHealth,
      'demand-planning-runs': demandPlanningRuns,
      'demand-planning-other-orders': demandPlanningOtherOrders,
      'demand-planning-dead-stock': demandPlanningDeadStock,
      'special-requests': specialRequests,
      'store-targets': storeTargets,
      'store-target-months': storeTargetMonths,
      'field-visits': fieldVisits,
      'stock-console': stockConsole,
      'hierarchy-board': hierarchyBoard,
      'store-duty': storeDuty,
      'store-card': storeCard,
      'mini-pos-phone': miniPosPhone,
      'mini-pos-assignments': miniPosAssignments,
      'mini-pos-stores': miniPosStores,
      'mini-pos-items': miniPosItems,
      'mini-pos-scorecard': miniPosScorecard,
      'price-command-center': priceCommandCenter,
      decisions,
      'wasfaty-erxs': wasfatyErxs,
      'wasfaty-approvals': wasfatyApprovals,
      'wasfaty-stores': wasfatyStores,
      'wasfaty-staff': wasfatyStaff,
      'wasfaty-item-blocks': wasfatyItemBlocks,
      'wasfaty-item-block-import': wasfatyItemBlockImport,
      'wasfaty-drugs': wasfatyDrugs,
      'wasfaty-plus-orders': wasfatyPlusOrders,
      'command-center': commandCenter,
      'promotion-performance': promotionPerformance,
      shoppers,
      'insurance-patterns': insurancePatterns,
      'care-connect': careConnect,
      'insurance-referrals': insuranceReferrals,
      'insurance-invoices': insuranceInvoices,
      'insurance-cancellation': insuranceCancellation,
      'pos-transactions': posTransactions,
      'parked-returns': parkedReturns,
      'return-pincode': returnPincode,
      ...INSURANCE_RULES_EN,
    },
    ar: {
      simulation: simulationAr,
      'approval-release': approvalReleaseAr,
      'bonus-buy-maintenance': bonusBuyMaintenanceAr,
      'bonus-buy-bulk-change': bonusBuyBulkChangeAr,
      undispense: undispenseAr,
      deliveries: deliveriesAr,
      orders: ordersAr,
      document: documentAr,
      'donor-requests': donorRequestsAr,
      'document-payments': documentPaymentsAr,
      'failed-donor-transfers': failedDonorTransfersAr,
      geography: geographyAr,
      'document-source-users': documentSourceUsersAr,
      coupons: couponsAr,
      'materials-search': materialsSearchAr,
      'materials-stock-check': materialsStockCheckAr,
      'materials-gs1-check': materialsGs1CheckAr,
      'materials-detail': materialsDetailAr,
      'deliverect-stores': deliverectStoresAr,
      'deliverect-orders': deliverectOrdersAr,
      'deliverect-catalog': deliverectCatalogAr,
      'deliverect-terms': deliverectTermsAr,
      'hungerstation-stores': hungerstationStoresAr,
      'hungerstation-materials': hungerstationMaterialsAr,
      'hungerstation-orders': hungerstationOrdersAr,
      'hungerstation-promotions': hungerstationPromotionsAr,
      'hybris-stock-stores': hybrisStockStoresAr,
      'hybris-stock-materials': hybrisStockMaterialsAr,
      'hybris-stock-pushes': hybrisStockPushesAr,
      'delivery-statistics': deliveryStatisticsAr,
      'dispatch-scorecard': dispatchScorecardAr,
      'sourcing-order-link': sourcingOrderLinkAr,
      'sourcing-simulator': sourcingSimulatorAr,
      'sourcing-results': sourcingResultsAr,
      'sourcing-record': sourcingRecordAr,
      'sourcing-sets': sourcingSetsAr,
      'sourcing-planner': sourcingPlannerAr,
      'pick-support': pickSupportAr,
      'donor-words': donorWordsAr,
      'dispatch-board': dispatchBoardAr,
      'prescription-session': prescriptionSessionAr,
      'prescription-sessions': prescriptionSessionsAr,
      'serving-lists': servingListsAr,
      'doc-type-config': docTypeConfigAr,
      'loy-groups': loyGroupsAr,
      'release-queue': releaseQueueAr,
      'sync-console': syncConsoleAr,
      'data-sync': dataSyncAr,
      'serial-refusals': serialRefusalsAr,
      'bupa-line-outcomes': bupaLineOutcomesAr,
      'expired-approval-picks': expiredApprovalPicksAr,
      'held-stock-report': heldStockReportAr,
      'hold-daily-list': holdDailyListAr,
      'store-stages': storeStagesAr,
      'stock-health': stockHealthAr,
      'demand-planning-runs': demandPlanningRunsAr,
      'demand-planning-other-orders': demandPlanningOtherOrdersAr,
      'demand-planning-dead-stock': demandPlanningDeadStockAr,
      'special-requests': specialRequestsAr,
      'store-targets': storeTargetsAr,
      'store-target-months': storeTargetMonthsAr,
      'field-visits': fieldVisitsAr,
      'stock-console': stockConsoleAr,
      'hierarchy-board': hierarchyBoardAr,
      'store-duty': storeDutyAr,
      'store-card': storeCardAr,
      'mini-pos-assignments': miniPosAssignmentsAr,
      'mini-pos-stores': miniPosStoresAr,
      'mini-pos-items': miniPosItemsAr,
      'mini-pos-scorecard': miniPosScorecardAr,
      'price-command-center': priceCommandCenterAr,
      decisions: decisionsAr,
      'wasfaty-erxs': wasfatyErxsAr,
      'wasfaty-approvals': wasfatyApprovalsAr,
      'wasfaty-stores': wasfatyStoresAr,
      'wasfaty-staff': wasfatyStaffAr,
      'wasfaty-item-blocks': wasfatyItemBlocksAr,
      'wasfaty-item-block-import': wasfatyItemBlockImportAr,
      'wasfaty-drugs': wasfatyDrugsAr,
      'wasfaty-plus-orders': wasfatyPlusOrdersAr,
      'command-center': commandCenterAr,
      'promotion-performance': promotionPerformanceAr,
      shoppers: shoppersAr,
      'insurance-patterns': insurancePatternsAr,
      'care-connect': careConnectAr,
      'insurance-referrals': insuranceReferralsAr,
      'insurance-invoices': insuranceInvoicesAr,
      'insurance-cancellation': insuranceCancellationAr,
      'pos-transactions': posTransactionsAr,
      'parked-returns': parkedReturnsAr,
      'return-pincode': returnPincodeAr,
      callcenter: callcenterAr,
      boards: boardsAr,
      help: helpAr,
      'item-lists': itemListsAr,
      'inquiry-export': inquiryExportAr,
      'reporting-console': reportingConsoleAr,
      'my-reports': myReportsAr,
      'report-viewer': reportViewerAr,
      'report-folders': reportFoldersAr,
      'report-audit': reportAuditAr,
      'running-reports': runningReportsAr,
      copilot: copilotAr,
      common: commonAr,
      'mini-pos-phone': miniPosPhoneAr,
      ...INSURANCE_RULES_AR,
    },
  },
  interpolation: { escapeValue: false },
})

export default i18n
