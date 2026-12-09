"use server";

import { revalidatePath } from "next/cache";

import { serverApiRequest } from "@/lib/server-api";

export type SubmitCourseReviewInput = {
  courseId: string;
  rating: number;
  title?: string;
  body?: string;
};

export type SubmitCourseReviewResult =
  | { ok: true }
  | { ok: false; message: string };

export async function submitCourseReviewAction(
  input: SubmitCourseReviewInput,
): Promise<SubmitCourseReviewResult> {
  const response = await serverApiRequest(
    `learning/courses/${encodeURIComponent(input.courseId)}/reviews`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        rating: input.rating,
        title: input.title?.trim() || undefined,
        body: input.body?.trim() || undefined,
      }),
    },
  );

  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as {
      message?: string | string[];
    } | null;
    const message = Array.isArray(body?.message)
      ? body.message.join(" ")
      : body?.message;

    return {
      ok: false,
      message: message || "Your review could not be saved.",
    };
  }

  revalidatePath("/my-courses");
  return { ok: true };
}
