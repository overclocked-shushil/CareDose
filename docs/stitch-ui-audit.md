# Stitch UI Audit — CareDose Design Reference

**Audit Date:** 2026-11-29  
**Source Material Audited:**

- `design-reference/stitch_caredose_healthcare_design_system/caredose_design_system.md`
- 16 screen exports under `design-reference/stitch_caredose_healthcare_design_system/*/code.html`

> [!IMPORTANT] > **Original Reference Preservation:** All extracted Stitch files under `design-reference/` are preserved unchanged as the visual source of truth for **Warm Clinical Clarity**.

---

## 1. Missing Reference Assets

`caredose_design_system.md` (lines 259–270) references a `components/` sticker-sheet directory containing five canonical component HTML files:

| Referenced File              | Documented Variants                                                      | Status in Export         |
| ---------------------------- | ------------------------------------------------------------------------ | ------------------------ |
| `components/badge.html`      | `badge-numeric`, `badge-dot`                                             | **Missing from archive** |
| `components/button.html`     | `button-primary`, `button-icon`, `button-with-icon`                      | **Missing from archive** |
| `components/card.html`       | `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2` | **Missing from archive** |
| `components/tabs.html`       | `tabs-horizontal`, `tabs-with-icon`                                      | **Missing from archive** |
| `components/typography.html` | `typography-display`, `typography-body`, `typography-label`              | **Missing from archive** |

**What IS present in the 16 screen HTML files:**
Several component markers appear inline via `<!-- COMPONENT: ... -->` comments and `data-component-id` / `data-component-type` / `data-component-variant` attributes:

- `typography-display`
- `badge-status`, `badge-numeric`, `badge-success`, `badge-warning`, `badge-error`
- `card-action`, `card-elevated`
- `tabs-horizontal`
- `button-primary`, `button-with-icon`

**Absent variants:** `badge-dot`, `button-icon`, `card-interactive`, `card-interactive-2`, `tabs-with-icon`, `typography-body`, and `typography-label` do not appear as standalone sticker sheets. These components are implemented in `packages/ui` directly from the documented tokens in `caredose_design_system.md` without fabricating missing `design-reference/` files.

---

## 2. Inventory of All 16 Stitch HTML Screens

| #   | Screen Directory                                                    | Role / Portal      | Layout Shell                                                                                           |
| --- | ------------------------------------------------------------------- | ------------------ | ------------------------------------------------------------------------------------------------------ |
| 1   | `caredose_sign_in_role_entry`                                       | Authentication     | Centered single-column (`max-w-md`) card with 2-tab portal switcher                                    |
| 2   | `patient_family_today_s_medicines`                                  | Patient / Family   | Mobile shell (`max-w-md`), sticky header + progress card + tabs + 3-tab bottom nav                     |
| 3   | `patient_family_verified_consent_care_team`                         | Patient / Family   | Mobile shell (`max-w-md`), sticky header + consent card + care team cards + 3-tab bottom nav           |
| 4   | `nurse_caregiver_medication_administration_log`                     | Nurse / Caregiver  | Mobile shell (`max-w-md`), sticky header + shift progress + filter tabs + MAR cards + 3-tab bottom nav |
| 5   | `nurse_caregiver_shift_residents`                                   | Nurse / Caregiver  | Mobile shell (`max-w-md`), sticky header + filter tabs + resident cards + 3-tab bottom nav             |
| 6   | `nurse_caregiver_alerts_holds`                                      | Nurse / Caregiver  | Mobile shell (`max-w-md`), sticky header + alert/hold cards + 3-tab bottom nav                         |
| 7   | `organization_administrator_facility_overview_compliance_dashboard` | Organization Admin | Desktop `w-64` left sidebar + sticky top bar + 4 KPIs + 12-col split (`7+5`)                           |
| 8   | `organization_administrator_residents_consent_directory`            | Organization Admin | Desktop `w-64` left sidebar + sticky top bar + 3 KPIs + filterable directory table                     |
| 9   | `organization_administrator_staff_shifts`                           | Organization Admin | Desktop `w-64` left sidebar + sticky top bar + 3 KPIs + shift-filtered roster table                    |
| 10  | `organization_administrator_mar_audit_log`                          | Organization Admin | Desktop `w-64` left sidebar + sticky top bar + filterable audit ledger table                           |
| 11  | `organization_administrator_facility_settings`                      | Organization Admin | Desktop `w-64` left sidebar + sticky top bar + `max-w-4xl` settings sections + danger zone             |
| 12  | `platform_super_administrator_tenant_system_console`                | Super Admin        | Desktop `w-64` left sidebar + sticky top bar + 4 KPIs + 12-col split (`7+5`)                           |
| 13  | `platform_super_administrator_provision_organization`               | Super Admin        | Top back-bar header + centered `max-w-2xl` multi-section form                                          |
| 14  | `platform_super_administrator_system_health_security`               | Super Admin        | Desktop `w-64` left sidebar + sticky top bar + 4 KPIs + 12-col split (`7+5`)                           |
| 15  | `platform_super_administrator_billing_plans`                        | Super Admin        | Desktop `w-64` left sidebar + sticky top bar + 3 KPIs + invoice table                                  |
| 16  | `platform_super_administrator_global_audit_log`                     | Super Admin        | Desktop `w-64` left sidebar + sticky top bar + filterable platform events table                        |

---

## 3. Repeated Layouts & Navigation Patterns

1. **Authentication Shell (`caredose_sign_in_role_entry`):**

   - Centered brand mark (`44px` rounded-md `primary` icon badge + `CareDose` `headline-md` + subtitle `label-sm`).
   - `rounded-xl` `surface-container-lowest` card with `outline-variant` border, `p-gutter-xl`.
   - Segmented `tablist` switching between `Patient & family` (consent code login) and `Staff & admin` (work email + password).
   - Persistent informational safety notice footer (`verified_user` icon + plain-language disclaimer).

2. **Patient / Family & Nurse / Caregiver Shells:**

   - Sticky top header (`bg-surface border-b border-outline-variant`) with brand mark, active resident/staff context, and role-specific controls:
     - Patient/Family: Language selector pill, `Verified family consent` status badge, and `Large print` toggle (`aria-pressed`).
     - Nurse/Caregiver: Shift window pill (`07:00–15:00`).
   - Summary hero card (`bg-primary-container text-on-primary rounded-xl`) with progress bar (`bg-primary` track, `bg-inverse-primary` fill).
   - Sticky 3-column bottom navigation (`grid-cols-3`, `min-h-[52px]` per tab):
     - Patient/Family: `Today`, `Care team`, `Consent`.
     - Nurse/Caregiver: `MAR log`, `Residents`, `Alerts`.
   - Active navigation item uses `bg-secondary-container text-on-secondary-container`.

3. **Organization Admin & Super Admin Shells:**
   - Persistent `w-64` left sidebar (`bg-surface-container-low border-r border-outline-variant`) with brand lockup, 5-item vertical nav (`min-h-[44px]`), and bottom user profile block.
   - Sticky top bar (`bg-surface border-b border-outline-variant px-gutter-xl py-gutter-lg`) with `headline-md` title, tabular-nums metadata line, global status pill, and primary CTA button.
   - Content container constrained to `max-w-[1360px]` using `grid-cols-1 sm:grid-cols-2 lg:grid-cols-4` for KPI cards and `lg:grid-cols-12` (`lg:col-span-7` + `lg:col-span-5`) for primary/secondary workspace panes.
   - Sub-flow (`provision_organization`) replaces the sidebar with a contextual back header and `max-w-2xl` centered form.

---

## 4. Repeated Components & Token Usage

- **Cards:** All primary cards sit on `surface-container-lowest` (`#FFFFFF`) with `1px solid outline-variant` (`#BEC9C6`), `rounded-lg` (`16px`), and `p-gutter-xl` (`24px`). Nested callouts/rows sit on `surface-container-low` (`#F3F4F0`) with `rounded-md` (`12px`).
- **Badges:** Always `rounded-full` pills pairing a leading icon + `label-sm`/`label-md` text (`role="status"`). Uses semantic containers (`success-container`, `warning-container`, `error-container`, `secondary-container`, `surface-container`).
- **Tables:** Full-width with `overflow-x-auto`, bottom-bordered header cells (`label-md text-on-surface-variant`), row dividers (`divide-y divide-outline-variant`), monospace IDs/timestamps (`Source Code Pro`), and right-aligned action/status column.
- **Segmented Tabs:** `surface-container` background with `outline-variant` border, active tab uses `bg-primary text-on-primary`.
- **Buttons:** Primary (`bg-primary text-on-primary hover:bg-primary-container`), secondary/tonal (`bg-secondary-container text-on-secondary-container hover:bg-surface-variant`), destructive (`bg-error-container text-on-error-container hover:bg-error hover:text-on-error`).

---

## 5. Design Inconsistencies & Gaps to Resolve in Implementation

| Area                               | Finding in Stitch HTML                                                                                                                                       | Remediation in CareDose Foundation                                                                                                                                                                                  |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Supported Locales**              | `patient_family_*` screens offer English, Español (`es`), and 中文 (`zh`); other portals have no locale switcher.                                            | Configure `next-intl` for **English (`en`), Hindi (`hi`), and Kannada (`kn`)** and expose a reusable `LocaleSwitcher` across shells.                                                                                |
| **Medication Status Vocabulary**   | Screens only show ad-hoc labels (`Due next`, `Due now`, `Given`, `Upcoming`, `Held`).                                                                        | Define the canonical 8-status vocabulary (`Upcoming`, `Due`, `Overdue`, `Administered`, `Delayed`, `Refused`, `Not Given`, `Missed`) in `packages/shared` with paired icons, semantic tokens, and localized labels. |
| **Dark Mode Wiring**               | `dark-*` tokens exist in every Tailwind config script, but HTML elements hardcode `light-*` classes with no `dark:` variants or CSS variables.               | Map both light and dark semantic palettes to CSS custom properties (`--cd-*`) under `:root` and `.dark` so every component supports light and dark modes automatically.                                             |
| **Responsive Admin Shells**        | Admin sidebars (`w-64`) have no mobile/tablet collapse or drawer; `390px` and `768px` viewports overflow or squash content.                                  | Add a responsive mobile/tablet navigation drawer (`lg:hidden`) in the Organization Admin and Super Admin shells while keeping the `w-64` sidebar on `lg+`.                                                          |
| **Viewport Height & Fluidity**     | Screens hardcode `min-h-[1024px]` / `min-h-[884px]` and clamp Patient/Nurse shells to `max-w-md` even on desktop.                                            | Use `min-h-dvh` (`min-h-screen`) and allow Patient/Nurse layouts to stay calm and readable across `390px`, `768px`, and `1280px` (`max-w-2xl` / responsive grid on desktop).                                        |
| **Touch Targets (< 48px)**         | Several buttons use `min-h-[36px]`, `min-h-[40px]`, or `min-h-[44px]` (e.g., `large-print-toggle`, `toggle-pw`, table actions).                              | Enforce `min-h-[48px]` (`min-w-[48px]` for icon buttons) on primary/mobile interactive controls and >= `44px` on compact desktop table actions.                                                                     |
| **Runtime Dependencies**           | Screens rely on `cdn.tailwindcss.com`, Google Fonts `<link>` tags, and `Material Symbols Outlined`.                                                          | Remove Tailwind CDN; load `Instrument Sans`, `Alata`, and `Source Code Pro` via `next/font/google`; standardize icons on `lucide-react`.                                                                            |
| **Keyboard & Focus Accessibility** | Most `tablist` widgets lack arrow-key navigation / `tabindex` roving; `focus-visible` ring is only present on 1 button; `prefers-reduced-motion` is omitted. | Implement full keyboard navigation in `Tabs`, `Dialog`, `Drawer`, `DropdownMenu`, consistent `focus-visible` rings, and `@media (prefers-reduced-motion: reduce)` rules.                                            |
| **India Old-Age Home Context**     | Stitch placeholders use US/Western facility names, USD billing, and HIPAA copy.                                                                              | Use realistic, clearly fictional India-context placeholder data (e.g., Bengaluru / Mysuru / Pune care homes, IST timezone formatting) in UI previews, while keeping zero real patient data.                         |
