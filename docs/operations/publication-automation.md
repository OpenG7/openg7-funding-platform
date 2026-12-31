# Publication feeds: preparation, approval and delivery

The calendar is at `/admin/fundraiser/publications/calendar`. The delivery cockpit
is at `/admin/fundraiser/publications/automation`, with its own calendar including
editorial posts. The three existing publication workspaces remain separate.

The cockpit is labelled **Publishing operations** and retains cross-destination
review, scheduling, exceptions, source queues, reliability and global worker
controls. Normal destination links open
`/admin/fundraiser/publications/destinations/:feedId`, a shared maintenance page
for the four existing feed identities. Internal callers use this page or the
global operations workspace. The legacy `?settings=feeds&feedId=<id>` entry
redirects to the matching destination after validating it against loaded feeds;
the unselected `?settings=feeds` entry remains compatible for existing bookmarks.
The engine room passes the selected feed and dossier/decision context; returning
restores that feed and rereads supervision. Reloading retains the destination URL.
The maintenance page edits existing preparation settings with a typed form,
checks connections separately and confirms pause/resume. Provider mode and
credentials remain server-managed; unavailable observations stay explicit.
The engine room also opens the same destination editor in a contextual modal for
schedule, connection checks and pause/resume. Its radial controls do not add API
commands or privileges. Selection never executes a check or mutation. Confirmed
settings refresh supervision and restore focus to the selected control; uncertain
writes retain the editor until reconciliation, without automatic retries.
Resuming may allow already authorized due deliveries to proceed under existing
worker checks; it does not authorize content. Queue and diagnostic links reuse
operations with `feedId` and `tab`; reliability diagnostics remain global.

Destination tabs are URL-backed. Their loaded publication list links to the native
delivery drawer, with a fixed internal return preserving destination, tab and the
original dossier/decision context. Operations explicitly distinguishes its filtered
list/calendar from global summaries, source queues, reliability and worker controls.
The destination diagnostic shows only incidents whose explicit delivery ID matches
a loaded delivery for that feed. Global-only or uncorrelated incidents are never
attributed to a feed; missing reliability and incomplete snapshots remain explicit.
This is an observation list, not a complete incident inventory or an audit log.
The page records when a server reread completed, separately from the provider's
last check and the diagnostic's evaluation time. After three minutes it asks for
refresh; unsaved edits block refresh, and failed reads establish no fresh state.

## Daily series reservations

The calendar's **Daily series** form reserves one slot per local civil day, with
inclusive start and end dates, a time, an IANA timezone, destination and capacity.
It previews all occurrences and occupied slots before explicit confirmation.
Ranges are limited to 366 future occurrences; missing or repeated civil times
at clock changes are rejected rather than shifted or guessed. A daily 18:00
series stays at 18:00 local time across daylight saving changes.

`POST /admin/publication-series` (also `/api/admin/publication-series`) uses the
existing authenticated publication-management access policy. Its JSON fields are
`requestId` (UUID), `feedTarget`, `channel`, `startDate`, `endDate` (YYYY-MM-DD),
`localTime` (HH:mm), `timezone`, `capacity` (1?50) and `preview` (boolean).
The response contains `seriesId`, UTC `occurrences`, `conflicts` and `replayed`.
Preview writes nothing. Confirmation rechecks conflicts under a database lock:
all slots and the audit commit together, or none are created. An occupied date
returns 409 and the conflicting instants. Retrying the same request ID and terms
returns the original reservation; changing its terms returns
`SERIES_REQUEST_CONFLICT`. After an uncertain response, check again without
editing the form. Preview cannot guarantee availability until confirmation.

Migration 077 adds the series record and slot relationship. Existing single-slot
writers cannot overlap an active series reservation. Conflicts are scoped to the
same Funding target, channel and exact instant; this is not provider-account
exclusivity across targets. Series slots appear in the regular calendar and retain
its per-slot lifecycle. Cancellation does not erase the original reservation
receipt; retrying that receipt never recreates cancelled occurrences.

Series reservations are excluded from public availability suggestions.

These are administrative calendar reservations: no customer sale, price, Stripe
payment, content generation, approval or delivery is created. Existing content
review and delivery authorization remain mandatory.

## Conditional destination settings

`settings` commands require `expectedSettings`, the editable settings observed
when the form opened. Both administrative editors send this precondition, including
pause/resume. The API validates both snapshots, locks the feed row, then compares
only editable fields (weekday order is immaterial). Divergent current settings
return `409 SETTINGS_CONFLICT` without modification. An already identical target
returns without another write or audit. A changed feed and its before/after audit
are committed together, with `publication_feed` as the audit entity.
Connection checks do not change this settings reference. A global pause does.
This compares current values, not a monotonically increasing history version.

Omitting `expectedSettings` returns `428 SETTINGS_PRECONDITION_REQUIRED` before
reading or writing the feed, even if the target is already present. A supplied
but malformed reference returns `400 INVALID_SETTINGS`. Unconditional assignment
is no longer supported. The public command type, both administrative editors and
the integration/acceptance setup and restoration callers use this contract.
Clients must read `/admin/publication-automation`, retain the selected feed's
editable snapshot before editing, then send it alongside the desired settings.
Do not attach a newly fetched reference to an old draft automatically: a conflict
requires a new review. Upgrade stale clients on 428 without automatically replaying
their request. Publish API and consumers as one tested release; this document does
not authorize deployment. External clients are responsible for adopting the same
contract; they cannot bypass it by omitting the reference.
No database migration is required. Existing role and session checks still apply:
the automation write endpoint is owner-only. The destination page presents
operators and readers with read-only settings; it does not expand API privileges.

The dedicated page retains the original precondition after failed saves and keeps
the draft on conflict. Reloading saved settings explicitly discards the draft only
after a successful read. A missing response or failed confirming read freezes the
exact pending request and blocks another ordinary save. Reconciliation is read-only:
matching target values are labelled as observed on the server, not proof of which
request saved them. A reread matching the original reference permits an explicit
retry of the same conditional request, never an automatic replay. A changed server
state instead requires resolving the conflict. Session changes invalidate pending
callbacks and clear local write state. An HTTP 401 also invalidates the client
session; its sign-in link retains the destination URL for an authorized reread.
Returning to supervision reads fresh engine
observations; a settings confirmation never establishes a healthy provider or
authorizes content.

The administration is a work console: the administrator authorizes the exact
publication, then the platform executes it and records its confirmed result.
A complete sponsor dossier, a prepared draft, an authorized date and a fulfilled
benefit describe separate milestones. An authorized future delivery is normal
platform work; it does not require a manual declaration of fulfilment.

Manual slot date/time fields use the slot's selected IANA timezone; source draft
scheduling uses `America/Toronto`, matching the calendar. Text-only edits of those
slots and drafts retain the exact stored instant, including seconds and the selected
occurrence during a clock change. New or edited dates that do not exist or occur
twice during a clock change are rejected: choose a unique local time before saving.
Changing a slot's timezone interprets its entered local date/time in the new timezone.
The delivery drawer uses the browser's local timezone and displays minutes. An
unchanged delivery schedule retains the exact stored instant, including seconds
and the selected occurrence during a clock change. A new or changed delivery
date must occur exactly once in that browser timezone; missing or repeated local
times are rejected before saving, with the entered content kept for correction.
After rejection, the date field receives focus and its associated error is brought
into view within the drawer's scrollable content so the schedule can be corrected.

Moving a slot with linked deliveries is transactional: the server locks the
deliveries before calendar membership, revokes obsolete approval, releases
certain account/obligation reservations and updates the dates together. Text,
media and participants are retained. An in-flight or uncertain operation, a held
account lease or a rejected/published delivery prevents the move. A new date
requires a new human approval; the move is audited with its actor.

Immediately before provider dispatch, the server checks the current database
time against the authorized date and the maximum 24-hour lateness window.
Time captured at the start of the worker tick cannot authorize a late send after
slow image preparation. `SCHEDULE_EXPIRED` clears the obsolete approval and
requires rescheduling and review; it creates no provider call or fulfilled benefit.

## Dossier bridge

The dossier's **Overview** presents recorded service obligations from the active
agreement, including each channel, destination and occurrence. It counts qualified
fulfilments, recorded waivers and remaining obligations separately; drafts,
declared social statuses and simulated deliveries do not establish fulfilment.
Missing, unconfirmed or empty agreements remain explicit without inferred totals.
Each service links to its exact dossier and obligation in Service fulfilment.
Workflow reasons and responsibilities remain server facts, and the existing next
step retains priority. Evidence dates use `America/Toronto`; current profile
visibility is a separate OpenG7-only fact. This read-only summary disappears while
refreshing, after a failed or denied read, and when selecting another dossier.
It replaces the static benefits recap in Overview once the dossier is loaded,
without adding preparation or authorization actions.

The sponsorship dossier's **Publication** tab is an individual monitor. It replaces
the former workshop panels, six-step guide and embedded administrative forms with
current status, prioritized exceptions, compact promised-service rows, a contextual
next action and confirmed delivery progress. Each row represents an exact recorded
obligation and passage; waived obligations are counted separately. Prepared,
adopted, approved, scheduled and simulated records never advance the delivered
counter. Qualified evidence remains accessible from the corresponding row and
`/admin/fundraiser/campaigns?sponsorshipId=<uuid>&obligationId=<uuid>`.

The monitor reads the dossier, Workshop proposals, the Funding desk projection,
preparation queue, unprepared commitment candidates and deliveries. Reads and
refreshes neither prepare nor approve or publish. Last known tracking may remain
visible with its freshness warning after a temporary failure; denied access and
session changes clear the context. A failed queue read does not establish queue
membership. Collective review is shown only for an exact service observed in the
desk's `to_review` stage, rather than inferred from an external proposal.

The operational owners remain separate:

- `/admin/fundraiser/preflight?view=desk&deskSearch=<reference>` opens the desk.
  `reviewReturn=<obligationId>` expands and highlights the matching service;
  `publicationReturn=<contributionId>` retains a fixed internal return to the dossier.
- The same route with `sponsorshipId` and `obligationId` opens **Examiner** directly,
  including its existing versioned draft, consent, moderation and review workflows.
- `view=publication&workshopSponsorshipId=<contributionId>` opens the reused private
  Workshop and dossier-preparation controls. Preparing or adopting there never
  authorizes delivery. These capabilities and their real migration, 069, are
  described in the [Workshop reference](../technical/publication-workshop.md).
- Agreement qualification, adjustments and timing are in dossier **Overview** at
  `tab=overview#dossier-agreement`. Website settings, visibility and declared social
  tracking are in **Profile and media** at `tab=media#dossier-website-settings`.
  Service fulfilment and the Publication monitor do not replace those decisions.

Exact delivery actions reuse the existing scheduling controller and final-publication
drawer. The server rechecks source versions, destination, consent, media and
authorization; an observed forecast is not a reservation. Opening the drawer is
not authorization, and multiple candidate deliveries never select the first one
arbitrarily. Evidence navigation requires an explicit relationship to the obligation,
not just a shared channel. The drawer labels dates with the browser's timezone.
The collective desk does not add a second approval engine; decisions remain
individual and audited. Generic external-inbox linkage stays unverified, Workshop
editorial generation covers Web/Facebook, and LinkedIn keeps its native Funding
path. Available UI alone does not qualify a live provider or a configured feed.

The final-publication drawer uses the existing wide modal shell. Desktop review
places one editing form beside its content preview; narrow screens stack those
same regions. The fixed footer holds one native save submit bound to that form.
Its blue primary action uses local theme tokens. The drawer identifies the saved
delivery version and unsaved changes; the initially expanded entered-text preview
is separate from the saved text, schedule and version. It neither simulates the
social network's layout nor establishes saving.

Enlarging the preview is a reversible presentation state in the same dialog. It
keeps the form and action regions mounted, temporarily hides them from interaction,
restores the local-preview disclosure state and returns focus to the trigger.
The usual discard guard protects the draft in either view. Closing, changing
delivery or changing session resets enlargement. Readers retain the saved preview,
enlargement and specialized history without mutation controls. Media remain the
existing private previews. No second editor, approval, source object or API is added.

A version conflict keeps the entries and explains how to retain useful corrections
before closing and refreshing. Saving a draft remains distinct from authorizing
it, and an edit revokes its prior authorization. API authorization remains the
security boundary. Stable regions identify the saved content, editor, preview,
authorization, result and footer. A presentation-only translated navigation notice
can explain a region unavailable for the current state or rights inside the drawer.

While editing, saving the draft is the primary action; the send authorization is
shown in the saved review instead. Returning to review without saving is possible
only when the fields are unchanged and no command is busy. It changes presentation,
then focuses the authorization region or the preview; it neither checks the
approval box nor changes the delivery version. Tab follows the native reading
order from a programmatically focused region inside the drawer.

The contextual **Other actions** disclosure groups the existing rejection,
cancellation, visibility check and recorded-absence commands according to the
delivery state. Opening it issues no command. Escape or controller B from inside
it closes that disclosure first and returns focus to its summary. Held B cannot
also close the drawer: another departure requires neutral input and its usual
discard guard. A higher confirmation or virtual editor keeps priority. Readers
receive no mutation disclosure. The commands retain their existing permissions,
version checks, moderation and confirmation owners.

The drawer's public-post link is shown only for a confirmed `published` delivery
in `live` mode with an external URL. A mock result or an uncertain attempt may
retain a provider reference, but that reference is not presented as a public post.

The advanced settings in **Profile and media** distinguish **Public profile** (slug, public summary and
private profile preview) from separately collapsed **Declared social tracking**
(destination, declared status, channels, external reference and private notes).
One versioned **Save changes** action saves changed fields from both sections;
it neither publishes the website profile nor authorizes a social delivery.
Moving into or out of the declared `published` status retains its explicit
confirmation. Declared tracking never creates qualified fulfilment evidence.
Website visibility keeps its own confirmed action, and social authorization
continues through the exact final-publication drawer.

Adoption inventory and portfolio-wide historical evidence review are on the
owner-only `/admin/fundraiser/sponsors/quality` page. The historical audit kept
inside a dossier always sends its contribution filter; it cannot switch to the
portfolio scope in place. Its **Sponsorship quality** link carries `returnSponsorshipId` so the
return points to that dossier's Publication tab and agreement section.

The dossier's Activity tab links its specialized sources: intervention journal,
preparation approvals and service evidence, plus moderation decisions for users
with the existing review capability. These remain separate sources; the activity
list contains available milestones and recent admin actions, not a complete
history of social content versions. Links retain the exact dossier scope, and
closing an opened tool restores focus to the entry used to open it. Consultation
does not record a new decision or send a publication.

For an existing delivery, **Review and authorize** opens its exact final-publication
drawer within step 6. **Change proposed time** opens the same delivery's editor. The
drawer shows the full text, available media, destination account, mode and date;
collective deliveries retain all participants. Saving an edit revokes the previous
authorization. Acceptance still requires the displayed human confirmation and
versioned moderation decision. A newly paid dossier can receive a read-only
opportunity before any source draft exists, including with the worker disabled.
The optional `preparationCandidates` field accompanies dossier-filtered reads
without `deliveryId`; it describes unmaterialized obligations separately from the
existing queue. Its forecast uses the private preparation's initial text and a
shared read-only scheduling snapshot. It creates no draft, slot or provider call;
the privately prepared draft still requires media selection and final content review.
When that opportunity allows preparation, an owner can explicitly prepare privately
within step 6. Its confirmation names the scope: all eligible dossiers for that
destination. This grants no approval and does not enable the worker.
Failed reads are retryable, and a late response for one dossier cannot populate
another dossier's cards or reopen its delivery. Recovery after a failed command
clears pending loading state; a `401` or `403`, including on that recovery read,
also clears cached proposals, the open drawer and its private edit fields.

Closing an edited delivery or a new composition with the drawer's close button,
Escape or controller B asks before discarding unsaved changes. Cancelling keeps
the local fields and any save error; an active command prevents dismissal. The
same confirmation protects Angular route navigation from the Automation and
sponsorship editors, including dossier, media and draft links, query-parameter
changes on the current page, and browser back/forward. A cancelled navigation
restores the current URL and history entry without clearing the draft. An accepted
departure retains the fields until the navigation succeeds; it neither saves nor
authorizes the publication. A subsequent navigation cancels the pending decision;
any new departure with unsaved edits requires a fresh confirmation. Context and
session invalidation retain their existing forced cleanup and cancel an obsolete
discard confirmation. Browser
reload, tab closure and navigation outside the Angular router are not covered;
drafts are not persisted by this guard.

The advanced workspace remains accessible with `sponsorshipId=<uuid>` and optionally
`deliveryId=<uuid>`. These filters are accepted by
`GET /api/admin/publication-automation`: they intersect, are validated, and apply
before the 200-delivery limit. Opening a dossier delivery missing from the initial
200 results performs this exact scoped read and retains the other dossier cards.
Invalid UUIDs return `400 INVALID_FILTER`.
The filtered view includes all delivery states and a return link to step 6.
Counters, worker controls and feed settings remain global. A missing delivery is
reported without opening another one or composing a batch.

Sponsorship composition now preserves a complete recognition block per source:
title, body and disclosure. Its public identity comes from the dossier; custom
titles receive a separate identity line. Each beneficiary needs a distinct block,
including homonymous dossiers. Incidental mentions do not qualify. Complete blocks
can be reordered and copy added around them. Editorial preferences are retained
only when every block survives and the resulting message stays within the budget.
The check runs at approval, immediately before dispatch and at completion, including
reconciliation. Draft editing still revokes authorization; an incomplete draft
cannot be approved. See the [decision](../decisions/2026-10-11-sponsorship-recognition-blocks.md).
This protects sponsorship `publication_deliveries` with a batch. Legacy social
jobs remain historical records outside this guard. The public administration
endpoints for marking a batch or slot published, publishing a legacy social batch,
or setting a source draft to `published` return `409 FINAL_APPROVAL_REQUIRED`.
They cannot create an operational success declaration. Use the exact final
publication's review and authorization drawer; existing historical declarations
are preserved and do not establish qualified fulfilment.

The Web facade and its publications client retain three deprecated methods
for compatibility. Keep them out of new UI actions. A `409` from these routes
requires review of the final publication. Retrying the same request cannot
grant approval.

| Web method                      | Legacy POST route                           |
| ------------------------------- | ------------------------------------------- |
| `publishPublicationSlot`        | `/admin/publication-slots/publish`          |
| `publishPublicationBatch`       | `/admin/publication-batches/publish`        |
| `publishSocialPublicationBatch` | `/admin/publication-batches/publish-social` |

The [HTTP tests](../../tests/admin-publication-http.test.mjs) check the refusal
with and without the `/api` prefix. The [Web transport tests](../../tests/funding-admin-transport.test.mjs)
check the request path and that the client propagates the conflict without retrying.

Dossier progress reads the matching automatic delivery by batch and destination,
with legacy job fallback. It exposes its identifier, state, mode, safe error code,
feed pause, date and public result link; it never exposes draft text or credentials.
Live publication evidence completes the matching channel; simulations do not.
Each successful send records the exact reserved passage and its provider reference.
If Facebook succeeds while LinkedIn fails, the Facebook evidence stays delivered
and only LinkedIn remains to be resolved. Repeated worker ticks do not publish the
successful Facebook delivery again. An uncertain result requires reconciliation
before any resend; provider acknowledgement followed by a database failure keeps
the independently recorded observation available for that investigation.
Website visibility has its own card and confirmed publish/hide actions in step 6.
Completion requires all promised benefits, including the currently visible website
profile; see the [dossier contract](../admin-ux-lot-4.md#visibilitÃƒÂ©-web-et-contreparties-livrÃƒÂ©es).

## Sandbox publication trials

The API adds the notice and trial artwork only when
`FUNDING_SANDBOX_PUBLICATION_ENABLED=true` on a dedicated trial instance.
The switch defaults to `false` and covers all Facebook and LinkedIn feeds on
that instance. Startup requires an explicit `FUNDING_PLATFORM_ENV` of
`development` or `test`, `SOCIAL_PUBLICATION_MODE=live` and external HTTPS
destinations. Enabling trials in production, isolated acceptance, mock mode
or with a local protocol fixture fails configuration validation. The isolated
admin Sandbox (`yarn 6`) keeps its mock receiver. The switch grants no account
access, worker activation or publication authority.

Before approval Funding appends one paragraph in the selected publication
language. Set `FUNDING_SANDBOX_PUBLICATION_LOCALE` to `fr-CA` (default) or
`en` for automatic proposals and new drafts. An editor can select a language
for an individual delivery, then save and review the new version. The API
keeps editorial copy and sponsor drafts separate from the generated paragraph.
Planning, batch membership and repairs reserve the exact paragraph length
within the 2,900 UTF-16 code unit limit. A rejection for excessive length
applies only to that source, signature and budget. A language change follows
the same reapproval rules as other edits. Preflight and the browser have no
authority over provenance.

Individual and collective text deliveries use the packaged OpenG7 dragon
artwork in `apps/funding-api/assets/sandbox-publication.png`. The API checks
the source fingerprint and uses the existing private JPEG preview. Its exact
digest is part of the delivery snapshot. The trial artwork cannot stand in
for a contracted portrait, composite or photo collection. Those formats keep
their required approved photographs and the same Sandbox text notice.

Apply [migration 085](database-migrations.md#première-application-locale)
before the API. After a trial mode change, the saved preview still shows
the historical image. Edit and save a new draft to review the updated text
and image before authorizing it.
The worker rechecks the saved final text, media and destination before sending
and never appends a second notice. The normal reconciliation rules apply.
Run `tests/integration/publication-visual-pipeline.integration.mjs` with
disposable PostgreSQL and intercepted HTTP requests to verify both channels.

## Operating model

The global worker switch also gates the private website card preparation added
in migration 027. Payment notifications remain independent of this switch.
See [contribution activity](contribution-activity.md) for that two-second worker,
its reasons and local notification rehearsal. It does not publish website profiles.

1. Configure and check each destination: OpenG7/OpenG20 Ãƒâ€” Facebook/LinkedIn.
2. Select recurrence weekdays, local time, IANA timezone, capacity and horizon.
3. The worker prepares eligible sponsorship drafts and fills recurring batches,
   including partial batches, without waiting for sponsor review. Preparation
   continues while sending is paused or accounts are not yet connected.
4. Review the **exact** text (maximum 2,900 UTF-16 code units), optional approved
   image, destination account, simulation/live mode and date. Approve each final
   draft once. **Accept and schedule** also approves the explicitly listed pending
   sponsors in the same transaction. Images required by the recorded offer and
   chosen format remain prerequisites for their exact delivery.
   News, achievements and campaign updates can also be composed.
5. Resume the feed. The server sends due, authorized content, including when the
   browser is closed. Editing revokes authorization. The cockpit shows exceptions,
   pending approvals, scheduled deliveries and the previous 24 hours of results.

The worker is deterministic. There is no autonomous AI publishing decision, no
publication based on payment alone, and no automatic approval of generated text.
Preparation and composition acquire the same transaction-scoped advisory lock for
their feed before business row locks. Composition remains a separate transaction
after the planning commit. This coordination prevents the observed same-feed
preparation/composition cycle between batch and contribution locks; it is not a
global planner lock or a guarantee against every possible database deadlock.
The recurring planner uses public summaries (or a neutral thank-you when absent)
and distinct Facebook/LinkedIn titles;
it does not fetch external news or generate images. Existing approved sponsor
media can be selected; this version supports **one image per publication**.
The existing media workflow manages uploads and review. Editorial text can be
entered directly; videos, multi-image posts and a general editorial asset library
are outside this implementation.

<a id="source-preparation-queue"></a>

## Source preparation queue

Preparation and source repair select complete recognition blocks with the shared
pure policy, including authoritative identities, separators and disclosure. The
budget is 2,900 UTF-16 code units. Existing eligible members are preserved; an invalid
existing batch receives no additional members. An individually impossible source
is left for correction while following sources advance. A source that fits alone
but not in the current batch moves to the next recurrence, together with later
valid sources in their existing `created_at, id` order within each lane. New payments do not pass
those deferred sources in the same lane. Selection never truncates or rejects a source block.

One preparation evaluates at most 400 new candidates. When the initial read
fills that window, a second locking read can fetch up to 200 additional rows
from the underrepresented lane. The oldest candidates in each lane receive
up to 200 places each. Unused places go to the other lane. This selection
uses the recorded publication format and preserves existing reservations,
account limits and authorization checks. Valid deferred candidates
remain available to subsequent recurrences in that pass. Individual rendering
failures are recorded transactionally in append-only audit as
`publication_automation.source_render_blocked`, entity `sponsor_publication_draft`.
Only the reason, rendered length, budget, policy version and SHA-256 fingerprint
are recorded; no source body is copied to this diagnostic. Unchanged failures are
excluded **before** the next candidate limit, so 400 impossible sources do not
permanently hide source 401. Correcting the identity or source text invalidates
the fingerprint while preserving its creation date. A policy or budget change
also causes reevaluation. Collective capacity, missing dates and human refusals
never enter this negative cache. Audit failures roll back preparation.
Changes to rendering or individual admissibility must advance
`PUBLICATION_RECOGNITION_POLICY_VERSION` to invalidate older diagnostics.

The cockpit and `GET /api/admin/publication-automation` expose `queue` even when
no delivery exists. Its entries describe private, eligible sources awaiting
preparation or review: retained in a complete final draft, deferred with a reason,
or requiring individual correction. Each entry carries its source/dossier IDs,
destination, complete individual block length, budget, current proposed date or
absence, and any batch/delivery reference. This does not describe an authorized
send or a completed benefit. Authorized, in-flight, uncertain, published and
rejected deliveries stay in their existing delivery/investigation workflows.
A source reserved directly in a manual slot remains visible with
`MANUAL_RESERVATION`; the recurring planner does not reassign it. A final draft
with an ineligible member is reported as an invalid batch, preserving the
remaining eligible sources for review rather than announcing them as retained.

Sources never individually reviewed remain eligible for private preparation.
When a dossier or source already has a moderation decision, only its current N0
permits another assignment; a restriction, open appeal or stale review leaves it
visible as deferred with `MODERATION_REVIEW_REQUIRED`. A final draft whose own
review or any source review is no longer current receives the same diagnosis.
This projection grants no editorial approval and never restores an authorization.
Assigning a previously reviewed source to a batch can invalidate that source's
reviewed revision; review its new revision before treating it as retained.
An explicit repair can still remove financially ineligible members, including
withdrawn consent; its preview lists those removals. This does not restore
moderation approval for the remaining sources or final delivery.

Queue totals cover the full selected scope, independently of the 200-delivery
limit. `sponsorshipId` and `deliveryId` intersect for both lists; existing delivery
counters and controls remain global. `queueOffset` pages only the source list, in
groups of 200. The response includes `total`, `offset`, `limit`, `hasMore`, scope
and evaluation time. Each GET evaluates current facts in a read-only repeatable
snapshot, scanning the full scope in chunks; only the requested page is retained
in memory. This is linear work over the scope and is not a performance guarantee
for an arbitrarily large backlog. Separate pages are fresh reads; corrections or
new arrivals can move their boundaries. Refresh or prepare again to return to
the first page. Older API responses without `queue` show an unavailable state.

The source queue remains independent of the local destination filter for
deliveries. A missing date is explicit. `NO_SLOT_IN_HORIZON` is reported only after
preparation against unchanged source/feed facts and when no compatible batch in
the current horizon can accept that source. Failed composition without a delivery
is visible as `PREPARATION_FAILED`. Open the linked source draft, save the
correction and prepare its destination again; check the confirmed distribution
and approve the exact final proposal separately. Human-edited and blocked final
drafts keep their text: open the delivery, restore the corrected source blocks
and save the final message separately. Preparation does not overwrite these
decisions. Creation dates remain unchanged.

Private preparation serializes admission by the canonical provider/account/mode
before locking a feed. This mutex is separate from dispatch leases: approval and
workers retain their delivery-to-account lock order. Both planning and its
post-commit composition acquire the feed planning gate before this account mutex
and before business row locks, so parallel preparations cannot invert the gates.
Two feeds using the same
account do not propose simultaneous dates or dates inside the existing live
technical interval. The occupation includes human drafts, authorized reservations,
uncertain/in-flight accounts, manually reserved sources and batches whose members
are committed while their final composition is still pending. Existing future
proposals keep their members and dates; a conflicting recurrence receives no new
members. The existing repacking of untouched overdue private drafts is unchanged.
Manual edits after preparation still require the final approval reservation guard.

Each source may expose optional `nextOpportunity`: a private possibility checked
through 366 days, without extending the feed's configured 1Ã¢â‚¬â€œ28-day preparation
horizon. `proposedAt` is nullable; `withinHorizon`, stable reason/action and
evaluation/search dates describe the hypothesis. The full account calendar is
loaded independently of source filters and pagination. Complete text, capacity,
recorded format, account occupation, pauses, manual reservations, corrections and
moderation restrictions govern the result. An account requiring reconciliation
gets an investigation action, never an invented future date. A LinkedIn collection
requires at least two compatible complete sources; capacity one exposes
`CAPACITY_INSUFFICIENT`. A singleton remains unassigned while other viable formats
can advance. This forecast does not form a new group, choose media, promise a queue
rank, reserve capacity, approve or send. Several sources may see the same possible
date. An existing date beyond the search remains visible as the source's recorded
date with `EXISTING_DATE_OUTSIDE_SEARCH`; no unchecked compatibility is claimed.
Review the settings or prepare again when a later date enters the horizon.

`tests/integration/publication-preparation-calendar.integration.mjs` exercises two
PostgreSQL connections, the post-commit composition window, shared account aliases,
human/authorized/uncertain occupation, read-only forecasts, audit rollback and the
dedicated runtime role. Its continuous-arrival scenario exposes one additional
future recurrence per pass and checks that old eligible sources precede later
arrivals despite concurrent planners, without inventing fulfillment. This proves
ordering for the available opportunities in that fixture; it does not promise a
maximum delay under permanent account uncertainty, incompatible format groups,
limited capacity or an arrival rate exceeding the available calendar.

Destination eligibility requires an active recorded commitment with a matching
pending or blocked benefit obligation. Private preparation neither approves nor
completes that obligation; see the
[construction tasks](../development/sponsorship-publication-tasks.md#sp09).

For `sponsorship-v4`, planning starts only after dossier approval. Collective
and individual entitlements have separate source drafts and exact obligations.
`individual_text` accepts one sponsor without a photo; collective services carry
`minimumParticipants: 2` and wait for another compatible sponsor without holding
up the individual service. Group size is rechecked before final authorization,
dispatch and fulfilment. Existing offers without a minimum retain their earlier
behaviour. Preparation never authorizes the resulting publication.

In the isolated mock sandbox only, the owner may explicitly authorize a
single-sponsor fallback when confirming a new collective text slot. The target
remains two. Assembly closes 15 seconds before the scheduled send so normal
approval checks can still run against a future time. The approved sponsor block
stays intact, retains the original obligation and is never sent early.
The optional one-time replacement delegates one Calendar AI replan within
24 hours of the original time, bounded by the service deadline. It requires
an unchanged source, account and provider and an eligible continuous slot.
Existing reservations, manually edited deliveries, image collections and live
posts receive no additional rights. A mock receipt never settles a real obligation.

For mock destinations, the private preparation queue may include
`collectivePlans` for the current page. Each suggestion identifies its feed,
format and members by draft and obligation ID. Older responses can omit the
field. Suggestions consider distinct sponsors, participant minimums, feed
capacity and the complete recognition text budget. They confer no reservation,
approval or delivery status. Refresh the page to recalculate them.

Continuous Calendar AI proposals prefer compatible assisted batches with room
over opening a new slot. Concurrent proposals at the exact same time can join
the same eligible collective batch. Confirmation rechecks the tenant, format,
capacity, distinct membership and account calendar under lock. An expired time
still requires a replan and a fresh decision. No provider receives the list of
candidate partners from this projection.

## Configuration and activation

Migration [076](../../apps/funding-api/migrations/076_publication_worker_activity.sql)
adds the global process measurement table. Apply it and refresh runtime role grants
before starting the updated API. Background presence signals run every 15 seconds,
even when publishing is disabled, independently of the existing 30-second work cycle.
Cycle completion, disabled passes and unexpected cycle failures are recorded separately.
Observation failures do not authorize, replay or prevent business work; absence or
staleness is not proof that the process stopped. See
[Funding process measurements](../technical/engine-room.md#prÃƒÂ©sence-et-cycles-du-moteur-funding).

Apply the missing additive migrations through
`026_create_publication_worker_settings.sql` to the intended
environment using the repository migration procedure. Production migration and
deployment require an explicit operational instruction and verified backup.
Existing batches, drafts and historical jobs are preserved. No backfill is needed.

All feeds start **paused** and the server worker is disabled by default. Migration
023 enables private automatic preparation on all four feeds, including existing
ones, without enabling sending or changing any payment/consent/review decision.
It can be disabled per feed in settings. Set `SOCIAL_PUBLICATION_MODE=mock` for rehearsal.
The **Automatic processing** On / Off switch in the cockpit controls the
30-second worker without restarting the server. Only owners (or the existing
token administrator) can change it. Turning it on requires explicit confirmation:
already approved deliveries can become eligible for sending on active,
connected destinations. It does not change feed pauses, provider mode, credentials
or any publication approval. Turning it off stops new claims and upcoming
preparation; work already in progress may finish, including a provider request
already submitted.

Migration 026 creates a singleton setting with a nullable override: until the
first administrative decision, `SOCIAL_PUBLICATION_WORKER_ENABLED` remains the
default (`false` when absent). An explicit On or Off choice then takes precedence,
persists across restarts and is read by every server instance. Configuration
reads fail closed when the table is absent or inaccessible. Apply the migration
before starting the updated API, and stop old workers that only read the
environment variable. The migration itself does not activate processing.

The worker processes
at most five due deliveries per pass and prepares each enabled feed at most once
per five minutes, with a horizon of 1Ã¢â‚¬â€œ28 days and capacity of 1Ã¢â‚¬â€œ10 sponsors.
The provider's text limit may result in smaller batches. Empty calendar slots
are reserved; only nonempty batches produce review proposals.

Only recorded obligations qualify the promised destination and channel. A payment
amount or a routing preference cannot create a commercial promise. No private
sponsor message, contact details or payment amount enters generated copy.
Rejected, hidden, unpaid or nonconsenting sponsors are excluded.

Untouched automatic proposals can fill as new payments arrive; their version
changes and any stale review fails. Overdue untouched proposals are repacked at
the next recurrence. Once a human edits a proposal, the planner preserves that
content and membership. It never rewrites an approved or uncertain delivery.
The preflight eligibility guard can revoke a draft/approved delivery whose
source payment, consent, review, visibility or destination is no longer eligible,
before its due date. A reviewed recomposition returns it to draft; see
[the editorial programme](editorial-programme.md).
**Reject** retains the batch reservation and cannot be undone by the planner;
it rejects that publication, not the sponsor's entire dossier. **Cancel** revokes
a scheduled sending authorization and allows later preparation.

For each target/channel pair, configure server-side:

```text
SOCIAL_PUBLICATION_OPENG7_FACEBOOK_ACCOUNT_ID
SOCIAL_PUBLICATION_OPENG7_FACEBOOK_ACCESS_TOKEN
SOCIAL_PUBLICATION_OPENG7_FACEBOOK_EXPIRES_AT
```

Replace `OPENG7` with `OPENG20` and/or `FACEBOOK` with `LINKEDIN`. LinkedIn account
IDs identify organizations. Expiry is an ISO timestamp obtained from the provider;
when omitted, expiry is unknown, not infinite. The UI does not collect secrets.
Legacy global Facebook/LinkedIn credentials remain a fallback **only for OpenG7**.
Graph/API base URLs and LinkedIn version retain their existing environment keys.
The worker refreshes connection checks every six hours for active configured feeds.

The connection check reads account identity/access without publishing. It is not
a guarantee of every publishing permission. Changing a token or account invalidates
the saved connection check. Expired credentials block authorization/delivery.
There is no OAuth enrollment or automatic token refresh: credential renewal is a
server operation. Live permission verification and a controlled real post remain
necessary before operational activation. No real provider calls are made by tests.

### Destination connection qualification

The destination access panel describes the implemented server authentication,
the check's scope and its limits. A simulation result is explicitly labelled and
does not establish real provider access; disabled mode cannot run a page check.
Expiry comes from server configuration, not token introspection. The current
public feed contract has no remote display name or scope inventory, so the panel
does not invent those observations.

The optional `PublicationFeed.connectionFailureCode` carries a safe diagnostic
from the recorded access failure. Migration
[`075_publication_connection_diagnostics.sql`](../../apps/funding-api/migrations/075_publication_connection_diagnostics.sql)
must be applied before starting the updated API. Existing rows retain a null cause;
older Web clients may ignore the new field, and the new Web treats an absent,
unknown or undated code as an unavailable cause. It never displays arbitrary
provider text. No existing observation is reconstructed as a precise diagnosis.

Connection commands atomically save the code, `checkedAt`, credential fingerprint
and audit result. Success clears the code. Changing account, token or provider mode
invalidates its applicability. A publishing response of HTTP 401/403 also records
the corresponding access failure with its date; it does not trigger another send.
Raw provider bodies, error messages, URLs and tokens are never stored in this code.
An internal diagnostic timestamp must match `checkedAt` exactly; an older API
updating a newer observation without a code therefore cannot revive a previous cause.

Codes distinguish `ACCOUNT_MISMATCH`, `ACCOUNT_PERMISSION`, HTTP 401/403/429,
`PROVIDER_UNAVAILABLE` (HTTP 408/5xx), `PROVIDER_UNREACHABLE`,
`PROVIDER_INVALID_RESPONSE` (missing account identity or role list),
`PROVIDER_REJECTED` (other HTTP 4xx), `DISABLED`, `CONNECTION_REQUIRED`,
`TOKEN_EXPIRED` and the conservative `CHECK_FAILED` fallback. HTTP 401 alone does
not prove expiry. `TOKEN_EXPIRED` describes a past or invalid **configured** expiry,
not provider token introspection. Correcting that date permits a new explicit
check; its old expired result cannot permanently prevent verification. Publication
still requires a confirmed connection and its separate existing authorization.

| Provider | Implemented read-only check                                                                                       | Still requires external qualification                                             |
| -------- | ----------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| Facebook | `/me?fields=id` matches the configured page ID                                                                    | Actual publishing permissions, provider application access and credential renewal |
| LinkedIn | `organizationAcls` contains the configured organization with an approved administrator/content administrator role | Actual publishing permissions, provider application access and credential renewal |

Before live use, the owner must separately qualify each destination and its
server-managed credentials against the provider. Record the target, date and
non-secret outcome in the operational record. Do not record tokens or treat an
unavailable expiry as unlimited validity. A real publication requires a separate
explicit authorization; this local audit and its tests authorize no provider call,
credential change, activation or publication.

Prepare a sanitized report locally after `yarn build`:

```sh
node scripts/qualify-destination-connections.mjs --env /private/destinations.env
```

The default is a plan with no network access. Only the named file is read; shell
credentials and an implicit `.env` are not merged. `--feed openg7:facebook` selects
one of the four destinations. Running the same command with `--check` explicitly
requests the existing read-only provider account checks. It accepts only the
official HTTPS provider hosts and refuses expired/invalid expiry, missing
configuration and custom endpoints. Mock mode remains `simulation`, never verified.
No database state, activation or publication is changed; no token, account ID,
provider response or private path is printed. `check_failed` is inconclusive about
the underlying cause: use the provider's private diagnostics separately.
Unknown expiry remains unknown even after a successful account-access check.
The report lists permissions, application access and renewal as unverified.
Exit codes: 0 for a plan or all requested live checks verified, 1 for any blocked,
simulated or failed requested check, 2 for invalid invocation or unreadable input.

Simulation deliveries are visibly labelled and do not mark sponsorship batches or
drafts as genuinely published. After switching to live, preparing the same batch
archives its completed simulation and requires a fresh content approval.

For isolated rehearsals, the private server-only `SOCIAL_PUBLICATION_MOCK_URL`
option connects mock deliveries to a local HTTP receiver. It is optional; absent,
the existing immediate mock success remains available. Startup rejects the option
unless mode is `mock`, the environment is explicitly development/test, and the URL
uses HTTP on loopback or the acceptance `stripe-stub` hostname, with path
`/__test__/social` and no credentials, query or fragment. Redirects are refused.
The disposable acceptance Compose file supplies this receiver; inherited shell
credentials or URLs cannot override it. It is not a production provider setting.
Changing the receiver invalidates the saved connection check.

The receiver keeps posts and every send request independently of the API process.
Its test-only controls can lose a response after accepting a post or without
creating one. It deliberately does not deduplicate requests, so a worker resend
would remain observable. These controls are part of the isolated fixture server,
not application admin endpoints. Only synthetic content belongs in this receiver.

## Continuous proposals and public schedule

Each destination has a continuous interval in minutes (default 6, range 1–1440).
Setting it to 0 retains scheduled recurrences only. Existing reservations keep
their time. A new assisted proposal accounts for actual recent dispatch,
future reservations and configured appointments. The engine uses the earliest
eligible option per destination. A proposed or confirmed slot alone stays private.
Funding allows at least two minutes from option generation, including the
time Preflight takes to respond. An expired continuous proposal requires an
explicit replan. If a reservation expires before delivery creation or the
worker cancels its untouched overdue draft, the operator can request a new
slot and confirm it separately. The new receipt references the original.
An approved or manually edited delivery is never moved by this process.

During delivery approval, a separate unchecked box sets `announceSchedule`.
Only an explicit true value authorizes a public listing. Editing or cancelling
revokes it. The Continuum carousel on Transparency and Sponsors reads
`GET /api/public/publication-schedule` every 30 seconds. The endpoint returns
up to 24 approved future posts in the next 28 days from unpaused feeds.
Production lists live posts only. Local simulations carry a visible label.
Entries contain only feed, category, time, stream and simulation status.
Sponsorship batches also require eligible, visible website contributors.
The carousel displays Toronto time. A manual move away from a continuous
reservation clears the public listing and releases the original time for
another batch. The moved delivery appears as scheduled only after renewed
approval with an explicit public listing.

## Authorization and concurrency

`GET /api/admin/publication-automation` returns safe feed metadata, summaries and
up to 200 recent/actionable deliveries.
`GET /api/admin/publication-automation/media?deliveryId=<uuid>` lists up to 200
approved, eligible assets for that delivery. A sponsorship delivery restricts
the catalogue to contributions belonging to its batch, before applying the limit.
An editorial delivery, or a request without `deliveryId`, uses the global eligible
catalogue. An invalid identifier returns `400 INVALID_FILTER`; an unknown delivery
returns `404 DELIVERY_NOT_FOUND`.
`POST /api/admin/publication-automation` accepts the shared typed
commands for worker control, settings, preparation, composition, editing, approval, rejection, cancellation,
connection checks and reconciliation. All routes use the existing server admin
authentication, role/origin checks and rate limiter. No token is returned.

The sponsorship image field uses the restricted catalogue. Any dossier in the
batch may supply the selected image; editorial composition keeps the global
catalogue. The API enforces this ownership when composing, editing and approving,
independently of the picker. A foreign asset returns `409 MEDIA_NOT_APPROVED`
before storage reads or command writes. Combined acceptance checks ownership
before approving pending dossiers, then verifies media eligibility within the
same transaction after those approvals. A pending dossier's image is absent from
the catalogue until its dossier is approved, but its already saved selection may
be approved through this combined decision.

Each delivery's sponsor metadata includes its current `paymentStatus`, alongside
review and presentation readiness. Clients tolerate its absence from older API
responses. A `SOURCE_NOT_ELIGIBLE` blocked delivery identifies refunded/disputed
sponsors in the review panel and links to the corresponding admin dossier.
These payment facts explain the block; they never authorize a new delivery.

State includes `workerEnabled` and `workerVersion`. The owner-only `worker`
command carries `enabled`, `version` and `confirmation` (`enable-worker` or
`disable-worker`). Changes and audit are committed together. An immediate replay
of the same version and desired state has no additional effect; an intervening
decision returns `409 WORKER_VERSION_CONFLICT`. Refresh before deciding again.
The audit records actor, previous/new state and versions. Worker claims serialize
with the switch, and dispatch checks it again after preflight. If processing was
stopped before dispatch, the claim is released while keeping its authorization.

Approval binds a version, exact message, account, mode, timestamp, source drafts
and media snapshot. Stale versions return 409. Workers recheck consent, review,
payment, hidden status, source content, batch schedule, media hash and destination.
Preparation accepts paid, consenting sponsors with review pending or approved.
Sending requires approval. Combined acceptance lists sponsor IDs and dossier
versions explicitly; stale details, revoked consent, missing required media
or failed destination checks roll back the entire decision. Each sponsor approval
and delivery authorization is audited. Approved content is never silently rebuilt.

A submitted dossier revision also invalidates its older delivery authorization.
Preflight blocks an authorized delivery when its sponsor is back in review, or
when `sponsor_details_submitted_at` is later than the delivery's `approved_at`.
The database comparison retains timestamp precision and catches a dossier that
was already reapproved before the worker ran. The same check runs before dispatch.
The submission date uses the database clock at the write, so a transaction begun
before authorization cannot backdate a revision written afterwards.
`SPONSOR_REVIEW_REQUIRED` identifies this case; the cockpit explains the required
review and links to the dossier. Save the exact revised publication as a draft
and explicitly approve it again. Approving the dossier alone never restores the
old delivery authorization. Private autosave and an identical submission retry
do not advance the dossier submission date or invalidate a fresh authorization.
This uses existing columns and requires no migration. A request already sent to
the provider cannot be recalled by a later dossier revision.

Preflight also checks the selected media of sponsorship and editorial deliveries,
including future deliveries on paused feeds. A removed or unapproved asset blocks
the delivery with `MEDIA_NOT_APPROVED`. The same code blocks a sponsorship delivery
whose asset belongs to a contribution outside its batch. A changed metadata version
blocks it with `MEDIA_CHANGED`, even if the asset was rejected and reapproved
between worker passes. The worker clears the old authorization and audits
`media_invalidated` once. Before dispatch it checks the asset again under a database
lock and hashes the stored bytes. Batch membership is checked before reading bytes,
including for older authorized deliveries. A media failure at that stage also
clears authorization.

The cockpit explains the block and, for sponsorship deliveries, links to the
dossier's Media tab. It avoids
loading the invalidated preview, so a removed file does not produce a misleading
generic action-failed message on opening the panel. Approving a
replacement alone does not authorize a delivery: edit the publication, select
the approved replacement or explicitly choose no image, save and approve each
destination again. The worker never substitutes an image or drops one silently.
These checks use existing columns. They cannot recall an already dispatched
request or remove a copy previously downloaded from the website/social network.
The optional local mock receiver records the prepared JPEG's SHA-256 alongside
its media ID, allowing recipes to verify the actual prepared image without
including image bytes in the receipt.

Combined acceptance sets `sponsor_site_visibility_held` for newly approved sponsors:
their site profile, builder identity, logo and public media routes remain private.
Existing website visibility is preserved for previously approved sponsors. The
explicit **Publish profile on the website** action releases this hold after server
validation. New ordinary dossier approvals also set the hold; saving advanced
metadata preserves it. Social preparation/approval never releases it. Image previews use the existing
authenticated admin media endpoint, so private assets can be reviewed without
publishing them on the website. Public queries tolerate pre-023
schemas while the new worker requires both migrations.
Database guards prevent older batch/draft controls from changing the contents,
membership or lifecycle of an authorized, in-flight or uncertain batch. Save the
delivery as a draft or cancel its authorization before changing its source. Mixed
OpenG7/OpenG20 legacy batches must be split before a destination can be approved.

Claims use PostgreSQL row locks with `SKIP LOCKED` and, with migration 042,
a second lease for the effective provider/account/mode tuple. LinkedIn organization
IDs and URNs identify the same account; OpenG7/OpenG20 feeds sharing it serialize
their sends. Live approvals reserve a 60-second technical window. This fixed spacing
is not a provider quota or a promised cadence. Mock spacing is zero, while concurrent
claims remain serialized. Approval checks the database clock after acquiring locks.
Every claim advances the delivery version and account fence. Provider requests,
image-reference persistence and completion check the active authority and five-minute
leases. The first actual dispatch starts live spacing against the database clock;
future recipe times and resumed backlogs cannot bypass it. Other accounts can advance.
An expired or ambiguous lease remains held for investigation, rather than admitting
another send. A legacy overlapping authorization becomes blocked with
`ACCOUNT_SLOT_RESERVED` and an explicit qualification audit; published history is
never silently rewritten. Reprepare and review the exact remaining proposal.
Remote publication, its local result and audit cannot share
one distributed transaction; a timeout, 5xx, missing post ID or failed database
commit after sending therefore **never causes a blind retry**. A definitely
rejected rate limit can retry with bounded backoff (four attempts maximum).
LinkedIn image upload references persist so processing can resume without uploading
a new image each time. Images are read from approved storage, hashed and converted
to JPEG; arbitrary external image URLs are never downloaded.

The old immediate `/publication-batches/publish-social` endpoint returns 409
`FINAL_APPROVAL_REQUIRED`. Its UI action now opens final preparation. Historical
legacy sends in `publishing`, `published` or `failed` block a competing new batch
delivery until their outcome is investigated. During rollout, stop old API workers
before starting the new version; do not run versions with different sending rules
concurrently.

## Exceptions and recovery

- **Blocked/draft `SOURCE_CONTENT_MISSING`:** at least one source block or its dossier identity
  is missing from the final message. Restore the complete block, or correct its
  source under `/admin/fundraiser/publications/drafts`, recompose, save and approve
  again. This also applies to earlier abbreviated authorizations; no historical
  snapshot is silently rewritten. The drawer provides the source-draft link.
- **Uncertain `SOURCE_CONTENT_MISSING`:** a provider response may have been
  received before the content check failed, for example when the dossier identity
  changed during dispatch. Inspect the result observations and actual account.
  This state cannot be edited, and reconciliation applies the same content check:
  a real existing post can therefore remain uncertain. Keep that evidence; never
  attest absence or authorize another send when the post exists. Closing such a
  case requires the dedicated historical/obligation proof work tracked in
  SP19Ã¢â‚¬â€œSP21, rather than rewriting the approved snapshot or forcing published.
  The drawer and reconciliation feedback show investigation guidance in both
  languages, without an edit link or approval action in this state.
- **Blocked:** repair the connection, source, media or date; save the draft and
  approve again. Deliveries more than 24 hours overdue require rescheduling.
  A refunded or disputed payment remains ineligible: editing or approving the
  blocked delivery cannot bypass that requirement. After the worker revokes an
  authorization, replaying an earlier payment confirmation does not restore it.
- **Uncertain:** inspect the actual destination account. For text-only posts,
  supply the existing external ID; the API checks author, exact text and published
  state outside any open transaction. It retains a separate
  `reconciliation_result_observed` audit, then relocks the delivery and rechecks
  version, destination and credentials before qualified completion. A decision
  changed during HTTP or a completion failure preserves that observation without
  granting published status. Provider-verified evidence remains distinct from an
  original provider acknowledgement. A caller-owned transaction is refused with
  `RECONCILIATION_TRANSACTION_UNAVAILABLE`. Image cases require investigation of the image
  as well and are not automatically reconciled by text alone.
  An interrupted send has no automatic retry date. Provider lookup failures
  return `503 REMOTE_POST_UNVERIFIED`, leave the delivery uncertain and explain
  that an inaccessible identifier does not establish absence. Wrong content or
  account still returns `POST_MISMATCH`; neither result records success.
  Reconciliation rejects a changed simulation/live mode before checking the
  external reference, including when the server has been switched to mock mode.
- **Confirmed absent:** only after checking provider history, an operator can
  attest that no post was created and record a non-sensitive reason. This changes
  the job to blocked, revokes approval and releases only that delivery's account
  hold and obligation reservations. A newer blocked moderation decision can carry
  `accountRecoveryRequired`; its reason/restriction survives the same explicit
  absence review. Neither path grants N0, approval, a resend or a refund. An incorrect
  human attestation can still cause a duplicate; it is audited.
- **Pause:** stops future claims; an already submitted provider request cannot be
  recalled. Disabling the worker leaves persistent state available for inspection.
- **Restart/database interruption:** the next worker reconciles expired claims
  into exceptions. Audit or completion failure never returns a false success.
  An active claim's provider response is first committed independently as
  `publication_automation.provider_result_observed`, with delivery, claim version,
  feed, mode and external ID/URL. Replaying the same observation has no new effect;
  a conflicting reference is rejected. Completion failure leaves the delivery
  uncertain and does not mark its batch or sponsors published. If the observation
  itself fails, the uncertainty audit retains those references when writable.
  Inspect both observations and uncertainty audits before attesting absence.
  A database outage or process interruption before either write can still lose
  the local reference and requires inspection of provider history.
  A successful provider response received after claim loss is retained in
  `publication_automation.late_result` with the claim version and external ID/URL;
  it does not change the current delivery or its projections. Inspect this audit
  and provider history before attesting absence or authorizing another attempt.
  A request submitted before lease expiration or revocation cannot be recalled.

With migration 043, `check-visibility` records dated, immutable observations against
the qualified fulfilment evidence. The command requires delivery ID/version,
confirmation and a UUID request ID; an identical replay adds no second observation.
It compares the historical proof's text/account, not an edited current draft.
Verified content is `visible`; a provider mismatch is `changed`; inaccessible
403/404, network failure and unsupported media verification remain `unknown`.
None establishes deletion by assumption. These observations preserve payment,
fulfilled obligations and original evidence. They authorize no replacement send
or automatic compensation. Mock/historical deliveries without qualified evidence
return `VISIBILITY_EVIDENCE_REQUIRED`.

The [provider format qualification](../technical/publication-formats.md) separates
one delivered JPEG from a multi-image collection. Every derived image remains a
media investigation for reconciliation, even when it has no source-asset foreign
key; a composite cannot be qualified through text-only verification.

The cockpit provides the operational summary and exceptions; it does not send a
new daily email or external chat notification. Existing operations monitoring
remains separate. Settings changes affect future recurring slots, not dates already
prepared. Cancel or reschedule existing slots explicitly when changing cadence.

Historical `social_publication_jobs` are exposed by a read-only admin GET endpoint.
The older `buildSocialPublicationText` summary generator and
`publishSocialPublicationJob` sender have no caller in the mounted application
composition; the job creator is exercised only by compatibility/persistence tests.
Their legacy summaries do not feed the active dispatch. Current publication uses
the complete shared recognition renderer and the separate
`publication-automation/provider.ts` worker with exact source approval. An older
job, truncated summary or displayed historical URL grants no new send authority.

## Validation and references

Manual assignments to batches and slots, and slot capacity reductions, now lock
the shared parent before counting and changing membership, in the order slot,
batch, drafts. Coupled schedule changes commit together; failures roll them back.
The future-date guard uses the database clock after lock waits.
Live automatic completion locks the delivery first, then the same slot and batch,
before updating draft and slot projections. A deterministic PostgreSQL test
reproduced a deadlock with the earlier batch-before-slot completion order and
passes with this order; a changed association cannot produce published projections.
`tests/integration/publication-capacity-concurrency.integration.mjs` reproduces
last-place races and checks the corrected paths with disposable PostgreSQL 16.
These parent-lock tests cover membership capacity. They do not by themselves
qualify text fitting or account scheduling on every manual assignment path.
Shared account reservations protect approval and dispatch, and private
preparation coordinates feeds as described above. Qualify the remaining manual
paths against [SP07/SP12Ã¢â‚¬â€œSP17](../development/sponsorship-publication-tasks.md#sp12)
before claiming complete path coverage.

`tests/publication-automation.test.mjs` exercises provider payloads, destination
isolation, time zones/DST, error classification, upload resumption and remote checks.
`tests/integration/publication-automation.integration.mjs` uses disposable PostgreSQL
for migrations, concurrent claims/planning, source revocation, approval versions,
stale leases and a database failure after provider success. Browser fixtures cover
exact approval, edits, stale versions, exceptions, mobile focus and accessibility.

[`publication-worker-claims.integration.mjs`](../../tests/integration/publication-worker-claims.integration.mjs)
uses disposable PostgreSQL and simulated provider responses to resume an expired
worker after reconciliation and a newer claim, including late results and image
reference writes. No request reaches an external provider.

[`publication-media-scope.integration.mjs`](../../tests/integration/publication-media-scope.integration.mjs)
uses disposable PostgreSQL to cover foreign-image refusal without command writes
or storage reads, both dossiers of a batch, the global editorial catalogue,
batch filtering before the catalogue limit, combined pending-dossier acceptance,
and revocation of older authorizations before dispatch. These scope checks use
the existing media/source snapshots and require no migration.

### Local connection recovery recipe

`yarn test:e2e:identity` includes
[social-connection-recovery.spec.ts](../../tests/identity/social-connection-recovery.spec.ts).
It requires Node 22, Yarn 4, local Docker with `postgres:16-alpine` and Chromium.
To run only this scenario after the API and production Angular builds:

```sh
yarn exec playwright test --config tests/playwright-identity.config.mjs social-connection-recovery.spec.ts
```

The browser uses the real API, disposable PostgreSQL and a signed local OIDC
provider. The Facebook and LinkedIn HTTP adapters use a local protocol fixture.
Its `live` adapter mode exercises HTTP requests, but both base URLs are fixed to
the fixture's loopback origin, credentials are synthetic, and no `.env` is read.
No external social account is contacted. The receiver deliberately does not
deduplicate posts, so unintended resends remain observable.

The scenario checks missing credentials, an incorrect LinkedIn organization,
expiry before dispatch, a provider `403`, and an independent OpenG20 destination.
After credentials change and the API restarts, connection checks must be renewed;
blocked deliveries remain blocked. Saving the revised delivery as a draft binds
the changed destination and requires fresh, versioned approval. A draft prepared
before account configuration can be revised after configuration: it must still be
an unapproved draft with zero attempts, no publication or provider result, and no
account reservation or lease. This case releases no account state. An empty
account with any such history still returns `CONNECTION_REQUIRED`; an existing
or uncertain reservation must be reconciled rather than silently discarded.
The worker sends after the browser closes,
then restarts and refreshes stale connection checks without sending again.
Assertions also cover reader/anonymous/origin refusals, worker confirmation,
FR/EN mobile layout, accessibility, unchanged financial/email counts, attributed
approval/publication audits and absence of credentials from responses/UI/audit.

Evidence is under `test-results/identity/`: the JSON result and attachments include
the mobile screenshot and synthetic provider receipts/audits. This recipe does not
qualify real provider permissions, OAuth enrollment, token renewal, image upload,
HTTPS or external publication. Those require a separately scoped test environment.

Local evidence, 25 September 2026, Windows / Node 22.23.2, `7f57937` plus these
working-tree changes: the social scenario passed in 132.9 seconds, with 13
provider requests, four send attempts (including the rejected LinkedIn request),
three posts and 38 audit entries. All 31 publication UI tests passed. The recipe
exposed a nested `main` landmark in the cockpit; the page now relies on the admin
layout's existing landmark, and mobile/desktop accessibility checks cover the
whole cockpit. The UI suite's local Web server required manual shutdown after
the assertions; the runner then exited successfully.

The complete identity suite finished with **8 passed / 1 failed**: the SMTP
journey timed out waiting for the accepted result after releasing its local SMTP
gate. The failure also reproduced in isolation and with the unchanged `main`
stack helper, so that run was not fully passing. Diagnostic traces are under
`test-results/identity-smtp-isolated/` and `test-results/identity-smtp-baseline/`.
API and Angular/SSR builds, TypeScript, lint and
targeted formatting passed; existing warnings remain for the 823.59 kB initial
Angular bundle (800 kB budget) and the unused ESLint directive in `smoke-public.mjs`.

The follow-up [SMTP diagnosis and validation](../email-smtp.md#local-mailpit-greeting-delays)
on 25 September identified Mailpit reverse DNS delaying the local greeting.
Disabling that lookup for local test containers restored the complete identity
suite to **9/9 passing**, including this social recovery journey.

### Other delivery recipes

The isolated browser recipe
`tests/playwright/publication-payment-ineligibility-acceptance.spec.ts` follows
three confirmed 500 CAD sponsorships through scheduling, a full refund and a
signed dispute event. It checks that the worker blocks those four deliveries
before their deadline, while the eligible control sends once to each destination.
It also checks payment replay, audit and dossier links. See the
[recipe and limits](../sponsorship-e2e-coverage.md#recette-navigateur--paiement-invalidÃƒÂ©-aprÃƒÂ¨s-programmation).
This does not recall an already submitted provider request or decide whether an
existing public website profile should be withdrawn.

`tests/playwright/publication-uncertain-recovery-acceptance.spec.ts` follows two
lost-response outcomes on both OpenG7 channels, restarts only the disposable API,
then checks verified reconciliation and explicitly approved resending after human
absence review. Provider receipts and audit prove one post per delivery; healthy
controls prove the restarted worker is processing other jobs. See the
[recovery recipe and limits](../sponsorship-e2e-coverage.md#recette-navigateur--rÃƒÂ©sultat-incertain-et-reprise-sans-doublon).

Provider contracts: [LinkedIn Posts API](https://learn.microsoft.com/en-us/linkedin/marketing/community-management/shares/posts-api?view=li-lms-2026-06),
[LinkedIn Images API](https://learn.microsoft.com/en-us/linkedin/marketing/community-management/shares/images-api?view=li-lms-2026-06),
[LinkedIn organization roles](https://learn.microsoft.com/en-us/linkedin/marketing/community-management/organizations/organization-access-control-by-role?view=li-lms-2026-06),
and [Meta's Page SDK](https://github.com/facebook/facebook-nodejs-business-sdk/blob/main/src/objects/page.js).
