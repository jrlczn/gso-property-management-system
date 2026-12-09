"use client";

import {
  useRef,
  useState,
  useTransition,
  type ReactNode
} from "react";

import { useRouter } from "next/navigation";

type Result = {
  error?: string;
  success?: boolean;
};

export function OfficerActionForm({
  submitAction,
  children,
  submitLabel,
  successMessage = "Saved successfully.",
  resetOnSuccess = false
}: {
  submitAction: (data: FormData) => Promise<Result>;
  children: ReactNode;
  submitLabel: string;
  successMessage?: string;
  resetOnSuccess?: boolean;
}) {

  const router = useRouter();

  const locked = useRef(false);

  const [pending, startTransition] = useTransition();

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  return (

    <form
      method="post"
      className="space-y-3"
      onSubmit={e => {

        e.preventDefault();

        if (locked.current) return;

        const form = e.currentTarget;

        const data = new FormData(form);

        locked.current = true;

        setError("");
        setSuccess("");

        startTransition(async () => {

          try {

            const result = await submitAction(data);

            if (result.error) {

              setError(result.error);
              return;

            }

            if (!result.success) {

              setError("Unable to save the record.");
              return;

            }

            setSuccess(successMessage);

            if (resetOnSuccess) {
              form.reset();
            }

            router.refresh();

          } catch {

            setError(
              "Unable to save. Refresh and try again."
            );

          } finally {

            locked.current = false;

          }

        });

      }}
    >

      <fieldset
        disabled={pending}
        className="min-w-0 space-y-3"
      >

        {children}

        <button
          type="submit"
          disabled={pending}
          className="min-h-10 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50"
        >

          {pending ? "Saving..." : submitLabel}

        </button>

      </fieldset>

      {error && (

        <p
          role="alert"
          className="rounded-md border border-destructive/50 bg-destructive/5 p-3 text-sm text-destructive"
        >
          {error}
        </p>

      )}

      {success && (

        <p
          role="status"
          className="rounded-md border border-emerald-500/40 bg-emerald-500/10 p-3 text-sm text-emerald-700 dark:text-emerald-300"
        >
          {success}
        </p>

      )}

    </form>

  );

}
