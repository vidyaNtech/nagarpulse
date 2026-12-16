# NagarPulse — Live Judge Demo Guide & Presenter Reference

## Quick Credentials & URLs

- **Entry URL:** `/` (Login & Registration with **Citizen** and **Authority** portals only — no public Subordinate preview links)
- **Dashboard URL:** `/dashboard` (renders Citizen or Authority command center based on authenticated session role)
- **Field Task URL:** `/field-task/<ticketSlug>?token=<dispatchToken>` (cross-tab & cross-device self-verifying `np_...` Base64URL token + `localStorage` active-token registry)
- **Offline / Vercel Mode:** When `TEXTBEE_API_KEY` / `TEXTBEE_DEVICE_ID` are unset, `/api/otp` and `/api/send-sms` fall back cleanly to simulated mode (`{ ok: true, simulated: true }`) and display the 6-digit OTP on screen via HMAC-signed challenge tokens (`OTP_SECRET`).

### Test Credentials (Verified in Code)
| Role | Identifier | Password | Notes |
| --- | --- | --- | --- |
| **New Citizen** | Any 10-digit Indian mobile | Any password | Starts with **0 reports**, **0 pins in Mine**, and **0 Civic Points** |
| **Demo Citizen** | `8618130718` | `Demo@1234` | Pre-seeded **Ramesh Kumar** (Mysuru, Ward 24) — starts at **0** personal reports/points |
| **Authority (Mysuru)** | `MYS-AUTH-001` | `Auth@2024!` | **Ananya Rao**, Mysuru District (All 8 Wards) — click **Verified Demo Roster → Fill Credentials** |
| **Authority (Bengaluru)** | `BLR-AUTH-001` | `Zone@2024!` | **Siddharth Gowda**, Bengaluru Urban District (All 10 Wards) |
| **Authority (Shivamogga)** | `SHV-AUTH-001` | `Exec@2024!` | **Rajeshwari Kulkarni**, Shivamogga District (All 4 Wards) |

> Tip: Switch language anytime between **English**, **ಕನ್ನಡ**, and **हिंदी** using the top language switcher — `LanguageProvider` updates navigation, filters, categories, statuses, AI cost plans, Work-Order PDFs, and Field Task pages reactively across tabs.

---

## 5-Step Live Demo Walkthrough

### Step 1 — Clean Slate & Login Hygiene
1. Open `/` and confirm only **Citizen** and **Authority** login tabs appear.
2. Register a fresh Citizen account (or sign in as Demo Citizen `8618130718` / `Demo@1234` using the displayed simulated OTP).
3. On `/dashboard`, open **My Reports** and select the **Mine** filter pill — verify **0 reports**, **0 pins in Mine**, and **0 Civic Impact Points**.
4. Open any pre-seeded open issue card (e.g., `#NGR-W24-8841`) and point out that **Rating stars**, **Confirm & Close**, and **Reopen** are strictly hidden prior to citizen sign-off, and **Delete Report** does not appear on another user's ticket.

### Step 2 — Duplicate Guard, Commenting & Owner-Only Delete
1. Click **Report Civic Issue** and attempt to submit a duplicate complaint matching an existing Mysuru Ward 24 issue:
   - Ward: `Ward 24 • Kuvempunagar`, Landmark: `Near Kuvempunagar Bus Stand`
   - Category: `Pothole`, Title: `Deep Pothole on Bogadi Main Road`
2. The **Duplicate Issue Detected** modal intercepts submission. Click **Comment / View Card** (auto-closes the drawer, highlights the existing issue modal, and auto-focuses the comment box) or click **Hype / Upvote** (`+5` Civic Points). Post a comment and refresh to confirm persistence in `issueStore`.
3. Re-open **Report Civic Issue** and submit a **distinct new issue** in Mysuru Ward 24 (using a different title/location or clicking **"Submit Separate Issue"**). Confirm:
   - Your new ticket appears in **My Reports** and **Mine** filter (`+50` Civic Points).
   - **Delete Report** appears **only** on your own non-closed report (delete a scratch report if you want to demo instant removal from map, feed, and Authority queue, then keep one submitted ticket for Steps 3–5).

### Step 3 — District Authority Verify, AI Plan & Work-Order Dispatch
1. Sign out and sign in under the **Authority** tab with `MYS-AUTH-001` / `Auth@2024!` (or via **Verified Demo Roster → Fill Credentials**).
2. Locate the newly submitted Ward 24 complaint in `/dashboard`, review the **NagaraPulse AI** breakdown (crew count, materials BOM, daily market cost estimate `₹`, and permanent-fix approach), and click **Verify & Assign**.
3. Choose priority/SLA, optionally switch the Work-Order preview language (**English / ಕನ್ನಡ / हिंदी**), and click **Verify, Assign & Dispatch**:
   - Downloads **`WorkOrder_<TicketID>.pdf`** cleanly.
   - Opens WhatsApp unsaved-number Click-to-Chat (`https://api.whatsapp.com/send?phone=91...`) alongside fallback **Copy Message & Link** and `/api/send-sms` dispatch.
4. Copy the generated `/field-task/<ticketSlug>?token=...` link from the Authority row or dispatch toast.

### Step 4 — Cross-Tab / Multi-Device Field Task Execution & AI Fund Audit
1. Open `/field-task/<ticketSlug>?token=...` in a **new browser tab or incognito window**.
2. Confirm the link validates via the self-verifying token payload (`ticketId`, `ward`, `subordinateName`, `subordinatePhone`, `issuedAt`) without showing *"Invalid or Expired Field Dispatch Link"*.
3. Upload an **After** completion photo and enter field notes plus an expense claim:
   - Demo tip: Enter an expense `>35%` above the AI baseline (or reuse a bill ref like an existing ticket) to watch live **Budget Overrun Check / Duplicate Anomaly** flag in real time, then adjust to a compliant amount inside `±15%` and submit.
4. Confirm status advances to **`Pending Authority Verification`** (`proof_uploaded`).

### Step 5 — Strict Triple-Sign-Off Closure
1. Back in the **Authority** tab (`/dashboard`), click **Stage 2: Verify Work** on the `proof_uploaded` ticket, inspect the Before/After comparison and fund audit badges, and click **Verify & Finish Work** (`approveProof`). Status moves to **`Pending Citizen Confirmation`** (`pending_approval`) — Authority **cannot** skip Citizen sign-off.
2. Sign back in as the **original Citizen reporter** (same mobile/account used in Step 2).
3. Open the ticket in **My Reports**, select a **1–5 star rating**, enter brief feedback, and click **Confirm & Close**.
4. Confirm status updates to **`Closed`** (`resolved`), `+40` Verified Resolution points are awarded, **Delete Report** disappears on closed reports, and the `Closed` state persists after reloading `/dashboard`.

---

## 3-Minute Presenter Pitch Script

> **Hook (20s):**
> "Cities don't lack grievance forms — they fail at accountability after a complaint is filed. Citizens never see how budgets are estimated, ward staff can bypass sign-off, and dispatch links break outside proprietary apps. **NagarPulse** solves this with AI-benchmarked engineering plans, WhatsApp/PDF field dispatch with zero friction, and an unbreakable **Triple-Sign-Off** state machine."

> **Architecture & Language Accessibility (35s):**
> "NagarPulse runs on Next.js with reactive **English, ಕನ್ನಡ, and हिंदी** localization persisted via `LanguageProvider`, so a citizen, a District Commissioner, and a ward engineer all work seamlessly in their own language — right down to generated A4 **`WorkOrder_<TicketID>.pdf`** work orders and WhatsApp messages. On login, public screens expose only Citizen and Authority portals with 6-digit OTP verification (`/api/otp`) that integrates with TextBee SMS and safely falls back to HMAC-signed simulated OTP mode whenever SMS keys aren't configured."

> **Duplicate Guard & Ownership Isolation (35s):**
> "When a resident reports an issue, our normalized token + Haversine geo-matcher in `duplicateDetection.ts` intercepts duplicates before polluting the Authority queue. Residents can immediately **Hype** (`+5` points) or jump straight into **Comments** on the existing ticket. Every citizen's `My Reports`, `Mine` map filter, `Civic Impact Score`, and **Delete Report** action is strictly scoped by normalized mobile number and reporter ID — zero inherited seed data for new users."

> **Deterministic AI Estimates & Fund-Misuse Audit (45s):**
> "Every complaint is analyzed deterministically in `aiAnalyzer.ts`: an FNV-1a daily market index (`0.94–1.14`) keyed by date, category, and district scales hazard-specific crews (such as mandatory confined-space safety standby for drainage) and materials into a transparent `₹` baseline. When a subordinate submits completion expenses on `/field-task/[ticketId]`, four explicit audit rules run live: **Duplicate Invoice Ref**, **Duplicate Proof Image**, **Duplicate Claim Amount**, and **Budget Overrun Check** (`>35%` flagged, `>15%` or `<-35%` watch)."

> **Cross-Device Dispatch & Triple-Sign-Off Close (45s):**
> "District Authorities dispatch in one click: downloading a structured PDF work order and launching WhatsApp's unsaved-number endpoint (`api.whatsapp.com/send?phone=91...`) with a self-verifying `np_...` Base64URL dispatch token + `localStorage` sync so the link opens cleanly across tabs or devices. Finally, no single actor can close a ticket: **Stage 1** requires the Subordinate's after-photo proof (`proof_uploaded`), **Stage 2** requires Authority inspection (`pending_approval`), and **Stage 3** unlocks 1–5 star rating and final closure **strictly** for the original citizen reporter."
