import { cache } from "react";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { users } from "@/db/schema";

export type UserContext = {
  id: string;
  householdId: string;
  role: "parent" | "student";
  canGrade: boolean;
  sessionVersion: number;
};

/**
 * Request-cached user lookup returning household and role context.
 */
export const loadUserContext = cache(
  async (userId: string): Promise<UserContext | null> => {
    const [user] = await db
      .select({
        id: users.id,
        householdId: users.householdId,
        role: users.role,
        canGrade: users.canGrade,
        sessionVersion: users.sessionVersion,
      })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);
    return user ?? null;
  },
);

/**
 * Request-cached lookup for a parent user's household ID.
 * Returns null if the user does not exist or is not a parent.
 */
export const householdIdForParent = cache(
  async (parentUserId: string): Promise<string | null> => {
    const user = await loadUserContext(parentUserId);
    if (!user || user.role !== "parent") return null;
    return user.householdId;
  },
);

/**
 * Request-cached lookup for a parent user with grading privileges.
 * Returns null if the user does not exist, is not a parent, or cannot grade.
 */
export const gradingParentContext = cache(
  async (parentUserId: string): Promise<UserContext | null> => {
    const user = await loadUserContext(parentUserId);
    if (!user || user.role !== "parent" || !user.canGrade) return null;
    return user;
  },
);
