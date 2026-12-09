# Nexus founding beta release gates

The static preview at `/nexus/founding-beta` does not collect credentials, claim seats,
grant access, or accept payments. It is marked noindex and is not a protected page.
Do not add a live checkout link to this page by itself.

1. Use a separate member auth audience/project. Let Google handle a member's Google
   account passkey through Google sign-in; never read or export a password-manager
   vault. Member sign-in does not grant or use the Nexus admin role.
2. Confirm the intended merchant account for the business, not a ministry donation
   account. Configure hosted subscription checkout at USD 1.00 monthly and a
   self-service cancellation path. Disclose renewal, cancellation, and benefits
   before checkout. Do not pass a live key into frontend code or chat.
3. Configure a weekly Nexus Premium allowance and enforce the floor of half that
   allowance for beta members on the server. Define how each hosted run consumes
   credits, use a spend-based circuit breaker in addition to individual limits,
   and pause hosted calls when metering/charging fails. Consumer provider
   subscriptions are not the quota source.
4. Protect checkout with verified member identity. In one database transaction
   allocate at most seven reservations, one per verified account. Match each
   reservation to one provider checkout session. Release an abandoned seat only
   after verifying checkout has expired unpaid. Keep a confirmed founding slot
   assigned to the original member; cancellation ends access but does not admit
   an eighth founding customer. Waitlist subsequent users without charge.
5. Grant entitlement only after signature-verified, idempotently processed
   payment confirmation for the exact merchant, price, session, and reserved
   member. Never activate off the browser return URL. Reconcile webhook retries
   and out-of-order events and end entitlement at the paid-through date if
   canceled. Enforce quotas and beta access on the server using that entitlement.
6. Before inviting anyone, verify concurrent signup attempts, duplicate payments
   and events, seat expiry, refund/failure and cancellation paths, quota exhaustion,
   reset boundaries, and beta/admin isolation in a test environment. Perform a
   real end-to-end test-mode checkout before switching to live payments.

Proposed extra access: new member-facing Nexus experiments ahead of general
release. No admin access, access to other accounts, or provider credential access.
