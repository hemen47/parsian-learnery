"use client";

import { AnimatePresence, motion } from "motion/react";
import { Check, RotateCcw, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { faNum, type QuizQuestion } from "@/lib/data";

export function Quiz({ questions, onComplete }: { questions: QuizQuestion[]; onComplete: (allCorrect: boolean) => void }) {
  const [answers, setAnswers] = useState<(number | null)[]>(() => questions.map(() => null));
  const answered = answers.filter((a) => a !== null).length;
  const correct = answers.filter((a, i) => a === questions[i].answer).length;

  const choose = (qi: number, oi: number) =>
    setAnswers((prev) => (prev[qi] !== null ? prev : prev.map((a, i) => (i === qi ? oi : a))));

  const onCompleteRef = useRef(onComplete);
  useEffect(() => {
    onCompleteRef.current = onComplete;
  });
  useEffect(() => {
    if (answers.every((a) => a !== null)) onCompleteRef.current(answers.every((a, i) => a === questions[i].answer));
  }, [answers, questions]);

  return (
    <section aria-labelledby="quiz-h" className="rounded-[28px] border border-white/10 bg-white/[0.03] p-5">
      <div className="flex items-center justify-between">
        <h3 id="quiz-h" className="text-lg font-extrabold">
          سنجش دانسته‌ها
        </h3>
        <span className="num text-sm text-signal-muted">
          {faNum(answered)} / {faNum(questions.length)}
        </span>
      </div>

      <ol className="mt-4 space-y-6">
        {questions.map((q, qi) => {
          const picked = answers[qi];
          const done = picked !== null;
          return (
            <li key={qi}>
              <p className="font-bold leading-8">
                <span className="num text-circuit">{faNum(qi + 1)}. </span>
                {q.q}
              </p>
              <div className="mt-3 grid gap-2" role="group" aria-label={`گزینه‌های پرسش ${faNum(qi + 1)}`}>
                {q.options.map((o, oi) => {
                  const isAnswer = oi === q.answer;
                  const isPicked = picked === oi;
                  const state = !done ? "idle" : isAnswer ? "right" : isPicked ? "wrong" : "dim";
                  return (
                    <motion.button
                      key={oi}
                      type="button"
                      onClick={() => choose(qi, oi)}
                      disabled={done}
                      whileTap={!done ? { scale: 0.98 } : undefined}
                      animate={state === "wrong" ? { x: [0, -8, 8, -4, 0] } : { x: 0 }}
                      transition={{ duration: 0.4 }}
                      className={`flex min-h-12 items-center gap-3 rounded-2xl border px-4 py-2.5 text-start text-[15px] transition-colors ${
                        state === "right"
                          ? "border-success/60 bg-success/10"
                          : state === "wrong"
                            ? "border-red-400/60 bg-red-500/10"
                            : state === "dim"
                              ? "border-white/5 opacity-50"
                              : "border-white/10 hover:border-circuit/50 hover:bg-circuit/5"
                      }`}
                    >
                      <span
                        className={`grid size-6 shrink-0 place-items-center rounded-full border text-xs ${
                          state === "right" ? "border-success bg-success text-void" : state === "wrong" ? "border-red-400 bg-red-400 text-void" : "border-white/25"
                        }`}
                        aria-hidden="true"
                      >
                        {state === "right" ? <Check className="size-3.5" strokeWidth={3} /> : state === "wrong" ? <X className="size-3.5" strokeWidth={3} /> : null}
                      </span>
                      {o}
                      {state === "right" && <span className="sr-only">(پاسخ درست)</span>}
                      {state === "wrong" && <span className="sr-only">(پاسخ نادرست)</span>}
                    </motion.button>
                  );
                })}
              </div>
              <AnimatePresence>
                {done && (
                  <motion.p
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    className="overflow-hidden"
                    role="status"
                  >
                    <span className={`mt-3 block rounded-xl p-3 text-sm leading-7 ${picked === q.answer ? "bg-success/10 text-success" : "bg-white/5 text-signal"}`}>
                      <strong>{picked === q.answer ? "درست است! " : "نه دقیقاً. "}</strong>
                      {q.explain}
                    </span>
                  </motion.p>
                )}
              </AnimatePresence>
            </li>
          );
        })}
      </ol>

      {answered === questions.length && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mt-5 flex items-center justify-between rounded-2xl bg-circuit/10 p-4">
          <p className="font-bold">
            نتیجه: <span className="num">{faNum(correct)}</span> از <span className="num">{faNum(questions.length)}</span>
          </p>
          {correct < questions.length && (
            <button
              type="button"
              onClick={() => setAnswers(questions.map(() => null))}
              className="flex h-10 items-center gap-1.5 rounded-full border border-white/15 px-3 text-sm hover:bg-white/5"
            >
              <RotateCcw className="size-4" aria-hidden="true" />
              تلاش دوباره
            </button>
          )}
        </motion.div>
      )}
    </section>
  );
}
