---
sessionId: session-261215-003323-gd0t
---

# Requirements

### Outcome
Complete the remaining RiverPen transformation across public, learner, instructor, and administrator journeys—not just their dashboards. Retain the creamy light background, Syne, dominant blue, restrained amber, and cohesive dark theme while creating a rich, distinctive, animated experience.

### Scope and acceptance
- Complete remaining implementation across role workflows in substantial batches rather than stopping after isolated fixes. Browser or service limitations must not block unrelated implementation; report unverified scenarios separately.
- Preserve existing routes, features, business rules, APIs, authentication, permissions, and payment semantics; build on work already completed rather than redesigning working components unnecessarily.
- Provide consistent responsive navigation, page-specific loading, empty/error/retry states, accessible dialogs, and contextual feedback across workflows.
- Cover authentication, enrolment, payment, lesson progress, quizzes, assignments, course management, grading, profile, and administration with one coherent notification pattern. Essential decisions remain in dialogs, and persistent errors or important instructions remain visible inline.
- Add purposeful page, navigation, list, overlay, interaction, progress, and milestone motion with equivalent reduced-motion behavior; avoid gratuitous effects or inaccessible focus changes.
- Validate light/dark themes, mobile/tablet/desktop, keyboard and screen-reader semantics, and existing workflows; document any coverage that cannot be executed.

# Technical Design

### Existing foundation
`apps/web/app/globals.css` contains theme tokens; `lib/motion.ts` and `components/dashboard/DashboardMotion.tsx` provide motion conventions. `app/layout.tsx` mounts the shared Sonner host, `lib/notifications.ts` wraps it, and Radix-based `components/ui/dialog.tsx` and `components/shared/ConfirmActionDialog.tsx` provide overlay foundations. Mobile navigation, the inbox, user-scoped unread counts, query race protection, shared loading states, and initial learner, instructor, and admin improvements already exist. Recent targeted lint and TypeScript checks passed; browser and end-to-end coverage remain outstanding. Prioritize actual gaps over redoing completed work.

### Implementation approach
- Extend existing tokens and shared UI rather than introducing a second design system; use the existing `motion/react` conventions and CSS motion-safe/reduced variants. Inventory direct animation imports and global cursor behavior before cleanup. Adopt external components only after checking actual source, dependencies, compatibility, and license; Sonner and Radix remain the defaults.
- Standardize toast variants, configurable durations, actions, and asynchronous states through `lib/notifications.ts`. Assign each action one feedback owner, prevent duplicate or contradictory outcomes, and preserve inline form errors and durable payment instructions. Keep notification inbox data separate from transient toasts; reconcile the user-scoped bell and inbox after mutations, sign-in changes, and polling failures.
- Reuse shared dialog and drawer primitives, with responsive sizing, focus management, Escape and focus restoration. Add confirmation for irreversible actions; do not make a toast the only way to resolve a consequential decision.
- Extend shared skeleton and status patterns and add route-shaped loading boundaries where missing. Consume `useClientQuery` errors and `refetch` for explicit retry rather than treating errors as empty data; inspect the current `CoursePlayer.tsx` and other consumers before changing them. Preserve existing cached data during background refresh where appropriate.
- Refine public catalog and detail pages; learner course player, assessments, assignments, payments and progress; instructor course editing and grading; and admin tables and operations. Use feature-specific composed components where this reduces duplication without moving business logic into UI primitives.
- In `MpesaCheckoutDialog.tsx`, preserve server-authoritative payment status and pending/time-out behavior; coordinate manual checks and polling so a payment outcome causes only one transition, and replace fixed light-only status colors with theme-aware styles. Do not equate delayed or failed polling with a failed transaction.
- Document tokens, motion, toast, dialogs, and loading/error patterns in `apps/web/README.md` or a focused web UI guide.

### Key interfaces and flow
Continue the existing `toast.success/info/warning/error/loading/promise/dismiss` API, including Sonner options for durations and actions. Use `useClientQuery`'s `data`, `isLoading`, `error`, and `refetch` and existing mutation callbacks/invalidation; any changes must preserve their callers and user isolation.

```mermaid
graph LR
  Pages[Role workflows] --> Shared[Shared UI and motion]
  Pages --> Hooks[Client query and mutation hooks]
  Hooks --> API[Existing API functions]
  Pages --> Toast[Notification service]
  Toast --> Host[Sonner host]
  Pages --> Inbox[Notification inbox]
  Inbox --> Hooks
  Bell[Unread indicator] --> Hooks
```

### Areas expected to change
- Shared: `apps/web/app/globals.css`, `app/layout.tsx`, `lib/motion.ts`, `lib/notifications.ts`, `components/ui/`, `components/shared/`, `components/dashboard/`.
- Public and learner: `app/page.tsx`, `app/courses/`, `app/instructors/`, `app/(auth)/`, `app/(protected)/dashboard/`, `my-courses/`, `learn/`, `assessments/`, `assignments/`, `payments/`, `notifications/`, and relevant `CoursePlayer.tsx`, `AssessmentRunner.tsx`, `EnrolPanel.tsx`, `MpesaCheckoutDialog.tsx` and assignment components.
- Instructor and admin: `app/(protected)/instructor/`, `app/(protected)/admin/`, `components/CourseEditorShell.tsx`, `GradeDialog.tsx`, and `components/admin/`. Add route-specific `loading.tsx` or focused components only where needed.
- Final files depend on the workflow inventory; preserve unrelated existing modifications and avoid broad dependency removals without usage checks.

# Testing

### Validation
- Complete implementable work across all stages without waiting for unavailable browser tooling, accounts, or services; record those verification gaps separately and do not claim untested behavior is verified.
- For each stage run targeted ESLint and TypeScript/build checks; retain the previously successful production build as baseline, not proof of browser behavior. Add focused automated tests using existing test infrastructure if available; otherwise introduce only a proportionate, agreed-compatible runner if needed, or document the gap rather than claim automated coverage.
- Exercise success, failure, retry, repeated clicks, loading, empty data, and stale responses for representative authentication, free/paid enrolment, progress, quiz, assignment, grading, editing, and admin actions. Confirm no duplicate feedback and no critical state communicated only via toast.
- Verify payment pending, success, failure, delayed callback, polling errors, manual check races, and reopening against safe mocked/sandbox responses; never make real charges. Check inbox unread updates, account changes, polling failures and read mutations.
- Browser-check public and authenticated role journeys at mobile, tablet, desktop in light/dark and reduced-motion modes; verify keyboard navigation, focus traps/restoration, Escape, accessible labels/live regions, contrast, overflow, and loading transitions. Record inaccessible accounts, unavailable sandbox services, or unsupported tooling as explicit limitations.
- Check performance of representative pages for excessive animation/layout shifts and confirm no blocking custom cursor or unnecessary library duplication.

# Delivery Steps

###   Step 1: Complete shared design, motion, and overlays
The shared interface provides a consistent, accessible RiverPen visual and interaction foundation.
- Refine theme tokens, surfaces, focus treatments, and responsive styling in `globals.css` while preserving the cream, Syne, blue, and amber identity.
- Consolidate motion usage around `lib/motion.ts` and existing `motion/react` patterns; cover reduced motion, sidebar, content entrances, controls, and overlay transitions.
- Improve `dialog.tsx`, `ConfirmActionDialog.tsx`, dashboard navigation and shared loading/error components; verify keyboard behavior and focus restoration.
- Build on existing dialog, sidebar, loading and documentation changes; complete remaining shared implementation in one batch and run feasible targeted checks without blocking later stages on browser access.

###   Step 2: Complete notification and asynchronous feedback patterns
Transient feedback and the notification inbox behave consistently without conflicting operation outcomes.
- Refine `lib/notifications.ts` and the Sonner host for statuses, durations, actions and promise transitions; assign one feedback owner per operation.
- Review `Topbar.tsx`, `NotificationsClient.tsx` and query invalidation for user-scoped unread state, polling, read errors and sign-in transitions.
- Integrate consistent feedback and confirmations into existing mutations while retaining durable validation and decision content; preserve the already-correct ownership in `EnrolPanel.tsx` and `CourseDetailsForm.tsx` callers.
- Exercise success, failure, repeat-action and multiple-notification cases with targeted checks.

###   Step 3: Transform public and learner journeys
Discovery, enrolment, learning and assessment flows have cohesive responsive presentation and recoverable states.
- Refine remaining gaps in public navigation, catalog cards, course and instructor details, authentication and learner dashboard using existing components; build on implemented learner feedback and loading states.
- Improve `EnrolPanel.tsx`, `CoursePlayer.tsx`, `CourseOutline.tsx`, `AssessmentRunner.tsx`, and assignment flows with page-shaped skeletons, retries, accessible progress and restrained milestone motion.
- Make `MpesaCheckoutDialog.tsx` theme-aware and coordinate polling and manual checks without changing server-authoritative payment outcomes.
- Verify free enrolment, sandbox payment states, lesson progress, quiz and assignment outcomes across themes and reduced-motion settings.

###   Step 4: Finish instructor workflows
Instructor course creation, management and grading use the shared design and feedback patterns end to end.
- Build on the updated instructor dashboard; refine instructor course lists, editor forms and lesson/assessment dialogs without changing authorization or editing behavior.
- Improve grading, analytics, application and profile states with responsive layouts, targeted skeletons, validation, retry and confirmations where appropriate.
- Check course save, publish/review, assessment and grading success/failure paths; run targeted lint and workflow checks.

###   Step 5: Finish administrative workflows and cross-role verification
Administrative operations match the shared experience and the completed transformation has documented verification coverage.
- Build on the updated admin dashboard; refine admin users, instructors, courses, enrolments, payments, moderation, analytics, settings and audit screens with consistent tables, loading/error/empty states and safe action confirmations.
- Verify role-specific permissions, high-impact actions, notification behavior and responsive layouts without changing business rules.
- Run the production build and available automated checks; browser-check representative public and signed-in journeys for both themes, keyboard accessibility and reduced motion.
- Document untested workflows, unavailable services, and any remaining issues rather than treating a passing build as full completion.