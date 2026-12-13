import { readSession } from "@/auth/session";
import { redirect } from "next/navigation";

export default async function Home() {
  const session = await readSession();
  redirect(session ? "/dashboard" : "/auth");
}