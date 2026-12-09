"use client";

import { useRef, useState } from "react";
import { Eye, EyeOff, LockKeyhole } from "lucide-react";
import { changeOwnPassword } from "@/app/account/actions";

export function ChangePasswordForm() {

  const locked = useRef(false);

  const [show, setShow] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const fields = [
    {
      name: "current_password",
      label: "Current Password",
      autocomplete: "current-password"
    },
    {
      name: "new_password",
      label: "New Password",
      autocomplete: "new-password"
    },
    {
      name: "confirm_password",
      label: "Confirm New Password",
      autocomplete: "new-password"
    }
  ];

  return (

    <section className="space-y-5 rounded-xl border bg-card p-5">

      <div className="flex items-center gap-3">

        <LockKeyhole className="h-6 w-6" />

        <div>
          <h2 className="font-semibold">
            Change Password
          </h2>

          <p className="text-sm text-muted-foreground">
            Update your personal account password.
          </p>
        </div>

      </div>

      <form
        method="post"
        className="space-y-4"
        onSubmit={async e => {

          e.preventDefault();

          if (locked.current) return;

          const form = e.currentTarget;
          const data = new FormData(form);

          locked.current = true;

          setPending(true);
          setError("");
          setSuccess("");

          try {

            const result = await changeOwnPassword(data);

            if (!result.success) {

              setError(
                result.error ?? "Unable to update password."
              );

              return;

            }

            form.reset();

            if (result.relogin) {

              window.location.assign("/login");
              return;

            }

            setShow(false);

            setSuccess(
              "Your password has been updated successfully."
            );

          } catch {

            setError(
              "Unable to update password. Please try again."
            );

          } finally {

            locked.current = false;
            setPending(false);

          }

        }}
      >

        <fieldset
          disabled={pending}
          className="space-y-4"
        >

          {fields.map(field => (

            <div key={field.name} className="space-y-1">

              <label
                htmlFor={field.name}
                className="text-sm font-medium"
              >
                {field.label}
              </label>

              <input
                id={field.name}
                name={field.name}
                type={show ? "text" : "password"}
                autoComplete={field.autocomplete}
                required
                minLength={
                  field.name === "current_password"
                    ? undefined
                    : 12
                }
                maxLength={
                  field.name === "current_password"
                    ? undefined
                    : 72
                }
                aria-invalid={!!error}
                className={
                  "min-h-11 w-full rounded-md border bg-background px-3 py-2 text-sm " +
                  (error
                    ? "border-destructive"
                    : "border-input")
                }
              />

            </div>

          ))}

          <button
            type="button"
            className="flex items-center gap-2 text-sm text-muted-foreground"
            onClick={() => setShow(value => !value)}
          >

            {show
              ? <EyeOff className="h-4 w-4" />
              : <Eye className="h-4 w-4" />}

            {show ? "Hide passwords" : "Show passwords"}

          </button>

          <p className="text-xs text-muted-foreground">
            Use at least 12 characters and a unique password.
          </p>

          {error && (

            <p
              role="alert"
              className="rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive"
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

          <button
            type="submit"
            disabled={pending}
            className="min-h-11 w-full rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50"
          >

            {pending
              ? "Updating password..."
              : "Update Password"}

          </button>

        </fieldset>

      </form>

    </section>

  );

}
