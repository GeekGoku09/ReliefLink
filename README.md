# ReliefLink — Flood Help and Resource Coordination

ReliefLink is a mobile-friendly hackathon prototype for collecting community help requests and coordinating people and sample resources during a flood exercise. It gives a coordinator one review queue, lets volunteers see assigned work, and keeps prioritization with a person.

> **SIMULATION ONLY.** Every request, person, volunteer, location, and inventory count shown in the prototype is fabricated. The OpenStreetMap background has real street geography but no flood or emergency information. Do not use this prototype to request or provide emergency assistance.

## Problem statement

During a flood, people often ask for help through calls, messages, and social posts that separate response groups cannot see together. Volunteers may not know which requests have already been handled, who can take a task, or whether a resource is still available. A missed handoff can delay help and make residents repeat sensitive information.

ReliefLink provides a shared, privacy-aware coordination queue. Residents submit a concise request and approximate area; a coordinator reviews the context, sets a human-reviewed order, and assigns a volunteer; the assigned volunteer updates progress; and sample resources are tracked beside requests. Connectivity interruptions do not erase an offline draft.

## Project objectives

1. Capture a request, approximate location, and only the contact information needed for follow-up.
2. Give coordinators one queue for review state, assignments, progress, and sample stock.
3. Let a coordinator explain and change the review order; never automate medical urgency or dispatch decisions.
4. Restrict private location and contact details to the coordinator and explicitly assigned helper.
5. Keep a draft on the resident’s device when offline and submit it for human review after reconnection.
6. Label the prototype and every example record so no one mistakes it for live emergency information.

## Essential features

1. **Location-aware help form:** request category, short optional context, area or landmark, household count, and optional safe contact. Request pins are approximate.
2. **Coordinator queue and resources:** sample request statuses, clearly labelled inventory, human-written review context, and a Leaflet map.
3. **Assignment, status, and offline drafts:** assign a helper, mark progress or resolution, and keep a disconnected draft in browser IndexedDB until reconnect.

## Optional improvements

- **SMS or messaging handoff:** send an assignment link or status receipt through a locally approved channel.
- **District resource reporting:** add verified partner hubs, stock timestamps, and exportable anonymized summaries.

## Assumptions and boundaries

- The first demo uses local sample records and needs no Firebase project. This is a hackathon exercise, not an emergency reporting service.
- Riverbend is fictional. OpenStreetMap tiles provide visual street context; pins and resource hubs are fabricated and offset.
- A human checks context, confirms the request, sets review order, and chooses a volunteer. Review labels are not medical severity scores or response-time promises.
- No diagnosis, medical advice, eligibility decision, or automatic dispatch is made.
- Offline drafts remain in IndexedDB on the same browser until submitted. Do not enter sensitive details on a shared device. A real deployment needs a reviewed retention policy and a decision on local encryption and deletion.
- The role switcher demonstrates access states; it is not authentication. A real service must enforce identity and roles in Firebase rules and trusted claims, not in the interface.
- The reconnect flow adds a draft to the local, in-memory demonstration queue. It does not currently write to Firebase.

## User roles and flow

| Role | Can do | Location access |
| --- | --- | --- |
| Resident / requester | Submit an exercise request and see a local confirmation | Shares an area; no precise public pin |
| Coordinator | Review context, set order, assign a helper, update status | Can reveal private request details |
| Assigned volunteer | View assigned work and update progress | Can reveal private details only for their assigned task |
| Unassigned volunteer | See no private contact or precise location | No access |

**Flow:** resident chooses a need → enters an area and optional safe contact → submits online or saves an offline draft → coordinator reviews context and sets a human review level → coordinator assigns a volunteer → assigned helper confirms progress → work is marked complete → coordinator separately checks sample stock.

## Architecture

~~~text
Mobile browser (React + Vite)
  ├─ Resident form and coordinator / volunteer views
  ├─ Leaflet map + OpenStreetMap tiles (visual context only)
  ├─ IndexedDB pending-draft queue
  └─ Service worker caches the app shell
             │ authenticated online submission (production adapter)
             ▼
Firebase Authentication (trusted coordinator / volunteer / requester claims)
  └─ Cloud Firestore
       ├─ requestsPublic: approximate area, need, status, review signals
       ├─ requestsPrivate: contact and precise meeting details
       ├─ resources: stock, hub, checkedAt
       └─ volunteers: availability and service area
~~~

The Firebase client initializer, environment template, and rules are scaffolding. The current UI is driven by local sample state; it does not claim to be connected to a Firebase project.

## Database schema

Use random document IDs. Do not put names, phone numbers, or addresses in document IDs.

| Collection / document | Example fields | Access |
| --- | --- | --- |
| requestsPublic/{requestId} | requesterUid, need, areaLabel, peopleCount, status, reviewLevel, reviewSignals[], createdAt, assignedVolunteerUid, updatedAt | Requester’s own record; coordinator; assigned helper |
| requestsPrivate/{requestId} | requesterUid, contactMethod, preciseLocation, consentAt, expiresAt | Coordinator, requester owner, or assigned helper; no volunteer collection listing |
| resources/{resourceId} | name, quantity, unit, hubArea, checkedAt, updatedByUid | Signed-in responders read; coordinator writes |
| volunteers/{volunteerUid} | displayName, serviceAreas[], availability, activeTaskCount | Coordinator; volunteer reads self |

Never copy private fields into map markers, analytics, logs, exports, notifications, or public request documents. The rules are a starting point; validate them in the Firebase Emulator Suite before deployment. Set role claims from a trusted server.

## Transparent human review

The coordinator selects a review level: **Urgent review**, **Review soon**, or **Routine review**, checks the reporter-provided context, and explicitly marks the request ready to assign. A request may show context such as rising water reported for a person to verify. The app does not infer medical need, generate a priority score, decide eligibility, or assign volunteers automatically. Coordinators confirm information, document changes, and follow local response procedures.

## Sample data

Every row is invented for the demo. Names, locations, quantities, and statuses are not live.

| ID | Request or resource | Approximate area | Sample status / amount | Review context |
| --- | --- | --- | --- | --- |
| RL-2048 | Safe drinking water · 5 people | Eastbank, Block C | Needs review · unassigned | Water access interrupted |
| RL-2047 | Evacuation support · 3 people | Riverside, North | Assigned to Maya Rao | Household reports rising water |
| RL-2046 | Dry bedding · 2 people | Market quarter | In progress · Arjun Das | Shelter supplies requested |
| RL-2042 | Medication pickup · 1 person | West garden, Block A | Resolved · Maya Rao | Pickup coordinated by local team |
| RS-31 | Drinking water | Eastbank hub | 48 cases | Sample stock only |
| RS-28 | Dry blankets | Market quarter store | 26 kits | Sample stock only |
| RS-22 | Inflatable boat | North side depot | 1 available | Sample stock only |

New pins in the prototype are approximate demo markers, not live location records.

## Two-minute demonstration

| Time | Show | Say or do |
| --- | --- | --- |
| 0:00–0:15 | Simulation banner and dashboard | “ReliefLink brings scattered requests into one human-run queue. Everything here is made up; the street map is context only.” |
| 0:15–0:35 | Map and metric cards | Point out approximate pins and sample hubs. State that there is no live flood feed. |
| 0:35–0:55 | Open RL-2048 and review control | Change its review level and mark review complete. “A coordinator chooses the order. The context is visible; the tool makes no medical or dispatch decision.” |
| 0:55–1:15 | Assign Maya; reveal details; switch to Volunteer · Maya | “Private details are hidden until a helper is assigned.” Mark her task in progress. |
| 1:15–1:35 | Switch to Resident and submit a fictional request | Show the form and resulting coordinator review queue. Use no real names, numbers, or addresses. |
| 1:35–1:50 | Inventory and volunteer pages | Explain that counts and roster are sample data to verify before assignment. |
| 1:50–2:00 | Offline indicator and draft flow | “If disconnected, the draft stays in this browser and joins review after reconnect. Sync is simulated in this demo.” |

## 60-second pitch

When a flood disrupts a neighborhood, a request can arrive as a call, a social post, or a message to one volunteer. ReliefLink gives a small response team one place to review requests, track sample supplies, and see who has taken each task. Residents share an approximate area and only the details needed to coordinate. A coordinator reviews the context, sets the order, confirms the review, and assigns a helper. Contact details and private meeting information stay restricted to the coordinator and assigned volunteer. If internet access drops, the request draft waits on the device and enters review after reconnecting. Our prototype uses fictional people, locations, requests, and stock, with no live flood information. ReliefLink is a practical coordination layer designed around clear handoffs, human judgment, and privacy.

## Realistic build plan

| Priority | Work | Owner | Estimate | Checkpoint |
| --- | --- | --- | --- | --- |
| P0 | Confirm simulation wording, roles, privacy boundary, and request fields | Product / whole team | 30 min | Everyone can explain what is not real |
| P0 | Form, queue, manual review level, assignment, progress | UI developer | 3–4 hr | Sample request reaches completion |
| P0 | Sample inventory, roster, role views, privacy states | UI + design | 2 hr | Three roles demonstrated |
| P0 | IndexedDB drafts, reconnect flow, service-worker shell | UI developer | 1–2 hr | Offline draft appears after reconnection |
| P1 | Firebase Auth, trusted claims, public/private documents, rules | Backend developer | 2–3 hr | Coordinator and assigned helper access differs |
| P1 | Firestore listeners and inventory timestamps | Backend developer | 1–2 hr | Updates appear across signed-in clients |
| P1 | Mobile/keyboard pass, seed data, privacy copy, rehearsal | Whole team | 1 hr | Smooth two-minute demo |
| P2 | Messaging handoff or anonymized export | Whole team | After event | Only after core flow is stable |

Suggested team: one UI developer, one Firebase/data developer, and one product/design lead who also rehearses the demo. For a one-day event, keep authentication and deployment as stretch work. Never present the local prototype as a secure live service.

## Step-by-step implementation guidance

1. **Run the prototype:** install Node.js 20 or later, run npm install, then npm run dev. Open the local URL printed by Vite. Sample mode needs no Firebase project.
2. **Exercise the request path:** select “Request help,” enter invented values, submit, then return to the coordinator queue. Set review order, assign a volunteer, and advance status.
3. **Show role views:** switch between Coordinator, Volunteer · Maya, and Resident. In production replace this selector with Firebase Authentication and trusted claims.
4. **Demonstrate offline storage:** use browser developer tools to switch Network to Offline. Submit fictional values. Restore connectivity and confirm the draft enters the local review queue. This sync is simulated and in-memory.
5. **Create Firebase resources:** create a project, enable Authentication, and create Firestore. Copy .env.example to .env.local and set web-app values. Never put service-account credentials in the browser.
6. **Validate identity and rules:** implement sign-in before live writes. Deploy firestore.rules only after checking requester, coordinator, unassigned-helper, and assigned-helper access with the Firebase Emulator Suite.
7. **Connect Firestore:** write approximate fields to requestsPublic and contact / precise meeting details to requestsPrivate. Use server timestamps, random IDs, idempotency keys, bounded retries, and an explicit needs-review state. Avoid broad listeners on private documents.
8. **Make sync safe:** replace the demo reconnect handler with an authenticated worker. Prevent duplicate submissions, show waiting / submitted / failed state, and let people delete a local draft. Agree on local retention and shared-device behavior before collecting real personal details.
9. **Prepare the map:** retain OpenStreetMap attribution and its tile usage policy. Show coarsened locations to unassigned people; keep location out of logs and analytics. Do not add a flood overlay unless its source is current, licensed, and labelled.
10. **Rehearse with invented records:** check simulation labels on every screen, narrate human review, and identify Firebase and offline behaviors that are still simulated.

## Prototype files

- src/App.jsx — responsive screens, sample records, role demonstration, request workflow.
- src/offlineStore.js — IndexedDB queue for offline drafts.
- src/firebaseClient.js — optional Firebase app, authentication, and Firestore initializer.
- public/service-worker.js — app-shell caching and network fallback.
- firestore.rules — starting point for separating public and private documents.
- .env.example — Firebase web-client variable names; values intentionally blank.
