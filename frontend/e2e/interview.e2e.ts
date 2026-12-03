import { expect, test, type Page } from "@playwright/test";

/**
 * A complete mock interview through the real UI and the real API:
 * sign up → set up → answer each question and follow-up → report → history → dashboard.
 */

const ANSWER = `First, requirements and numbers: about 10k requests per second at peak, 2 TB working set.
Then the design: shard by key, keep a replicated copy in each region, write-through with a TTL as a backstop.
Put a token bucket in Redis at the gateway and return 429 with Retry-After at the limit.
Use an idempotency key stored with the response, with a lock for in-flight retries, expiring after 24 hours.
Because failures matter: fail open with an alert, warm caches before failover, and coalesce duplicate reads.
The trade-off is consistency versus latency; I'd monitor hit rate and lag on a dashboard.`;

async function signUp(page: Page) {
  const email = `e2e-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.com`;
  await page.goto("/signup");
  await page.getByLabel("Name", { exact: true }).fill("E2E Tester");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill("e2e-password-123");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).not.toHaveURL(/signup/);
}

async function answerCurrent(page: Page) {
  const box = page.getByRole("textbox", { name: "Your answer" });
  await expect(box).toBeVisible();
  await box.fill(ANSWER);
  await page.getByRole("button", { name: "Submit answer" }).click();
  // Scored: the score card replaces the answer box and offers the next step
  return page.getByRole("button", { name: /Answer the follow-up|Next question|See the report/ });
}

test("a full three-question mock interview", async ({ page }) => {
  await signUp(page);

  await page.goto("/interview/new");
  await page.getByRole("button", { name: "Caching" }).click();
  await page.getByRole("button", { name: "Rate limiting" }).click();
  await page.getByText("3 questions").click(); // shortest length
  await page.getByRole("button", { name: "Start interview" }).click();

  await expect(page).toHaveURL(/\/interview\/s_[0-9a-f]+$/);
  const id = page.url().split("/").pop()!;
  await expect(page.getByText(/^Q1 of 3 · /)).toBeVisible();

  const seen: string[] = [];
  for (let i = 1; i <= 3; i++) {
    await expect(page.getByText(new RegExp(`^Q${i} of 3 · `))).toBeVisible();
    seen.push((await page.locator("h1, h2").first().innerText()).trim());

    // Main question
    let next = await answerCurrent(page);
    await expect(next).toHaveText(/Answer the follow-up/);
    await expect(page.getByText(/Correctness/).first()).toBeVisible();
    await next.click();

    // Follow-up
    next = await answerCurrent(page);
    await expect(next).toHaveText(i < 3 ? /Next question/ : /See the report/);
    await next.click();
  }
  expect(new Set(seen).size).toBe(3); // never the same question twice

  // Report
  await expect(page).toHaveURL(new RegExp(`/interview/${id}/report$`));
  await expect(page.getByText("overall")).toBeVisible();
  await expect(page.getByText("Question by question")).toBeVisible();
  await expect(page.getByText(/You answered 3 of 3 questions/)).toBeVisible();

  // History lists it
  await page.goto("/history");
  const row = page.getByRole("row").filter({ has: page.locator(`a[href="/interview/${id}/report"]`) });
  await expect(row).toBeVisible();
  await expect(row).toContainText(/Caching|Rate limiting/);

  // Dashboard links to it under recent sessions
  await page.goto("/");
  await expect(page.locator(`a[href*="${id}"]`).first()).toBeVisible();
});

test("ending early still produces a report, and resuming picks up the follow-up", async ({ page }) => {
  await signUp(page);
  await page.goto("/interview/new");
  await page.getByRole("button", { name: "Idempotency" }).click();
  await page.getByRole("button", { name: "Start interview" }).click();
  await expect(page).toHaveURL(/\/interview\/s_[0-9a-f]+$/);

  await answerCurrent(page);
  // Reload mid-interview: the server remembers we're on the follow-up
  await page.reload();
  await expect(page.getByRole("textbox", { name: "Your answer" })).toBeVisible();
  await expect(page.getByText(/follow-up/i).first()).toBeVisible();

  await page.getByRole("button", { name: "End interview" }).click();
  await page.getByRole("button", { name: "End and see report" }).click();
  await expect(page).toHaveURL(/\/report$/);
  await expect(page.getByText(/You answered 1 of \d questions/)).toBeVisible();
});
