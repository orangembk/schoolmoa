// Older deployments have integrity-pinned client and roster scripts.
// Normalize their data before filters, reports and exports are built.
(() => {
  const canonical = job => typeof job === "string" && job.trim() === "교사" ? "교원" : job;
  const previousApi = api;
  api = async function (action, ...args) {
    const data = await previousApi(action, ...args);
    if (action === "view") {
      for (const user of [data.me, ...data.users]) user.job = canonical(user.job);
    }
    return data;
  };

  const validate = rosterRows_;
  rosterRows_ = function (school, kind, year, rows, ...args) {
    if (kind === "staff") {
      rows = rows.map(row => {
        if (!Array.isArray(row) || typeof row[1] !== "string") return row;
        const copy = row.slice();
        copy[1] = canonical(copy[1]);
        return copy;
      });
    }
    return validate(school, kind, year, rows, ...args);
  };
  // The pinned owner client builds its dropdown when the roster editor opens.
  app.addEventListener("click", () => {
    const select = $("ro-job");
    if (!select) return;
    for (const option of Array.from(select.options)) {
      if (option.value === "교사") option.remove();
    }
  });
})();
