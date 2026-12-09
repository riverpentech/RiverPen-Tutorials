import { z } from "zod";
import {
    audit,
    getActor,
    httpError,
    nowIso,
    requireActive,
    requireAdmin,
    toNumber,
} from "";
import { findAccessEnrolment, findPendingEnrolment, ensurePendingEnrolment } from "";
import { isMpesaConfigured, mpesaEnvironment, normalisePhone, stkPush, stkQuery } from "@/lib/mpesa";
import { applyMpesaResult, isStale, requireOpenPayment } from "@/lib/payment-result";

// M-Pesa payment domain. Amounts, currency and payable courses are always read
// server-side, and nothing the browser reports about a payment is trusted.

export const getMpesaReadiness = { method: "GET" }.handler(async () => ({
    configured: isMpesaConfigured(),
    environment: mpesaEnvironment(),
}));

function callbackUrl() {
    const request = getRequest();
    const origin = (() => {
        try {
            return new URL(request.url).origin;
        } catch {
            return "";
        }
    })();
    const token = secrets.get("MPESA_CALLBACK_SECRET") || "";
    return `${origin}/api/payments/mpesa/callback${token ? `?token=${encodeURIComponent(token)}` : ""}`;
}

export const initiateCoursePayment = createServerFn({ method: "POST" })
    .middleware([requireUser])
    .validator(z.object({ courseId: z.string().min(1), phone: z.string().min(9).max(15) }))
    .handler(async ({ data, context }) => {
        const base44 = context.getBase44();
        const services = base44.asServiceRole;
        const actor = requireActive(await getActor(services, context.user));

        if (!isMpesaConfigured()) {
            throw httpError("M-Pesa is not configured on this deployment yet, so paid enrolment is unavailable.", 503);
        }
        const phone = normalisePhone(data.phone);
        if (!phone) throw httpError("Enter a valid M-Pesa number, for example 0712 345 678.", 400);

        const course = await services.entities.Course.get(data.courseId).catch(() => null);
        if (!course || course.status !== "published") throw httpError("This course is not open for enrolment.", 404);
        const amount = toNumber(course.price);
        if (amount <= 0) throw httpError("This course is free — enrol directly instead.", 400);

        const access = await findAccessEnrolment(services, actor.id, course.id);
        if (access) return { alreadyEnrolled: true, enrolment: access };

        // A learner who tapped twice must not be charged twice.
        const recent = await services.entities.Payment.filter(
            { learner_id: actor.id, course_id: course.id, status: { $in: ["initiated", "pending"] } },
            { sort: "-created_date", limit: 5 },
        );
        const inFlight = (recent.items || []).find((payment) => !isStale(payment, 5));
        if (inFlight) {
            return {
                alreadyEnrolled: false,
                paymentId: inFlight.id,
                checkoutRequestId: inFlight.checkout_request_id || null,
                message: "A payment prompt is already open for this course. Complete it on your phone.",
                reused: true,
            };
        }

        await ensurePendingEnrolment(services, { learner: actor, course });
        const idempotencyKey = crypto.randomUUID();
        const payment = await services.entities.Payment.create({
            learner_id: actor.id,
            learner_email: actor.email,
            course_id: course.id,
            course_title: course.title,
            amount,
            currency: course.currency || "KES",
            phone,
            idempotency_key: idempotencyKey,
            status: "initiated",
            verified: false,
            environment: mpesaEnvironment(),
        });

        const push = await stkPush({
            phone,
            amount,
            accountReference: course.slug || "RIVERPEN",
            description: `RiverPen: ${course.title}`,
            callbackUrl: callbackUrl(),
            idempotencyKey,
        });

        if (!push.ok) {
            await services.entities.Payment.update(payment.id, {
                status: "failed",
                result_description: push.reason,
                failure_reason: push.reason,
                verified: false,
            });
            throw httpError(`M-Pesa could not start the request: ${push.reason}`, 502);
        }

        const updated = await services.entities.Payment.update(payment.id, {
            status: "pending",
            merchant_request_id: push.merchantRequestId || "",
            checkout_request_id: push.checkoutRequestId || "",
        });
        await audit(services, {
            actor,
            action: "payment.initiated",
            entityType: "Payment",
            entityId: payment.id,
            summary: `Initiated M-Pesa payment for "${course.title}"`,
            details: { amount, currency: course.currency || "KES" },
        });

        return {
            alreadyEnrolled: false,
            paymentId: updated.id,
            checkoutRequestId: push.checkoutRequestId,
            message: push.customerMessage || "Check your phone and enter your M-Pesa PIN to complete the payment.",
        };
    });

export const checkPaymentStatus = createServerFn({ method: "POST" })
    .middleware([requireUser])
    .validator(z.object({ paymentId: z.string().min(1) }))
    .handler(async ({ data, context }) => {
        const base44 = context.getBase44();
        const services = base44.asServiceRole;
        const actor = await getActor(services, context.user);
        const payment = await requireOpenPayment(services, data.paymentId, actor.id);

        if (["successful", "failed", "cancelled", "expired"].includes(payment.status)) {
            return { status: payment.status, verified: payment.verified, receipt: payment.mpesa_receipt || null };
        }
        if (!payment.checkout_request_id || !isMpesaConfigured()) {
            return { status: payment.status, verified: payment.verified, receipt: null };
        }

        const query = await stkQuery({ checkoutRequestId: payment.checkout_request_id });
        const raw = query.raw || {};
        if (query.ok && typeof raw.ResultCode !== "undefined") {
            const applied = await applyMpesaResult(services, {
                payment,
                resultCode: String(raw.ResultCode),
                resultDescription: raw.ResultDesc || raw.ResponseDescription || "",
                receipt: raw.MpesaReceiptNumber || null,
                amount: raw.Amount || null,
                source: "query",
                trustedSource: true,
            });
            const fresh = await services.entities.Payment.get(payment.id);
            return {
                status: fresh.status,
                verified: fresh.verified,
                receipt: fresh.mpesa_receipt || null,
                outcome: applied.outcome,
            };
        }
        return { status: payment.status, verified: payment.verified, receipt: null };
    });

export const getMyPayments = createServerFn({ method: "GET" })
    .middleware([requireUser])
    .handler(async ({ context }) => {
        const base44 = context.getBase44();
        const services = base44.asServiceRole;
        const actor = await getActor(services, context.user);
        const page = await services.entities.Payment.filter({ learner_id: actor.id }, { sort: "-created_date", limit: 50 });
        return page.items || [];
    });

export const listPayments = createServerFn({ method: "GET" })
    .middleware([requireUser])
    .validator(
        z.object({
            status: z.string().max(30).optional(),
            limit: z.number().int().min(1).max(100).optional(),
            cursor: z.string().max(200).optional(),
        }),
    )
    .handler(async ({ data, context }) => {
        const base44 = context.getBase44();
        const services = base44.asServiceRole;
        requireAdmin(await getActor(services, context.user));
        const query = {};
        if (data.status && data.status !== "all") query.status = data.status;
        const page = await services.entities.Payment.filter(query, {
            sort: "-created_date",
            limit: data.limit || 25,
            ...(data.cursor ? { cursor: data.cursor } : {}),
        });
        const items = page.items || [];
        const totals = {
            successful: items.filter((payment) => payment.status === "successful").reduce((sum, p) => sum + toNumber(p.amount), 0),
            failed: items.filter((payment) => ["failed", "cancelled", "expired"].includes(payment.status)).length,
            pending: items.filter((payment) => ["pending", "initiated"].includes(payment.status)).length,
        };
        return { items, nextCursor: page.next_cursor || null, hasMore: Boolean(page.has_more), totals };
    });

export const reconcilePayment = createServerFn({ method: "POST" })
    .middleware([requireUser])
    .validator(z.object({ paymentId: z.string().min(1) }))
    .handler(async ({ data, context }) => {
        const base44 = context.getBase44();
        const services = base44.asServiceRole;
        const actor = requireAdmin(await getActor(services, context.user));
        const payment = await services.entities.Payment.get(data.paymentId);

        if (!payment.checkout_request_id) {
            throw httpError("This payment never reached Daraja, so there is nothing to reconcile.", 400);
        }
        const query = await stkQuery({ checkoutRequestId: payment.checkout_request_id });
        const raw = query.raw || {};
        if (!query.ok || typeof raw.ResultCode === "undefined") {
            throw httpError("Daraja did not return a result for this transaction yet. Try again shortly.", 502);
        }
        const applied = await applyMpesaResult(services, {
            payment,
            resultCode: raw.ResultCode,
            resultDescription: raw.ResultDesc || "",
            receipt: raw.MpesaReceiptNumber || payment.mpesa_receipt || null,
            amount: raw.Amount || null,
            source: "admin_reconcile",
            trustedSource: true,
        });
        const fresh = await services.entities.Payment.get(payment.id);
        await audit(services, {
            actor,
            action: "payment.reconciled",
            entityType: "Payment",
            entityId: payment.id,
            summary: `Reconciled payment as ${fresh.status}`,
            details: { outcome: applied.outcome },
        });
        return { payment: fresh, outcome: applied.outcome };
    });

export const recordRefund = createServerFn({ method: "POST" })
    .middleware([requireUser])
    .validator(
        z.object({
            paymentId: z.string().min(1),
            amount: z.number().min(1),
            reason: z.string().min(3).max(500),
            revokeAccess: z.boolean().optional(),
        }),
    )
    .handler(async ({ data, context }) => {
        const base44 = context.getBase44();
        const services = base44.asServiceRole;
        const actor = requireAdmin(await getActor(services, context.user));
        const payment = await services.entities.Payment.get(data.paymentId);

        if (payment.status !== "successful") throw httpError("Only a successful payment can be refunded.", 400);
        if (data.amount > toNumber(payment.amount)) throw httpError("Refund cannot exceed the amount paid.", 400);

        const refund = await services.entities.Refund.create({
            payment_id: payment.id,
            learner_id: payment.learner_id,
            amount: data.amount,
            currency: payment.currency || "KES",
            reason: data.reason,
            status: "processed",
            processed_by: actor.id,
            processed_at: nowIso(),
        });
        await services.entities.Payment.update(payment.id, {
            status: "refunded",
            result_description: `Refunded ${data.amount} ${payment.currency || "KES"}: ${data.reason}`,
        });
        if (data.revokeAccess && payment.enrolment_id) {
            await services.entities.Enrolment.update(payment.enrolment_id, { status: "refunded" });
        }
        await audit(services, {
            actor,
            action: "payment.refunded",
            entityType: "Payment",
            entityId: payment.id,
            summary: `Recorded refund of ${data.amount}`,
            details: { reason: data.reason, revokeAccess: Boolean(data.revokeAccess) },
        });
        return refund;
    });

export const listRefunds = createServerFn({ method: "GET" })
    .middleware([requireUser])
    .handler(async ({ context }) => {
        const base44 = context.getBase44();
        const services = base44.asServiceRole;
        requireAdmin(await getActor(services, context.user));
        const page = await services.entities.Refund.list({ sort: "-created_date", limit: 50 });
        return page.items || [];
    });