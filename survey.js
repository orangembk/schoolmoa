// Keep the first answer at the legacy student ID key.
function answerKey_(id, index) {
  return index ? id + ":" + index : id;
}
function questions_(r) {
  return r.questions || [{ label: r.title, choices: r.options }];
}
function studentValues_(r, map, id) {
  return questions_(r).map((_, i) => map?.[answerKey_(id, i)] || "");
}
