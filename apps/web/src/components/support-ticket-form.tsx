"use client";

import { useState } from "react";
import { validateSupportTicket } from "@/domain/support";

export function SupportTicketForm({ defaultName }: { defaultName: string }) {
  const [name, setName] = useState(defaultName);
  const [supportType, setSupportType] = useState("Technical");
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const validation = validateSupportTicket({
      subject,
      description,
      supportType,
    });
    if (!validation.ok) {
      setError(validation.error);
      return;
    }
    setError(null);
    setSubmittedRef(`TKT-${Date.now().toString().slice(-6)}`);
    setSubject("");
    setDescription("");
  }

  return (
    <form onSubmit={handleSubmit} className="mt-4 space-y-4 max-w-lg">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="ticket-name" className="block text-sm font-medium">
            Name
          </label>
          <input
            id="ticket-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="mt-1 w-full rounded-md border border-border-strong bg-background px-3 py-1.5 text-sm"
          />
        </div>
        <div>
          <label htmlFor="ticket-type" className="block text-sm font-medium">
            Support Type
          </label>
          <select
            id="ticket-type"
            value={supportType}
            onChange={(e) => setSupportType(e.target.value)}
            className="mt-1 w-full rounded-md border border-border-strong bg-background px-3 py-1.5 text-sm"
          >
            <option value="Technical">Technical</option>
            <option value="Grading">Grading</option>
            <option value="Courses">Courses</option>
            <option value="Account">Account</option>
          </select>
        </div>
      </div>

      <div>
        <label htmlFor="ticket-subject" className="block text-sm font-medium">
          Subject
        </label>
        <input
          id="ticket-subject"
          type="text"
          required
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          className="mt-1 w-full rounded-md border border-border-strong bg-background px-3 py-1.5 text-sm"
        />
      </div>

      <div>
        <label
          htmlFor="ticket-description"
          className="block text-sm font-medium"
        >
          Description
        </label>
        <textarea
          id="ticket-description"
          rows={4}
          required
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="mt-1 w-full rounded-md border border-border-strong bg-background px-3 py-1.5 text-sm"
        />
      </div>

      {error ? (
        <p className="text-sm text-danger">{error}</p>
      ) : null}

      {submittedRef ? (
        <p className="text-sm text-success">
          Support ticket {submittedRef} submitted.
        </p>
      ) : null}

      <button
        type="submit"
        className="rounded-md bg-foreground px-4 py-1.5 text-sm font-medium text-background hover:opacity-90"
      >
        Submit Ticket
      </button>
    </form>
  );
}
