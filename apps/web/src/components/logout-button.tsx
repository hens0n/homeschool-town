import { logoutAction } from "@/server/auth-actions";

export function LogoutButton() {
  return (
    <form action={logoutAction}>
      <button
        type="submit"
        className="inline-flex h-8 items-center rounded-lg px-2 text-[12px] font-medium whitespace-nowrap text-muted transition-colors hover:bg-surface-muted hover:text-foreground"
      >
        Log out
      </button>
    </form>
  );
}
