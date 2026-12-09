"use client";

import { useServerQuery, useServerFn, useMutation, useNavigate } from "@/lib/legacy-api-compat";
import { useEffect, useRef, useState } from "react";
import { CheckCircle2, Loader2, Smartphone } from "lucide-react";
import { toast } from "sonner";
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
    const pollRef = useRef(null);
    const navigate = useNavigate();

    const { data: readiness } = useServerQuery(getMpesaReadiness, ["mpesa-readiness"]);
    const initiate = useServerFn(initiateCoursePayment);
    const check = useServerFn(checkPaymentStatus);

    const mutation = useMutation({
        mutationFn: () => initiate({ data: { courseId: course.id, phone } }),
        onSuccess: (result) => {
            if (result.alreadyEnrolled) {
                navigate({ to: "/learn/$courseId", params: { courseId: course.id } });
                return;
            }
            setPaymentId(result.paymentId);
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
                    clearInterval(pollRef.current);
                    setTimeout(() => navigate({ to: "/learn/$courseId", params: { courseId: course.id } }), 1200);
                } else if (["failed", "cancelled", "expired"].includes(status.status)) {
                    setMessage("That payment did not complete. You can try again — no access was granted.");
                    clearInterval(pollRef.current);
                }
            } catch {
                // Keep polling: a transient query failure is not a payment outcome.
            }
        }, 5000);
        return () => clearInterval(pollRef.current);
    }, [paymentId, verified, check, navigate, course.id]);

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

                {!configured && (
                    <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                        M-Pesa is not configured on this deployment yet. An administrator needs to add the Daraja credentials
                        before paid enrolment can complete.
                    </p>
                )}

                {verified ? (
                    <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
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
                        <Button
                            variant="outline"
                            className="w-full"
                            onClick={async () => {
                                const status = await check({ data: { paymentId } });
                                if (status.status === "successful") {
                                    setVerified(true);
                                    navigate({ to: "/learn/$courseId", params: { courseId: course.id } });
                                } else {
                                    toast.info(`Payment status: ${status.status}`);
                                }
                            }}
                        >
                            I&apos;ve paid — check now
                        </Button>
                    </div>
                ) : (
                    <div className="space-y-4">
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