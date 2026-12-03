import type { ReactNode } from "react";
import { corpus } from "../../config/site";
import { SampleInterviewCard } from "./SampleInterviewCard";

/** 7/5 split. On mobile the form comes first and the pitch follows. */
export function AuthLayout({ children }: { children: ReactNode }) {
  const facts = [
    `${corpus.articles} articles`,
    `${corpus.companies} companies`,
    `${corpus.topics} topics`,
  ];

  return (
    <main className="mx-auto grid max-w-[1200px] gap-16 px-4 py-10 sm:px-8 lg:grid-cols-12 lg:gap-16 lg:py-20 xl:gap-24">
      <section aria-labelledby="pitch-heading" className="order-2 lg:order-1 lg:col-span-7">
        <p className="label-mono hidden lg:block">Whiteboard Hour</p>
        <h2 id="pitch-heading" className="max-w-[18ch] text-h2 sm:text-h1 lg:mt-6">
          Practise the interview before the interview.
        </h2>
        <p className="mt-5 max-w-[52ch] text-body text-ink-soft">
          System-design questions taken from how Uber, Netflix and Stripe actually built things. You answer, we push
          back.
        </p>

        <div className="mt-10">
          <SampleInterviewCard />
        </div>

        <ul aria-label="What's in the question bank" className="mt-10 flex flex-wrap divide-x divide-rule font-mono text-meta text-ink-soft">
          {facts.map((fact) => (
            <li key={fact} className="px-4 first:pl-0">
              {fact}
            </li>
          ))}
        </ul>
      </section>

      <div className="order-1 lg:order-2 lg:col-span-5 lg:pt-[72px]">
        <p className="label-mono mb-6 lg:hidden">Whiteboard Hour</p>
        {children}
      </div>
    </main>
  );
}
