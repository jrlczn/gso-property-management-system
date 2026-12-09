"use client";


import { useState as usePasswordState } from "react";
import { Eye as PasswordEye, EyeOff as PasswordEyeOff } from "lucide-react";
import { startTransition, useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { login } from "@/app/login/actions";

export function LoginForm() {
  const [state, formAction, isPending] = useActionState(login, undefined);

  const [showPassword, setShowPassword] =
    usePasswordState(false);

  const loginError =
    !isPending ? state?.error : undefined;

  return (
    <form
    method="post"
    onSubmit={e => {

      e.preventDefault();

      if (isPending) return;

      const data = new FormData(e.currentTarget);

      startTransition(() => {
        formAction(data);
      });

    }}
    className="space-y-4"
  >
      <div className="space-y-2">
        <Label htmlFor="email">Email</Label>
        <Input
          id="email"
          name="email"
      aria-invalid={!!loginError}
      aria-describedby={
        loginError ? "login-error" : undefined
      }
          type="email"
          required
          autoComplete="email"
          placeholder="you@villanueva-gso.gov.ph"
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="password">Password</Label>
        <div className="relative [&_input]:pr-12">

    <Input
          id="password"
          name="password"
      aria-invalid={!!loginError}
      aria-describedby={
        loginError ? "login-error" : undefined
      }
          type={showPassword ? "text" : "password"}
          required
          autoComplete="current-password"
        />

    <button
      type="button"
      onClick={() => setShowPassword(prev => !prev)}
      aria-label={
        showPassword ? "Hide password" : "Show password"
      }
      aria-pressed={showPassword}
      title={
        showPassword ? "Hide password" : "Show password"
      }
      className="absolute inset-y-0 right-0 flex items-center justify-center px-3 text-muted-foreground transition-colors hover:text-foreground"
    >

      {showPassword ? (
        <PasswordEyeOff className="h-5 w-5" />
      ) : (
        <PasswordEye className="h-5 w-5" />
      )}

    </button>

  </div>
      </div>
      {loginError && (
        <p
    id="login-error"
    className="rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive"
    role="alert"
  >
          {loginError}
        </p>
      )}
      <Button type="submit" className="w-full" disabled={isPending}>
        {isPending ? "Signing in..." : "Sign in"}
      </Button>
    </form>
  );
}
