"use client";

import { useParams } from "next/navigation";
import AssessmentRunner from "@/components/AssessmentRunner";

export default function AssessmentPage() {
  const { id } = useParams<{ id: string }>();
  return <AssessmentRunner key={id} assessmentId={id} />;
}
