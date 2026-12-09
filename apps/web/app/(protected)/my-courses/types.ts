export type EnrolmentStatus =
  | "PENDING_PAYMENT"
  | "ACTIVE"
  | "COMPLETED"
  | "CANCELLED"
  | "SUSPENDED"
  | "REFUNDED";

export type EnrolmentCourse = {
  id: string;
  title: string;
  slug: string;
  description: string;
  price: number;
  currency: string;
  instructorId: string;
  instructor: {
    id: string;
    fullName: string;
  } | null;
};

export type EnrolmentItem = {
  id: string;
  learnerId: string;
  courseId: string;
  status: EnrolmentStatus;
  paymentRequired: boolean;
  amountPaid: number;
  currency: string;
  progressPercent: number;
  lessonsCompleted: number;
  lastLessonId: string | null;
  lastActivityAt: string | null;
  enrolledAt: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
  course: EnrolmentCourse | null;
  hasReviewed: boolean;
};
