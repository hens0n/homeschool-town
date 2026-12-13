import { notFound, redirect } from "next/navigation";
import { readSession } from "@/auth/session";
import { BookReaderShell } from "@/components/book-reader-shell";
import { getLibraryBookForReader } from "@/server/library";

type Props = {
  params: Promise<{ bookId: string }>;
};

export default async function BookReaderPage({ params }: Props) {
  const session = await readSession();
  if (!session) redirect("/auth");

  const { bookId } = await params;
  const book = await getLibraryBookForReader(session.userId, bookId);
  if (!book) notFound();

  return <BookReaderShell book={book} />;
}
