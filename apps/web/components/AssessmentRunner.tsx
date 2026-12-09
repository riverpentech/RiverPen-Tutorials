import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, Clock, XCircle } from "lucide-react";
import { toast } from "sonner";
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
            value={typeof value === "string" ? value : ""}
            onChange={(event) => setValue(event.target.value)}
            placeholder="Type your answer"
        />
    );
}

export default function AssessmentRunner({ assessmentId }) {
    const queryClient = useQueryClient();
    const start = useServerFn(startAssessmentAttempt);
    const submit = useServerFn(submitAssessmentAttempt);
    const [attemptId, setAttemptId] = useState(null);
    const [startError, setStartError] = useState(null);
    const [answers, setAnswers] = useState({});
    const [result, setResult] = useState(null);
    const [now, setNow] = useState(() => Date.now());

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

    const { data, isLoading } = useServerQuery(
        getAttemptPaper,
        ["attempt", attemptId],
        { attemptId: attemptId || "" },
        { enabled: Boolean(attemptId) },
    );

    useEffect(() => {
        const timer = setInterval(() => setNow(Date.now()), 1000);
        return () => clearInterval(timer);
    }, []);

    useEffect(() => {
        if (!data?.attempt?.answers?.length) return;
        const seeded = {};
        for (const entry of data.attempt.answers) seeded[entry.question_id] = entry.answer;
        setAnswers((current) => (Object.keys(current).length ? current : seeded));
    }, [data?.attempt?.id, data?.attempt?.answers]);

    const mutation = useMutation({
        mutationFn: () =>
            submit({
                data: {
                    attemptId,
                    answers: Object.entries(answers).map(([question_id, answer]) => ({ question_id, answer })),
                },
            }),
        onSuccess: (response) => {
            setResult(response);
            queryClient.invalidateQueries({ queryKey: ["my-assessments"] });
            queryClient.invalidateQueries({ queryKey: ["learner-dashboard"] });
            toast.success(`Submitted — ${response.percentage}%`);
        },
        onError: (error) => toast.error(error?.message || "Your attempt could not be submitted."),
    });

    const remaining = useMemo(() => {
        if (!data?.deadline) return null;
        return Math.max(0, new Date(data.deadline).getTime() - now);
    }, [data?.deadline, now]);

    if (startError) {
        return (
            <div className="surface p-8 text-center">
                <AlertTriangle className="mx-auto h-6 w-6 text-accent" />
                <p className="mt-3 font-heading text-base font-bold">This assessment is not available</p>
                <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">{startError}</p>
                <Button asChild className="mt-5" variant="outline">
                    <Link to="/assessments">Back to assessments</Link>
                </Button>
            </div>
        );
    }

    if (!attemptId || isLoading || !data) return <LoadingBlock label="Preparing your assessment" />;

    const finished = result || data.attempt.status !== "in_progress";

    if (finished) {
        const score = result?.percentage ?? data.attempt.percentage;
        const passed = result?.passed ?? data.attempt.passed;
        return (
            <div className="space-y-5">
                <div className="surface p-8 text-center">
                    {passed ? (
                        <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-600" />
                    ) : (
                        <XCircle className="mx-auto h-8 w-8 text-rose-500" />
                    )}
                    <h1 className="mt-3 text-[24px] font-bold">{passed ? "Passed" : "Not yet passing"}</h1>
                    <p className="mt-1 text-sm text-muted-foreground">{data.assessment.title}</p>
                    <p className="mt-5 font-heading text-[40px] font-extrabold leading-none">{Math.round(score)}%</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                        {result ? `${result.score} of ${result.maxScore} marks` : `${data.attempt.score} of ${data.attempt.maxScore} marks`} · pass mark{" "}
                        {data.assessment.pass_mark}%
                    </p>
                    <div className="mt-6 flex justify-center gap-2">
                        <Button asChild variant="outline"><Link to="/assessments">All assessments</Link></Button>
                        <Button asChild><Link to="/results">My results</Link></Button>
                    </div>
                </div>

                {(result?.review?.length > 0 || data.attempt.review?.length > 0) && (
                    <div className="space-y-3">
                        {(result?.review || data.attempt.review).map((entry, index) => (
                            <div key={entry.question_id} className="surface p-4">
                                <div className="flex items-center justify-between">
                                    <p className="text-sm font-semibold">Question {index + 1}</p>
                                    <span className={`text-xs font-semibold ${entry.correct ? "text-emerald-600" : "text-rose-500"}`}>
                                        {entry.correct ? "Correct" : "Incorrect"} · {entry.awarded}/{entry.marks}
                                    </span>
                                </div>
                                {entry.correct_answers?.length > 0 && (
                                    <p className="mt-1.5 text-xs text-muted-foreground">Answer: {entry.correct_answers.join(", ")}</p>
                                )}
                                {entry.explanation && <p className="mt-1.5 text-sm text-muted-foreground">{entry.explanation}</p>}
                            </div>
                        ))}
                    </div>
                )}
            </div>
        );
    }

    const answeredCount = Object.values(answers).filter((value) =>
        Array.isArray(value) ? value.length > 0 : String(value || "").trim().length > 0,
    ).length;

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
                        <span className={`inline-flex items-center gap-1.5 text-sm font-semibold ${remaining < 60000 ? "text-rose-500" : ""}`}>
                            <Clock className="h-4 w-4" />
                            {Math.floor(remaining / 60000)}:{String(Math.floor((remaining % 60000) / 1000)).padStart(2, "0")}
                        </span>
                    )}
                    <Button size="sm" onClick={() => mutation.mutate()} disabled={mutation.isPending}>
                        {mutation.isPending ? "Submitting…" : "Submit attempt"}
                    </Button>
                </div>
            </div>

            {data.assessment.instructions && (
                <div className="rounded-xl border border-border/70 bg-secondary/40 p-4 text-sm text-muted-foreground">
                    {data.assessment.instructions}
                </div>
            )}

            <div className="space-y-4">
                {data.questions.map((question, index) => (
                    <div key={question.id} className="surface p-5">
                        <div className="flex items-start justify-between gap-4">
                            <p className="text-sm font-semibold leading-relaxed">
                                <span className="mr-2 text-muted-foreground">{index + 1}.</span>
                                {question.text}
                            </p>
                            <span className="shrink-0 text-xs text-muted-foreground">{question.marks} marks</span>
                        </div>
                        {question.imageUrl && (
                            <img src={question.imageUrl} alt="" className="mt-3 max-h-56 rounded-lg border border-border/70" />
                        )}
                        <div className="mt-4">
                            <QuestionField
                                question={question}
                                value={answers[question.id]}
                                onChange={(id, value) => setAnswers((current) => ({ ...current, [id]: value }))}
                            />
                        </div>
                    </div>
                ))}
            </div>

            <div className="flex justify-end">
                <Button onClick={() => mutation.mutate()} disabled={mutation.isPending}>
                    {mutation.isPending ? "Submitting…" : "Submit attempt"}
                </Button>
            </div>
        </div>
    );
}