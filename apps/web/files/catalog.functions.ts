import { z } from "zod";
import { escapeRegex } from "";

// Public catalogue reads. Course discovery and course detail are the
// availability-priority side of the platform: they read published records only
// and never depend on payment or reporting services.

const listSchema = z.object({
    q: z.string().max(120).optional(),
    category: z.string().max(80).optional(),
    difficulty: z.enum(["beginner", "intermediate", "advanced"]).optional(),
    price: z.enum(["all", "free", "paid"]).optional(),
    language: z.string().max(40).optional(),
    minRating: z.number().min(0).max(5).optional(),
    sort: z.enum(["recent", "popular", "rating"]).optional(),
    limit: z.number().int().min(1).max(24).optional(),
    cursor: z.string().max(200).optional(),
});

export const listCourses = { method: "GET" }
    .validator(listSchema)
    .handler(async ({ data, context }) => {
        const base44 = context.getBase44();
        const query = { status: "published" };

        if (data.category) query.category_name = data.category;
        if (data.difficulty) query.difficulty = data.difficulty;
        if (data.language) query.language = data.language;
        if (data.minRating) query.rating = { $gte: data.minRating };
        if (data.price === "free") query.price = 0;
        if (data.price === "paid") query.price = { $gt: 0 };
        if (data.q) {
            const term = escapeRegex(data.q.trim());
            query.$or = [
                { title: { $regex: term, $options: "i" } },
                { short_description: { $regex: term, $options: "i" } },
                { instructor_name: { $regex: term, $options: "i" } },
                { category_name: { $regex: term, $options: "i" } },
            ];
        }

        const sort =
            data.sort === "popular" ? "-enrolment_count" : data.sort === "rating" ? "-rating" : "-published_at";

        try {
            const page = await base44.entities.Course.filter(query, {
                sort,
                limit: data.limit || 12,
                ...(data.cursor ? { cursor: data.cursor } : {}),
            });
            return { items: page.items || [], nextCursor: page.next_cursor || null, hasMore: Boolean(page.has_more) };
        } catch {
            // A search term the query layer rejects must not take the catalogue down.
            const page = await base44.entities.Course.filter({ status: "published" }, { sort, limit: data.limit || 12 });
            return { items: page.items || [], nextCursor: null, hasMore: false };
        }
    });

export const listCategories = createServerFn({ method: "GET" }).handler(async ({ context }) => {
    const base44 = context.getBase44();
    const page = await base44.entities.CourseCategory.filter({ is_active: true }, { sort: "position", limit: 40 });
    return page.items || [];
});

export const getCourseBySlug = createServerFn({ method: "GET" })
    .validator(z.object({ slug: z.string().min(1).max(120) }))
    .handler(async ({ data, context }) => {
        const base44 = context.getBase44();
        const page = await base44.entities.Course.filter({ slug: data.slug, status: "published" }, { limit: 1 });
        const course = page.items?.[0];
        if (!course) return null;

        const services = base44.asServiceRole;
        const [sectionPage, lessonPage, reviewPage] = await Promise.all([
            services.entities.CourseSection.filter({ course_id: course.id }, { sort: "position", limit: 60 }),
            services.entities.Lesson.filter({ course_id: course.id }, { sort: "position", limit: 400 }),
            base44.entities.CourseReview.filter({ course_id: course.id, status: "published" }, { sort: "-created_date", limit: 10 }),
        ]);

        const lessons = lessonPage.items || [];
        const sections = (sectionPage.items || []).map((section) => ({
            id: section.id,
            title: section.title,
            description: section.description || "",
            lessons: lessons
                .filter((lesson) => lesson.section_id === section.id)
                .map((lesson) => ({
                    id: lesson.id,
                    title: lesson.title,
                    type: lesson.type,
                    duration: lesson.duration_minutes || 0,
                    isFreePreview: Boolean(lesson.is_free_preview),
                })),
        }));

        return { course, sections, reviews: reviewPage.items || [] };
    });

export const getInstructorProfile = createServerFn({ method: "GET" })
    .validator(z.object({ instructorId: z.string().min(1).max(80) }))
    .handler(async ({ data, context }) => {
        const base44 = context.getBase44();
        const services = base44.asServiceRole;
        let instructor = null;
        try {
            instructor = await services.entities.User.get(data.instructorId);
        } catch {
            instructor = null;
        }
        const courses = await base44.entities.Course.filter(
            { instructor_id: data.instructorId, status: "published" },
            { sort: "-enrolment_count", limit: 12 },
        );
        if (!instructor && !(courses.items || []).length) return null;
        return {
            instructor: instructor
                ? {
                    id: instructor.id,
                    full_name: instructor.full_name,
                    headline: instructor.headline || "",
                    bio: instructor.bio || "",
                    avatar_url: instructor.avatar_url || "",
                }
                : { id: data.instructorId, full_name: "Instructor", headline: "", bio: "", avatar_url: "" },
            courses: courses.items || [],
        };
    });

export const listInstructors = createServerFn({ method: "GET" }).handler(async ({ context }) => {
    const base44 = context.getBase44();
    const services = base44.asServiceRole;
    try {
        const page = await services.entities.User.filter({ is_instructor: true }, { limit: 60 });
        const users = page.items || page || [];
        return users.map((user) => ({
            id: user.id,
            full_name: user.full_name,
            headline: user.headline || "",
            bio: user.bio || "",
            avatar_url: user.avatar_url || "",
        }));
    } catch {
        return [];
    }
});