"use client";

import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { useCallback, useEffect, useState } from "react";
import { LessonView } from "@/components/lesson/LessonView";
import { WorldTransition } from "@/components/transition/WorldTransition";
import { CourseStage } from "@/components/world-a/CourseStage";
import { DisciplineStage } from "@/components/world-a/DisciplineStage";
import { SoftBackground } from "@/components/world-a/SoftBackground";
import { CircuitBackdrop } from "@/components/world-b/CircuitBackdrop";
import { PcbRoadmap } from "@/components/world-b/PcbRoadmap";
import { disciplines } from "@/lib/data";
import { useProgress } from "@/lib/progress";

type Stage = "disciplines" | "courses" | "roadmap" | "lesson";
type Nav = { stage: Stage; lessonId?: string };

/**
 * Top-level state machine for the two worlds.
 * Stages are mirrored into browser history so the system back gesture works.
 */
export function Experience() {
  const progress = useProgress();
  const [nav, setNav] = useState<Nav>({ stage: "disciplines" });
  const [disciplineIdx, setDisciplineIdx] = useState(0);
  const [transitioning, setTransitioning] = useState(false);

  const go = useCallback((next: Nav, replace = false) => {
    setNav(next);
    try {
      window.history[replace ? "replaceState" : "pushState"](next, "");
    } catch {
      /* history unavailable */
    }
  }, []);

  useEffect(() => {
    window.history.replaceState({ stage: "disciplines" } satisfies Nav, "");
    const onPop = (e: PopStateEvent) => {
      const s = e.state as Nav | null;
      setTransitioning(false);
      setNav(s?.stage ? s : { stage: "disciplines" });
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const enterWorldB = () => {
    progress.markEntered();
    setTransitioning(true);
  };

  const worldA = nav.stage === "disciplines" || nav.stage === "courses";
  const worldB = nav.stage === "roadmap" || nav.stage === "lesson";
  const discipline = disciplines[disciplineIdx];

  useEffect(() => {
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", worldB ? "#040915" : "#FBF8F4");
    document.body.style.background = worldB ? "#040915" : "";
  }, [worldB]);

  return (
    <MotionConfig reducedMotion="user">
      <main className="relative min-h-dvh overflow-hidden">
        {/* ───────── World A: Soft clay selection ───────── */}
        <AnimatePresence>
          {worldA && (
            <motion.div
              key="world-a"
              className="relative min-h-dvh"
              exit={{ opacity: 0, transition: { duration: 0.4 } }}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
            >
              <SoftBackground palette={discipline.palette} />
              <AnimatePresence mode="wait">
                {nav.stage === "disciplines" ? (
                  <motion.div key="d" exit={{ opacity: 0, transition: { duration: 0.2 } }}>
                    <DisciplineStage
                      index={disciplineIdx}
                      onIndex={setDisciplineIdx}
                      onChoose={() => go({ stage: "courses" })}
                      canResume={progress.entered}
                      onResume={() => {
                        setDisciplineIdx(0);
                        enterWorldB();
                      }}
                    />
                  </motion.div>
                ) : (
                  <motion.div key="c" exit={{ opacity: 0, transition: { duration: 0.2 } }}>
                    <CourseStage discipline={discipline} onBack={() => go({ stage: "disciplines" })} onEnter={enterWorldB} />
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ───────── World B: Spatial circuit ───────── */}
        <AnimatePresence>
          {worldB && (
            <motion.div
              key="world-b"
              className="fixed inset-0"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, scale: 0.96, filter: "blur(8px)", transition: { duration: 0.45 } }}
              transition={{ duration: 0.6 }}
            >
              <CircuitBackdrop />
              <motion.div
                className="absolute inset-0"
                animate={nav.stage === "lesson" ? { scale: 1.08, opacity: 0, filter: "blur(10px)" } : { scale: 1, opacity: 1, filter: "blur(0px)" }}
                transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                aria-hidden={nav.stage === "lesson" || undefined}
                inert={nav.stage === "lesson" || undefined}
              >
                <PcbRoadmap
                  progress={progress}
                  visible={nav.stage === "roadmap"}
                  onOpenLesson={(id) => go({ stage: "lesson", lessonId: id })}
                  onExit={() => go({ stage: "courses" })}
                />
              </motion.div>
              <AnimatePresence>
                {nav.stage === "lesson" && nav.lessonId && (
                  <LessonView
                    key="lesson"
                    lessonId={nav.lessonId}
                    statusOf={progress.statusOf}
                    onComplete={progress.complete}
                    onBack={() => go({ stage: "roadmap" })}
                    onNavigate={(id) => go({ stage: "lesson", lessonId: id }, true)}
                  />
                )}
              </AnimatePresence>
            </motion.div>
          )}
        </AnimatePresence>

        {transitioning && (
          <WorldTransition
            onReveal={() => go({ stage: "roadmap" })}
            onDone={() => setTransitioning(false)}
          />
        )}
      </main>
    </MotionConfig>
  );
}
