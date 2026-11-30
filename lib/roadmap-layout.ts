import { pcbCourse } from "./data";
import { route45, toPath, type Pt } from "./circuit";

export const BOARD_W = 640;
const TOP = 190;
const BLOCK = 560;
export const IC_W = 300;
export const IC_H = 112;
const LESSON_DROP = 270;

export type LessonNode = { id: string; moduleId: string; x: number; y: number; trace: string; pin: Pt };
export type ModuleNode = { id: string; x: number; y: number; lessons: LessonNode[] };
export type Bus = { from: string; to: string; d: string };

export function buildLayout() {
  const modules: ModuleNode[] = pcbCourse.modules.map((m, k) => {
    const x = BOARD_W / 2;
    const y = TOP + k * BLOCK;
    const n = m.lessons.length;
    const span = n >= 5 ? 540 : n >= 4 ? 450 : 380;
    const lessons = m.lessons.map((l, j) => {
      // RTL: the first lesson sits on the right
      const lx = x + span / 2 - (span * (j + 0.5)) / n;
      const ly = y + LESSON_DROP;
      const pin: Pt = [x + (lx - x) * 0.42, y + IC_H / 2];
      const pts = route45([pin[0], pin[1] + 6], [lx, ly - 30]);
      return { id: l.id, moduleId: m.id, x: lx, y: ly, pin, trace: toPath(pts) };
    });
    return { id: m.id, x, y, lessons };
  });

  const buses: Bus[] = [];
  for (let k = 0; k < modules.length - 1; k++) {
    const a = modules[k];
    const b = modules[k + 1];
    const side = k % 2 === 0 ? 1 : -1;
    const edge = a.x + side * (IC_W / 2);
    const outer = a.x + side * 286;
    const pts: Pt[] = [
      [edge + side * 4, a.y - 18],
      [outer - side * 36, a.y - 18],
      [outer, a.y + 18],
      [outer, b.y - 54],
      [outer - side * 36, b.y - 18],
      [edge + side * 4, b.y - 18],
    ];
    buses.push({ from: a.id, to: b.id, d: toPath(pts) });
  }

  const last = modules[modules.length - 1];
  const finish: Pt = [BOARD_W / 2, last.y + LESSON_DROP + 190];
  const finishTraces = last.lessons.map((l) => toPath(route45([l.x, l.y + 30], [finish[0] + (l.x - finish[0]) * 0.25, finish[1] - 34])));
  const power: string = toPath([[BOARD_W / 2, 20], [BOARD_W / 2, modules[0].y - IC_H / 2 - 4]]);

  const height = finish[1] + 170;
  return { modules, buses, finish, finishTraces, power, width: BOARD_W, height };
}

export type Layout = ReturnType<typeof buildLayout>;
