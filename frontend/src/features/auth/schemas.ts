import { z } from "zod";

const email = z.string().trim().min(1, "Enter your email.").email("That doesn't look like an email address.");

export const loginSchema = z.object({
  email,
  password: z.string().min(1, "Enter your password."),
});
export type LoginValues = z.infer<typeof loginSchema>;

export const LEVELS = [
  { value: "junior", label: "Junior" },
  { value: "mid", label: "Mid" },
  { value: "senior", label: "Senior" },
  { value: "staff", label: "Staff" },
] as const;

export const signupSchema = z.object({
  name: z.string().trim().min(1, "Enter your name."),
  email,
  password: z.string().min(8, "Use at least 8 characters."),
  level: z.enum(["", "junior", "mid", "senior", "staff"]),
});
export type SignupValues = z.infer<typeof signupSchema>;
