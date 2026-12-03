import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { Input, PasswordInput } from "../../components/ui/Field";
import { useToast } from "../../components/ui/Toast";
import { api, ApiError } from "../../lib/api";
import type { AuthResponse } from "../../lib/types";
import { AuthLayout } from "./AuthLayout";
import { FormError, MockModeNote, OAuthButtons, PrivacyNote, TextDivider } from "./AuthPieces";
import { loginSchema, type LoginValues } from "./schemas";
import { useAuth } from "./useAuth";

export function LoginPage() {
  const status = useAuth((s) => s.status);
  const signIn = useAuth((s) => s.signIn);
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const from = (location.state as { from?: string } | null)?.from ?? "/";
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<LoginValues>({ resolver: zodResolver(loginSchema), defaultValues: { email: "", password: "" } });

  const login = useMutation({
    mutationFn: (values: LoginValues) => api<AuthResponse>("/auth/login", { method: "POST", body: values }),
    onSuccess: ({ access_token, user }) => {
      signIn(access_token, user);
      navigate(from, { replace: true });
    },
    onError: (error) => {
      if (error instanceof ApiError && error.code === "invalid_credentials") {
        setError("password", { message: error.message }, { shouldFocus: true });
      } else {
        setFormError(error instanceof ApiError ? error.message : "Something unexpected happened. Try again.");
      }
    },
  });

  if (status === "authenticated" && !login.isSuccess) return <Navigate to={from} replace />;

  const onSubmit = handleSubmit((values) => {
    setFormError(null);
    login.mutate(values);
  });

  return (
    <AuthLayout>
      <Card className="p-6 sm:p-8">
        <h1 className="text-h2">Welcome back</h1>
        <p className="mt-2 text-small text-ink-soft">Sign in to continue your practice.</p>

        <div className="mt-8">
          <OAuthButtons />
        </div>

        <TextDivider>or with email</TextDivider>

        <form noValidate onSubmit={onSubmit} className="grid gap-5" aria-busy={login.isPending}>
          <Input label="Email" type="email" autoComplete="email" inputMode="email" error={errors.email?.message} {...register("email")} />
          <PasswordInput
            label="Password"
            autoComplete="current-password"
            error={errors.password?.message}
            labelAside={
              <button
                type="button"
                onClick={() => toast("Password reset isn't available yet.")}
                className="rounded text-meta text-ink-soft underline underline-offset-4 hover:text-ink"
              >
                Forgot password?
              </button>
            }
            {...register("password")}
          />

          <FormError message={formError} />

          <Button type="submit" variant="primary" className="w-full" loading={login.isPending} loadingText="Signing in…">
            Sign in
          </Button>
        </form>

        <p className="mt-6 text-small text-ink-soft">
          New here?{" "}
          <Link to="/signup" className="rounded text-ink underline underline-offset-4 hover:no-underline">
            Create an account
          </Link>
        </p>
      </Card>

      <PrivacyNote />
      <MockModeNote />
    </AuthLayout>
  );
}
