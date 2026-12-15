"use client";

import { useClientQuery, useMutation } from "@/lib/client-data-hooks";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { CheckCircle2, Loader2, Smartphone } from "lucide-react";
import { toast } from "@/lib/notifications";
import { checkPaymentStatus, getMpesaReadiness, initiateCoursePayment } from "@/files/payment.functions";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatPrice } from "@/lib/format";

export default function MpesaCheckoutDialog({ course, open, onOpenChange }) {
    const [phone, setPhone] = useState("");
    const [paymentId, setPaymentId] = useState(null);
    const [message, setMessage] = useState("");
    const [verified, setVerified] = useState(false);
    const [pendingSince, setPendingSince] = useState(null);
    const [timedOut, setTimedOut] = useState(false);
    const [checkingNow, setCheckingNow] = useState(false);
    const pollRef = useRef(null);
    const router = useRouter();
    const openCourse = useCallback(
        () => router.push(`/learn/${encodeURIComponent(course.id)}`),
        [course.id, router],
    );

    const { data: readiness, error: readinessError, refetch: refetchReadiness } = useClientQuery(getMpesaReadiness, ["mpesa-readiness"]);
    const initiate = initiateCoursePayment;
    const check = checkPaymentStatus;

    const mutation = useMutation({
        mutationFn: () => initiate({ data: { courseId: course.id, phone } }),
        onSuccess: (result) => {
            if (result.alreadyEnrolled) {
                openCourse();
                return;
            }
            setPaymentId(result.paymentId);
            setPendingSince(Date.now());
            setTimedOut(false);
            setMessage(result.message || "Check your phone and enter your M-Pesa PIN.");
        },
        onError: (error) => toast.error(error?.message || "The payment request could not be started."),
    });

    useEffect(() => {
        if (!paymentId || verified) return;
        pollRef.current = setInterval(async () => {
            try {
                const status = await check({ data: { paymentId } });
                if (status.status === "successful") {
                    setVerified(true);
                    setMessage("Payment confirmed. Opening your course…");
                    toast.success("Payment confirmed — your course is unlocked.");
                    clearInterval(pollRef.current);
                    setTimeout(openCourse, 1200);
                } else if (["failed", "cancelled", "expired"].includes(status.status)) {
                    clearInterval(pollRef.current);
                    setPaymentId(null);
                    setPendingSince(null);
                    setMessage(`That payment ${status.status}. You can try again; no access was granted.`);
                }
            } catch {
                // Keep polling: a transient query failure is not a payment outcome.
            }
        }, 5000);
        return () => clearInterval(pollRef.current);
    }, [paymentId, verified, check, openCourse]);

    useEffect(() => {
        if (!pendingSince || verified) return;
        const timeout = window.setTimeout(() => setTimedOut(true), Math.max(0, 120_000 - (Date.now() - pendingSince)));
        return () => window.clearTimeout(timeout);
    }, [pendingSince, verified]);

    const checkNow = async () => {
        if (!paymentId || checkingNow) return;
        setCheckingNow(true);
        try {
            const status = await check({ data: { paymentId } });
            if (status.status === "successful") {
                setVerified(true);
                setMessage("Payment confirmed. Opening your course…");
                toast.success("Payment confirmed — your course is unlocked.");
                openCourse();
            } else if (["failed", "cancelled", "expired"].includes(status.status)) {
                setPaymentId(null);
                setPendingSince(null);
                setTimedOut(false);
                setMessage(`That payment ${status.status}. You can try again; no access was granted.`);
            } else {
                toast.info(`Payment is still ${status.status}.`);
            }
        } catch (error) {
            toast.error(error?.message || "We could not check that payment yet. Try again shortly.");
        } finally {
            setCheckingNow(false);
        }
    };

    const configured = readiness?.configured;

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle className="text-base">Pay with M-Pesa</DialogTitle>
                </DialogHeader>

                <div className="rounded-lg bg-secondary/60 p-4">
                    <p className="text-xs uppercase tracking-[0.14em] text-muted-foreground">Amount</p>
                    <p className="mt-1 font-heading text-2xl font-bold">{formatPrice(course.price, course.currency)}</p>
                    <p className="text-xs text-muted-foreground">{course.title}</p>
                </div>

                {readinessError && (
                    <p className="rounded-lg border border-border bg-muted/60 p-3 text-sm text-muted-foreground" role="status">
                        We could not check M-Pesa availability.{" "}
                        <button
                            type="button"
                            onClick={() => void refetchReadiness().catch(() => undefined)}
                            className="font-semibold text-primary hover:underline"
                        >
                            Try again
                        </button>
                    </p>
                )}
                {!readinessError && !configured && (
                    <p className="rounded-lg border border-warning/40 bg-warning/10 p-3 text-sm text-warning">
                        M-Pesa is not configured on this deployment yet. An administrator needs to add the Daraja credentials
                        before paid enrolment can complete.
                    </p>
                )}

                {verified ? (
                    <div className="flex items-start gap-2 rounded-lg border border-success/30 bg-success/10 p-4 text-sm text-success">
                        <CheckCircle2 className="h-4 w-4" /> {message}
                    </div>
                ) : paymentId ? (
                    <div className="space-y-3">
                        <div className="flex items-start gap-2 rounded-lg border border-border bg-card p-4 text-sm">
                            <Loader2 className="mt-0.5 h-4 w-4 animate-spin text-primary" />
                            <span>{message}</span>
                        </div>
                        <p className="text-xs text-muted-foreground">
                            Keep this open. Access is granted by the server once Safaricom confirms the transaction — never from
                            this browser.
                        </p>
                        {timedOut && (
                            <p role="status" className="rounded-lg border border-warning/40 bg-warning/10 p-3 text-sm text-warning">
                                This is taking longer than usual. The payment remains pending; you can close this window and check its status later.
                            </p>
                        )}
                        <Button
                            variant="outline"
                            className="w-full"
                            disabled={checkingNow}
                            onClick={checkNow}
                        >
                            {checkingNow ? "Checking payment…" : "Check payment status"}
                        </Button>
                    </div>
                ) : (
                    <div className="space-y-4">
                        {message && <p role="status" className="rounded-lg border border-border bg-muted/60 p-3 text-sm">{message}</p>}
                        <div>
                            <Label htmlFor="mpesa-phone">M-Pesa phone number</Label>
                            <Input
                                id="mpesa-phone"
                                inputMode="tel"
                                placeholder="0712 345 678"
                                value={phone}
                                onChange={(event) => setPhone(event.target.value)}
                                className="mt-1.5"
                            />
                            <p className="mt-1.5 text-xs text-muted-foreground">
                                You will receive an STK push prompt on this number.
                            </p>
                        </div>
                        <Button
                            className="w-full"
                            disabled={!configured || mutation.isPending || phone.replace(/\D/g, "").length < 9}
                            onClick={() => mutation.mutate()}
                        >
                            {mutation.isPending ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                                <>
                                    <Smartphone className="mr-1.5 h-4 w-4" /> Send payment request
                                </>
                            )}
                        </Button>
                    </div>
                )}
            </DialogContent>
        </Dialog>
    );
}
