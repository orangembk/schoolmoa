// Shared by the browser and the Apps Script build. Question indices are stable after submission.
function applies_(q, student, answers) {
  return (
    (q.scope === "전체" || q.scope === (student ? "학생" : "교직원")) &&
    (q.parent === -1 || (answers[q.parent] || []).includes(q.when))
  );
}
function answers_(questions, student, raw) {
  const values = [];
  let complete = true;
  for (const q of questions) {
    const input = raw?.[values.length];
    const items = Array.isArray(input)
      ? input.filter(
          (x) => typeof x === "string" && x.trim() && x.length <= 1500,
        )
      : [];
    const applicable = applies_(q, student, values);
    const selected = applicable
      ? [
          ...new Set(
            items.filter(
              (x) => q.mode === "직접 입력" || q.options.includes(x),
            ),
          ),
        ].slice(0, q.mode === "복수 선택" ? 100 : 1)
      : [];
    if (applicable && q.required && !selected.length) complete = false;
    values.push(selected);
  }
  return { values, complete };
}
function flowClosed_(r) {
  return !!r.closed || Date.now() > Date.parse(r.due + "T23:59:59.999+09:00");
}
