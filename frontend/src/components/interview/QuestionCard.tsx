import type { Question } from "../../lib/types";

export function QuestionCard({ question }: { question: Question }) {
  return (
    <div>
      <p className="label-mono">
        {question.isFollowup ? (
          <span className="text-accent">Follow-up</span>
        ) : (
          <>
            Q{question.index} · <span className="normal-case">{question.company}</span>
          </>
        )}
      </p>
      <h1 className="mt-3 max-w-[30ch] text-[24px] leading-[1.25] sm:text-h2">{question.text}</h1>
    </div>
  );
}
