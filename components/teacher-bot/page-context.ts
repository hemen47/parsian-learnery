/**
 * Collects the text the learner can currently see, so the teacher bot can answer
 * questions about "this page". Skips the bot itself, hidden/inert subtrees and
 * non-content nodes.
 */
export function readPageContext(maxChars = 7000): string {
  if (typeof document === "undefined") return "";
  const root = document.querySelector("main") ?? document.body;

  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      const el = node.parentElement;
      if (!el || !node.textContent?.trim()) return NodeFilter.FILTER_REJECT;
      if (el.closest("[data-teacher-bot],[aria-hidden='true'],[inert],[hidden],script,style,noscript,template")) {
        return NodeFilter.FILTER_REJECT;
      }
      if (typeof el.checkVisibility === "function" && !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) {
        return NodeFilter.FILTER_REJECT;
      }
      return NodeFilter.FILTER_ACCEPT;
    },
  });

  const lines: string[] = [];
  let total = 0;
  let last = "";
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const t = n.textContent!.replace(/\s+/g, " ").trim();
    if (!t || t === last) continue;
    lines.push(t);
    last = t;
    total += t.length + 1;
    if (total > maxChars) break;
  }
  return lines.join("\n").slice(0, maxChars);
}
