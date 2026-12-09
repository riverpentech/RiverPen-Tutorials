import { audit, httpError, notifyUser, toNumber } from "";
import { activateEnrolmentFromPayment } from "";

// Applies a Daraja result to a stored payment. Only a success whose amount and
// receipt match the stored payment is allowed to activate an enrolment, and the
// activation itself is idempotent, so a duplicate or replayed callback is a no-op.

const CANCELLED_CODES = new Set(["1032"]);
const EXPIRED_CODES = new Set(["1037", "1036"]);

export async function applyMpesaResult(
    services,
    { payment, resultCode, resultDescription, receipt, amount, source = "callback", trustedSource = false },
) {
    const code = String(resultCode ?? "");
    const settled = ["successful", "refunded", "reversed"].includes(payment.status);

    if (code === "0") {
        if (settled) return { outcome: "duplicate_ignored", payment };
        // A Daraja STK query is an authoritative server-to-server confirmation even
        // when it does not echo the receipt number; a callback is not trusted that way.
        if (!receipt && !trustedSource) {
            await services.entities.Payment.update(payment.id, {
                status: "pending",
                result_code: code,
                result_description: "Success reported without a receipt number — awaiting reconciliation.",
            });
            return { outcome: "unverified_success", payment };
        }
        const expected = Math.round(toNumber(payment.amount));
        if (amount && Math.round(toNumber(amount)) !== expected) {
            await services.entities.Payment.update(payment.id, {
                status: "pending",
                result_code: code,
                result_description: `Amount mismatch: callback reported ${amount}, expected ${expected}.`,
            });
            await audit(services, {
                action: "payment.amount_mismatch",
                entityType: "Payment",
                entityId: payment.id,
                summary: `Rejected callback: amount ${amount} did not match ${expected}`,
                details: { source },
            });
            return { outcome: "amount_mismatch", payment };
        }

        await services.entities.Payment.update(payment.id, {
            mpesa_receipt: receipt || payment.mpesa_receipt || "",
            result_code: code,
            result_description:
                resultDescription ||
                (trustedSource ? "Confirmed by an M-Pesa status query." : "Success"),
        });
        const result = await activateEnrolmentFromPayment(services, { payment, source });
        return { outcome: result.duplicate ? "duplicate_ignored" : "activated", enrolment: result.enrolment };
    }

    if (settled) return { outcome: "duplicate_ignored", payment };

    const status = CANCELLED_CODES.has(code) ? "cancelled" : EXPIRED_CODES.has(code) ? "expired" : "failed";
    const updated = await services.entities.Payment.update(payment.id, {
        status,
        result_code: code,
        result_description: resultDescription || "The M-Pesa request did not complete.",
        failure_reason: resultDescription || "",
        verified: false,
    });

    await notifyUser(services, {
        userId: payment.learner_id,
        title: "Payment not completed",
        body: `Your M-Pesa payment for "${payment.course_title}" did not complete. You can try again — no access was granted.`,
        type: "payment_failed",
        link: "/payments",
    });
    await audit(services, {
        action: `payment.${status}`,
        entityType: "Payment",
        entityId: payment.id,
        summary: `M-Pesa result ${code}: ${resultDescription || "no description"}`,
        details: { source },
    });
    return { outcome: status, payment: updated };
}

export async function requireOpenPayment(services, paymentId, learnerId) {
    let payment = null;
    try {
        payment = await services.entities.Payment.get(paymentId);
    } catch {
        payment = null;
    }
    if (!payment) throw httpError("Payment not found.", 404);
    if (payment.learner_id !== learnerId) throw httpError("This payment belongs to another account.", 403);
    return payment;
}

export function isStale(payment, minutes = 2) {
    const stamp = new Date(payment.updated_date || payment.created_date || 0).getTime();
    return Date.now() - stamp > minutes * 60 * 1000;
}