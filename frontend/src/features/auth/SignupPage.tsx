import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { Input, PasswordInput, Select } from "../../components/ui/Field";
import { api, ApiError } from "../../lib/api";
import type { AuthResponse } from "../../lib/types";
import { AuthLayout } from "./AuthLayout";
import { FormError, MockModeNote, OAuthButtons, PrivacyNote, TextDivider } from "./AuthPieces";
import { LEVELS, signupSchema, type SignupValues } from "./schemas";
import { useAuth } from "./useAuth";
import { TAKEN_EMAIL } from "../../mocks/fixtures/users";

const MIN_PASSWORD = 8;

export function SignupPage() {
  const status = useAuth((s) => s.status);
  const signIn = useAuth((s) => s.signIn);
  const navigate = useNavigate();
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setError,
    watch,
    formState: { errors },
  } = useForm<SignupValues>({
    resolver: zodResolver(signupSchema),
    defaultValues: { name: "", email: "", password: "", level: "" },
  });

  const signup = useMutation({
    mutationFn: ({ level, ...rest }: SignupValues) =>
      api<AuthResponse>("/auth/signup", { method: "POST", body: { ...rest, level: level || undefined } }),
    onSuccess: ({ access_token, user }) => {
      signIn(access_token, user);
      navigate("/", { replace: true });
    },
    onError: (error) => {
      if (error instanceof ApiError && error.code === "email_taken") {
        setError("email", { message: error.message }, { shouldFocus: true });
      } else {
        setFormError(error instanceof ApiError ? error.message : "Something unexpected happened. Try again.");
      }
    },
  });

  if (status === "authenticated" && !signup.isSuccess) return <Navigate to="/" replace />;

  const length = watch("password").length;
  const passwordHint = (
    <span className="flex justify-between gap-4">
      <span>{length >= MIN_PASSWORD ? "Long enough." : `Use ${MIN_PASSWORD}+ characters.`}</span>
      <span className="font-mono text-[11px]" aria-hidden="true">
        {Math.min(length, 99)}/{MIN_PASSWORD}
      </span>
    </span>
  );

  return (
    <AuthLayout>
      <Card className="p-6 sm:p-8">
        <h1 className="text-h2">Create your account</h1>
        <p className="mt-2 text-small text-ink-soft">Takes a minute. Your first interview takes about 20.</p>

        <div className="mt-8">
          <OAuthButtons />
        </div>

        <TextDivider>or with email</TextDivider>

        <form
          noValidate
          onSubmit={handleSubmit((values) => {
            setFormError(null);
            signup.mutate(values);
          })}
          className="grid gap-5"
          aria-busy={signup.isPending}
        >
          <Input label="Name" autoComplete="name" error={errors.name?.message} {...register("name")} />
          <Input label="Email" type="email" autoComplete="email" inputMode="email" error={errors.email?.message} {...register("email")} />
          <PasswordInput label="Password" autoComplete="new-password" hint={passwordHint} error={errors.password?.message} {...register("password")} />
          <Select label="What level are you preparing for?" optional hint="Sets how hard the follow-ups push." {...register("level")}>
            <option value="">Not sure yet</option>
            {LEVELS.map((l) => (
              <option key={l.value} value={l.value}>
                {l.label}
              </option>
            ))}
          </Select>

          <FormError message={formError} />

          <Button type="submit" variant="primary" className="w-full" loading={signup.isPending} loadingText="Creating account…">
            Create account
          </Button>
        </form>

        <p className="mt-6 text-small text-ink-soft">
          Already have an account?{" "}
          <Link to="/login" className="rounded text-ink underline underline-offset-4 hover:no-underline">
            Sign in
          </Link>
        </p>
      </Card>

      <PrivacyNote />
      <MockModeNote withCredentials={false} extra={`${TAKEN_EMAIL} shows the email-taken error.`} />
    </AuthLayout>
  );
}
