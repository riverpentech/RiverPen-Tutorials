"use client";

import { useClientQuery, useMutation, useQueryClient } from "@/lib/client-data-hooks";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { AlertTriangle, CheckCircle2, Clock, XCircle } from "lucide-react";
import { toast } from "@/lib/notifications";
import { getAttemptPaper, startAssessmentAttempt, submitAssessmentAttempt } from "@/files/assessment.functions";
import LoadingBlock from "@/components/shared/LoadingBlock";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

function QuestionField({ question, value, onChange }) {
    const setValue = (next) => onChange(question.id, next);

    if (question.type === "multiple_select") {
        const selected = Array.isArray(value) ? value : [];
        return (
            <div className="space-y-2">
                {question.options.map((option) => {
                    const checked = selected.includes(option);
                    return (
                        <label key={option} className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-border/70 px-3 py-2 text-sm hover:border-primary/40">
                            <input
                                type="checkbox"
                                className="mt-0.5 accent-current"
                                checked={checked}
                                onChange={() =>
                                    setValue(checked ? selected.filter((item) => item !== option) : [...selected, option])
                                }
                            />
                            {option}
                        </label>
                    );
                })}
            </div>
        );
    }

    if (question.type === "single_choice" || question.type === "true_false") {
        return (
            <div className="space-y-2">
                {question.options.map((option) => (
                    <label key={option} className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-border/70 px-3 py-2 text-sm hover:border-primary/40">
                        <input
                            type="radio"
                            name={question.id}
                            className="mt-0.5"
                            checked={value === option}
                            onChange={() => setValue(option)}
                        />
                        {option}
                    </label>
                ))}
            </div>
        );
    }

    return (
        <Input
            aria-labelledby={`question-${question.id}`}
            value={typeof value === "string" ? value : ""}
            onChange={(event) => setValue(event.target.value)}
            placeholder="Type your answer"
        />
    );
}

export default function AssessmentRunner({ assessmentId }: { assessmentId: string }) {
    const queryClient = useQueryClient();
    const start = startAssessmentAttempt;
    const submit = submitAssessmentAttempt;
    const [attemptId, setAttemptId] = useState(null);
    const [startError, setStartError] = useState(null);
    const [answerDrafts, setAnswerDrafts] = useState({});
    const [result, setResult] = useState(null);
    const [submitError, setSubmitError] = useState("");
    const [now, setNow] = useState(() => Date.now());
    const autoSubmittedRef = useRef(false);
    const draftKey = attemptId ? `riverpen:assessment-draft:${attemptId}` : null;

    // Restore locally saved answer drafts for this attempt.
    useEffect(() => {
        if (!draftKey || typeof window === "undefined") return;
        const timer = window.setTimeout(() => {
            try {
                const raw = window.localStorage.getItem(draftKey);
                if (raw) setAnswerDrafts(JSON.parse(raw));
            } catch {
                // Corrupt drafts are discarded silently.
            }
        }, 0);
        autoSubmittedRef.current = false;
        return () => window.clearTimeout(timer);
    }, [draftKey]);

    // Persist drafts so a refresh does not lose in-progress answers.
    useEffect(() => {
        if (!draftKey || typeof window === "undefined") return;
        try {
            window.localStorage.setItem(draftKey, JSON.stringify(answerDrafts));
        } catch {
            // Storage may be unavailable (private mode); drafts stay in memory.
        }
    }, [draftKey, answerDrafts]);

    useEffect(() => {
        let cancelled = false;
        start({ data: { assessmentId } })
            .then((response) => {
                if (!cancelled) setAttemptId(response.attemptId);
            })
            .catch((error) => {
                if (!cancelled) setStartError(error?.message || "This assessment could not be started.");
            });
        return () => {
            cancelled = true;
        };
    }, [assessmentId, start]);

    const { data, isLoading, error: paperError, refetch } = useClientQuery(
        getAttemptPaper,
        ["attempt", attemptId],
        { attemptId: attemptId || "" },
        { enabled: Boolean(attemptId) },
    );

    useEffect(() => {
        const timer = setInterval(() => setNow(Date.now()), 1000);
        return () => clearInterval(timer);
    }, []);

    const savedAnswers = Object.fromEntries(
        (data?.attempt?.answers ?? []).map((entry) => [entry.question_id, entry.answer]),
    );
    const answers = { ...savedAnswers, ...answerDrafts };

    const mutation = useMutation({
        mutationFn: () =>
            submit({
                data: {
                    attemptId,
                    answers: Object.entries(answers).map(([question_id, answer]) => ({ question_id, answer })),
                },
            }),
        onSuccess: (response) => {
            setSubmitError("");
            setResult(response);
            if (draftKey && typeof window !== "undefined") {
                try {
                    window.localStorage.removeItem(draftKey);
                } catch {
                    // ignore
                }
            }
            queryClient.invalidateQueries({ queryKey: ["my-assessments"] });
            queryClient.invalidateQueries({ queryKey: ["learner-dashboard"] });
            toast.success(`Submitted — ${response.percentage}%`);
        },
        onError: (error) => {
            const message = error?.message || "Your attempt could not be submitted.";
            setSubmitError(message);
            toast.error(message);
        },
    });

    const remaining = data?.deadline
        ? Math.max(0, new Date(data.deadline).getTime() - now)
        : null;

    const attemptFinished = Boolean(result) || (data ? data.attempt.status !== "in_progress" : false);

    // Auto-submit once the deadline is reached so late answers are not lost.
    useEffect(() => {
        if (
            remaining === 0 &&
            attemptId &&
            !attemptFinished &&
            !mutation.isPending &&
            !autoSubmittedRef.current
        ) {
            autoSubmittedRef.current = true;
            toast.info("Time is up — submitting your attempt…");
            mutation.mutate();
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [remaining, attemptId, attemptFinished]);

    if (startError) {
        return (
            <div className="surface p-8 text-center">
                <AlertTriangle className="mx-auto h-6 w-6 text-accent" />
                <p className="mt-3 font-heading text-base font-bold">This assessment is not available</p>
                <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">{startError}</p>
                <Button asChild className="mt-5" variant="outline">
                    <Link href="/assessments">Back to assessments</Link>
                </Button>
            </div>
        );
    }

    if (paperError && !data) return (
        <div className="surface p-8 text-center" role="alert">
            <p className="font-bold">The assessment could not be loaded.</p>
            <p className="mt-2 text-sm text-muted-foreground">{paperError.message}</p>
            <Button className="mt-5" variant="outline" onClick={() => void refetch().catch(() => undefined)}>Try again</Button>
        </div>
    );

    if (!attemptId || isLoading || !data) return <LoadingBlock label="Preparing your assessment" />;

    const finished = result || data.attempt.status !== "in_progress";

    if (finished) {
        const score = result?.percentage ?? data.attempt.percentage;
        const passed = result?.passed ?? data.attempt.passed;
        const hasOutcome = typeof passed === "boolean" && typeof score === "number" && Number.isFinite(score);
        const review = result?.review?.length ? result.review : data.attempt.review;
        return (
            <div className="space-y-5">
                <div className="surface p-8 text-center" role="status">
                    {!hasOutcome ? (
                        <CheckCircle2 className="mx-auto h-8 w-8 text-primary" />
                    ) : passed ? (
                        <CheckCircle2 className="mx-auto h-8 w-8 text-success" />
                    ) : (
                        <XCircle className="mx-auto h-8 w-8 text-danger" />
                    )}
                    <h1 className="mt-3 text-[24px] font-bold">{!hasOutcome ? "Attempt submitted" : passed ? "Passed" : "Not yet passing"}</h1>
                    <p className="mt-1 text-sm text-muted-foreground">{data.assessment.title}</p>
                    {hasOutcome ? <>
                    <p className="mt-5 font-heading text-[40px] font-extrabold leading-none">{Math.round(score)}%</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                        {result ? `${result.score} of ${result.maxScore} marks` : `${data.attempt.score} of ${data.attempt.maxScore} marks`} · pass mark{" "}
                        {data.assessment.pass_mark}%
                    </p>
                    </> : <p className="mt-5 text-sm text-muted-foreground">Your results are not available yet.</p>}
                    <div className="mt-6 flex justify-center gap-2">
                        <Button asChild variant="outline"><Link href="/assessments">All assessments</Link></Button>
                        <Button asChild><Link href="/results">My results</Link></Button>
                    </div>
                </div>

                {review?.length > 0 && (
                    <div className="space-y-3">
                        <h2 className="text-lg font-bold">Question review</h2>
                        {review.map((entry, index) => (
                            <div key={entry.question_id ?? entry.questionId ?? index} className="surface p-4">
                                <div className="flex items-center justify-between">
                                    <p className="text-sm font-semibold">Question {index + 1}</p>
                                    <span className={`text-xs font-semibold ${entry.correct ? "text-success" : "text-danger"}`}>
                                        {entry.correct ? "Correct" : "Incorrect"} · {entry.awarded}/{entry.marks}
                                    </span>
                                </div>
                                {entry.questionText && <p className="mt-2 text-sm font-medium">{entry.questionText}</p>}
                                {"given" in entry && <p className="mt-1.5 text-xs text-muted-foreground">Your answer: {Array.isArray(entry.given) ? entry.given.join(", ") || "No answer" : String(entry.given ?? "No answer")}</p>}
                                {entry.correct_answers?.length > 0 && (
                                    <p className="mt-1.5 text-xs text-muted-foreground">Correct answer: {entry.correct_answers.join(", ")}</p>
                                )}
                                {entry.explanation && <p className="mt-1.5 text-sm text-muted-foreground">{entry.explanation}</p>}
                            </div>
                        ))}
                    </div>
                )}
            </div>
        );
    }

    const isAnswered = (value: unknown) =>
        Array.isArray(value) ? value.length > 0 : String(value ?? "").trim().length > 0;
    const answeredCount = Object.values(answers).filter(isAnswered).length;

    return (
        <div className="space-y-5">
            <div className="surface sticky top-14 z-20 flex flex-wrap items-center justify-between gap-3 p-4">
                <div>
                    <p className="font-heading text-sm font-bold">{data.assessment.title}</p>
                    <p className="text-xs text-muted-foreground">
                        {answeredCount} of {data.questions.length} answered · {data.assessment.totalMarks} marks
                    </p>
                </div>
                <div className="flex items-center gap-4">
                    {remaining !== null && (
                        <span aria-label={`${Math.floor(remaining / 60000)} minutes ${Math.floor((remaining % 60000) / 1000)} seconds remaining`} className={`inline-flex items-center gap-1.5 text-sm font-semibold ${remaining < 60000 ? "text-danger" : remaining < 300000 ? "text-warning" : ""}`}>
                            <Clock className="h-4 w-4" />
                            {Math.floor(remaining / 60000)}:{String(Math.floor((remaining % 60000) / 1000)).padStart(2, "0")}
                        </span>
                    )}
                    <Button size="sm" onClick={() => { setSubmitError(""); mutation.mutate(); }} disabled={mutation.isPending}>
                        {mutation.isPending ? "Submitting…" : "Submit attempt"}
                    </Button>
                </div>
            </div>

            {submitError && <p role="alert" className="rounded-xl border border-danger/30 bg-danger/10 p-4 text-sm text-danger">{submitError} Your answers are still here; please try again.</p>}

            {data.assessment.instructions && (
                <div className="rounded-xl border border-border/70 bg-secondary/40 p-4 text-sm text-muted-foreground">
                    {data.assessment.instructions}
                </div>
            )}

            {data.questions.length > 1 && (
                <nav aria-label="Jump to question" className="surface flex flex-wrap items-center gap-1.5 p-3">
                    <span className="mr-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Questions</span>
                    {data.questions.map((question, index) => {
                        const answered = isAnswered(answers[question.id]);
                        return (
                            <button
                                key={question.id}
                                type="button"
                                onClick={() =>
                                    document
                                        .getElementById(`question-block-${question.id}`)
                                        ?.scrollIntoView({ behavior: "smooth", block: "start" })
                                }
                                aria-label={`Go to question ${index + 1}${answered ? " (answered)" : " (unanswered)"}`}
                                className={`flex size-8 items-center justify-center rounded-md text-xs font-semibold transition-colors ${
                                    answered
                                        ? "bg-success/15 text-success hover:bg-success/25"
                                        : "bg-muted text-muted-foreground hover:bg-accent hover:text-foreground"
                                }`}
                            >
                                {index + 1}
                            </button>
                        );
                    })}
                </nav>
            )}

            <div className="space-y-4">
                {data.questions.map((question, index) => (
                    <fieldset key={question.id} id={`question-block-${question.id}`} className="surface min-w-0 scroll-mt-32 p-5" aria-labelledby={`question-${question.id}`}>
                        <div className="flex items-start justify-between gap-4">
                            <p id={`question-${question.id}`} className="text-sm font-semibold leading-relaxed">
                                <span className="mr-2 text-muted-foreground">{index + 1}.</span>
                                {question.text}
                            </p>
                            <span className="shrink-0 text-xs text-muted-foreground">{question.marks} marks</span>
                        </div>
                        {question.imageUrl && (
                            <Image src={question.imageUrl} alt="" width={960} height={540} unoptimized className="mt-3 max-h-56 rounded-lg border border-border/70 object-contain" />
                        )}
                        <div className="mt-4">
                            <QuestionField
                                question={question}
                                value={answers[question.id]}
                                onChange={(id, value) => setAnswerDrafts((current) => ({ ...current, [id]: value }))}
                            />
                        </div>
                    </fieldset>
                ))}
            </div>

            <div className="flex justify-end">
                <Button onClick={() => { setSubmitError(""); mutation.mutate(); }} disabled={mutation.isPending}>
                    {mutation.isPending ? "Submitting…" : "Submit attempt"}
                </Button>
            </div>
        </div>
    );
}
