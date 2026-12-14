// end-xp-run-on: the result card's reward, one item per fact (XP, gold picked up, level up, gold total).
// The award functions join their items with a newline; this is the only place that splits and draws them.
export const rewardItems = line => String(line || '').split('\n').map(s => s.trim()).filter(Boolean);
export function putReward(el, line) {
  const nodes = [];
  for (const text of rewardItems(line)) { const i = document.createElement('i'); i.textContent = text; nodes.push(i, ' '); }
  el.replaceChildren(...nodes);
}
