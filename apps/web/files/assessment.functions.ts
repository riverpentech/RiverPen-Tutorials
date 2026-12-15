import { apiDelete, apiGet, apiPost } from "@/lib/api-client";
import { mapApiRows, type ApiRow } from "@/files/api-shapes";
import { SubmitAssessmentAttemptSchema } from "@riverpen/contracts";

const unwrap = (input: unknown) =>
  input && typeof input === "object" && "data" in input
    ? (input as { data: unknown }).data
    : input;

export function toAssessmentView(assessment: ApiRow): ApiRow {
  const course = assessment.course as ApiRow | null | undefined;
  return {
    ...assessment,
    status: String(assessment.status).toLowerCase(),
    course_title: course?.title ?? "",
    max_attempts: assessment.maxAttempts,
    time_limit_minutes: assessment.timeLimitMinutes,
    pass_mark: assessment.passMark,
    total_marks: assessment.totalMarks,
    randomize_questions: assessment.randomizeQuestions,
    randomize_options: assessment.randomizeOptions,
  };
}

export function getCourseAssessments(input: unknown) {
  const data = unwrap(input) as { courseId: string };
  return apiGet<ApiRow[]>(`assessments/courses/${encodeURIComponent(data.courseId)}`).then((items) =>
    mapApiRows(items, toAssessmentView),
  );
}

export function startAssessmentAttempt(input: unknown) {
  const data = unwrap(input) as { assessmentId: string };
  return apiPost(`assessments/${encodeURIComponent(data.assessmentId)}/attempts`);
}

export function getAttemptPaper(input: unknown) {
  const data = unwrap(input) as { attemptId: string };
  return apiGet<ApiRow>(`assessments/attempts/${encodeURIComponent(data.attemptId)}`).then((paper): ApiRow => {
    const assessment = paper.assessment as ApiRow;
    const attempt = paper.attempt as ApiRow;
    const answers = typeof attempt.answers === "string"
      ? JSON.parse(attempt.answers) as ApiRow[]
      : attempt.answers as ApiRow[] | null;
    return ({
    ...paper,
    assessment: {
      ...assessment,
      status: String(assessment.status).toLowerCase(),
      pass_mark: assessment.passMark,
      totalMarks: assessment.totalMarks,
    },
    attempt: {
      ...attempt,
      status: String(attempt.status).toLowerCase(),
      answers: answers?.map((answer) => ({
            ...answer,
            question_id: answer.questionId,
          })) ?? answers,
    },
    questions: (paper.questions as ApiRow[]).map((question) => ({
      ...question,
      text: question.questionText,
    })),
  });
  });
}

export function submitAssessmentAttempt(input: unknown) {
  const data = unwrap(input) as { attemptId: string; answers: ApiRow[] };
  const submission = SubmitAssessmentAttemptSchema.parse({
    answers: data.answers.map((answer) => ({
      questionId: answer.questionId ?? answer.question_id,
      answer: answer.answer,
    })),
  });
  return apiPost<ApiRow>(`assessments/attempts/${encodeURIComponent(data.attemptId)}/submit`, submission).then((result): ApiRow => ({
    ...result,
    review: mapApiRows((result.review ?? []) as ApiRow[], (entry) => ({
      ...entry,
      question_id: entry.questionId,
      correct: entry.isCorrect,
      awarded: entry.marksAwarded,
      correct_answers: entry.correctAnswers,
    })),
  }));
}

export function listAssessmentsForCourse(input: unknown) {
  const data = unwrap(input) as { courseId: string };
  return apiGet<ApiRow[]>(`instructor/courses/${encodeURIComponent(data.courseId)}/assessments`).then((items) =>
    mapApiRows(items, toAssessmentView),
  );
}

export function saveAssessment(input: unknown) {
  const data = unwrap(input) as ApiRow;
  const courseId = String(data.courseId ?? data.course_id ?? "");
  return apiPost(`instructor/courses/${encodeURIComponent(courseId)}/assessments`, {
    assessmentId: data.assessmentId ?? data.id,
    title: data.title,
    type: data.type,
    instructions: data.instructions,
    timeLimitMinutes: Number(data.time_limit_minutes ?? data.timeLimitMinutes ?? 0),
    maxAttempts: Number(data.max_attempts ?? data.maxAttempts ?? 1),
    passMark: Number(data.pass_mark ?? data.passMark ?? 0),
    randomizeQuestions: data.randomize_questions ?? data.randomizeQuestions,
    randomizeOptions: data.randomize_options ?? data.randomizeOptions,
    showResultsImmediately: data.show_results_immediately ?? data.showResultsImmediately,
    availableFrom: data.available_from ?? data.availableFrom,
    availableUntil: data.available_until ?? data.availableUntil,
  });
}

export function publishAssessment(input: unknown) {
  const data = unwrap(input) as { assessmentId: string; publish: boolean };
  return apiPost(`instructor/assessments/${encodeURIComponent(data.assessmentId)}/publish`, {
    publish: data.publish,
  });
}

export function deleteAssessment(input: unknown) {
  const data = unwrap(input) as { assessmentId: string };
  return apiDelete(`instructor/assessments/${encodeURIComponent(data.assessmentId)}`);
}

export function listQuestions(input: unknown) {
  const data = unwrap(input) as { assessmentId: string };
  return apiGet<ApiRow>(`instructor/assessments/${encodeURIComponent(data.assessmentId)}/questions`).then((result): ApiRow => ({
    ...result,
    questions: mapApiRows(result.questions as ApiRow[], (question) => ({
      ...question,
      question_text: question.questionText,
      correct_answers: question.correctAnswers,
    })),
  }));
}

export function saveQuestion(input: unknown) {
  const data = unwrap(input) as ApiRow;
  const assessmentId = String(data.assessmentId ?? "");
  return apiPost(`instructor/assessments/${encodeURIComponent(assessmentId)}/questions`, {
    questionId: data.questionId ?? data.id,
    questionText: data.questionText ?? data.question_text,
    type: data.type,
    options: data.options,
    correctAnswers: data.correctAnswers ?? data.correct_answers ?? [],
    marks: Number(data.marks ?? 1),
    position: data.position,
    explanation: data.explanation,
    imageUrl: data.imageUrl ?? data.image_url,
  });
}

export function deleteQuestion(input: unknown) {
  const data = unwrap(input) as { questionId: string };
  return apiDelete(`instructor/questions/${encodeURIComponent(data.questionId)}`);
}

export function listCourseAttempts(input: unknown) {
  const data = unwrap(input) as { courseId: string };
  return apiGet(`instructor/courses/${encodeURIComponent(data.courseId)}/attempts`);
}

export function getMyAssessments() {
  return apiGet<ApiRow[]>("assessments/my").then((items) => mapApiRows(items, toAssessmentView));
}
