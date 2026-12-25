import { readSession } from "@/auth/session";
import { redirect } from "next/navigation";

export default async function Home() {
  const session = await readSession();
  if (!session) redirect("/auth");
  redirect(session.role === "student" ? "/student/dashboard" : "/dashboard");
}