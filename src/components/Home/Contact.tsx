import { FormEvent, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faEnvelope } from "@fortawesome/free-solid-svg-icons";
import { Language } from "@/src/types/Types";

export type ContactConfig = {
  /** Server has a mail provider configured, so the form can be submitted. */
  formEnabled: boolean;
  /** Public address for the mailto link, or null to hide it. */
  email: string | null;
};

type Status = "idle" | "sending" | "sent" | "error" | "rate_limited";

export default function Contact(props: {
  lang: Language;
  config: ContactConfig;
}) {
  const label = labelStore[props.lang];
  const { formEnabled, email } = props.config;
  const [status, setStatus] = useState<Status>("idle");

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    setStatus("sending");
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (res.ok) {
        form.reset();
        setStatus("sent");
      } else {
        setStatus(res.status === 429 ? "rate_limited" : "error");
      }
    } catch {
      setStatus("error");
    }
  }

  const inputClass =
    "w-full rounded border border-[var(--color-border)] bg-[var(--color-surface)]/50 px-3 py-2 text-[var(--color-text-primary)] placeholder:text-[var(--color-text-secondary)] focus:border-[var(--color-accent)] focus:outline-none";

  return (
    <div className="flex flex-col gap-4 py-2">
      <p className="text-[var(--color-text-secondary)]">{label.intro}</p>

      {formEnabled && (
        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <div className="flex flex-col gap-3 md:flex-row">
            <label className="flex flex-1 flex-col gap-1 text-sm">
              {label.name}
              <input
                name="name"
                required
                maxLength={100}
                autoComplete="name"
                className={inputClass}
              />
            </label>
            <label className="flex flex-1 flex-col gap-1 text-sm">
              {label.email}
              <input
                name="email"
                type="email"
                required
                maxLength={200}
                autoComplete="email"
                className={inputClass}
              />
            </label>
          </div>
          <label className="flex flex-col gap-1 text-sm">
            {label.message}
            <textarea
              name="message"
              required
              minLength={10}
              maxLength={5000}
              rows={5}
              className={inputClass}
            />
          </label>
          {/* Honeypot for bots; hidden from users and assistive tech. */}
          <input
            name="website"
            tabIndex={-1}
            autoComplete="off"
            aria-hidden="true"
            className="hidden"
          />
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="submit"
              disabled={status === "sending"}
              className="rounded bg-[var(--color-accent)] px-4 py-2 font-bold text-[var(--color-accent-contrast)] transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              {status === "sending" ? label.sending : label.send}
            </button>
            <p role="status" className="text-sm">
              {status === "sent" && label.sent}
              {status === "error" && label.error}
              {status === "rate_limited" && label.rateLimited}
            </p>
          </div>
        </form>
      )}

      {email && (
        <a
          href={`mailto:${email}`}
          className="inline-flex items-center gap-2 hover:text-[var(--color-accent)]"
        >
          <FontAwesomeIcon icon={faEnvelope} className="h-4" />
          {formEnabled ? `${label.orMail} ${email}` : email}
        </a>
      )}
    </div>
  );
}

const labelStore = {
  de: {
    intro: "Du hast ein Projekt, eine Frage oder willst einfach Hallo sagen? Schreib mir.",
    name: "Name",
    email: "E-Mail",
    message: "Nachricht",
    send: "Senden",
    sending: "Wird gesendet …",
    sent: "Danke! Deine Nachricht ist angekommen.",
    error: "Senden fehlgeschlagen. Bitte versuch es später oder schreib mir direkt per E-Mail.",
    rateLimited: "Zu viele Nachrichten. Bitte versuch es später erneut.",
    orMail: "Oder direkt per E-Mail:",
  },
  en: {
    intro: "Got a project, a question, or just want to say hi? Drop me a line.",
    name: "Name",
    email: "Email",
    message: "Message",
    send: "Send",
    sending: "Sending …",
    sent: "Thanks! Your message has been delivered.",
    error: "Sending failed. Please try again later or email me directly.",
    rateLimited: "Too many messages. Please try again later.",
    orMail: "Or email me directly:",
  },
};
