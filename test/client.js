const $ = (id) => document.getElementById(id),
  app = $("app"),
  mock = typeof demo === "function";
let year = "2026",
  D,
  token = sessionStorage.moaTest || "",
  page = "홈",
  rid = "",
  busy = 0;
const E = (x) =>
  String(x ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
const logo = "<h2><em>◫</em>학교모아</h2>",
  row = (a, b) =>
    '<div class="row"><div>' + a + "</div><div>" + b + "</div></div>",
  card = (x) => "<article>" + x + "</article>",
  item = (a, b) => "<div class=item>" + row(a, b) + "</div>",
  bar = (a, b) =>
    '<div class=track><div style="width:' +
    (100 * a) / (b || 1) +
    '%"></div></div>';
const action = (t, k, v = "", c = "link") =>
    '<button type=button class="' +
    c +
    '" data-k="' +
    k +
    '" data-v="' +
    E(v) +
    '">' +
    E(t) +
    "</button>",
  go = (t, v = t, c) => action(t, "go", v, c),
  btn = (t) => '<button class="blue wide">' + t + "</button>",
  field = (t, n, v = "", type = "text", extra = "required") =>
    t +
    "<input " +
    extra +
    ' name="' +
    n +
    '" id="' +
    n +
    '" type="' +
    type +
    '" value="' +
    E(v) +
    '">',
  sel = (n, L, extra = "") =>
    '<select id="' +
    n +
    '" name="' +
    n +
    '" ' +
    extra +
    ">" +
    L.map((x) => "<option>" + E(x) + "</option>").join("") +
    "</select>",
  form = (id, x, t) => '<form id="' + id + '">' + x + btn(t) + "</form>";
const split = (v) =>
  v
    .split(/[,，]/)
    .map((x) => x.trim())
    .filter(Boolean);
// Apps Script ContentService redirects the response. Keep credentials in the POST body.
async function requestSchool(endpoint, action, params, token) {
  let response, data;
  try {
    response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=UTF-8" },
      credentials: "omit",
      cache: "no-store",
      referrerPolicy: "no-referrer",
      body: JSON.stringify({ action, params, token }),
      signal: AbortSignal.timeout(90000),
    });
    data = await response.json();
    if (!response.ok || typeof data?.ok !== "boolean") throw Error();
  } catch {
    throw Error(
      "서버 응답을 확인할 수 없습니다. 저장 여부를 확인한 뒤 다시 시도하세요.",
    );
  }
  if (!data.ok) throw Error(data.error);
  return data.value;
}
async function api(action, params = {}) {
  $("busy").hidden = false;
  busy++;
  if (action === "login")
    $("login").querySelector("button").textContent = "로그인 중…";
  try {
    return await requestSchool(
      "https://script.google.com/macros/s/AKfycbwoqdMOaeTwE6l0h6N6TjNiyzfICbCrNfJ5DQUGtEAHZ-UqfrKdqRXFgomrrVuAsTNY/exec",
      action,
      params,
      token,
    );
  } finally {
    if (!--busy) $("busy").hidden = true;
    if ($("login") && action === "login")
      $("login").querySelector("button").textContent = "로그인";
  }
}
function err(e) {
  alert(e.message || e);
  if (!app.innerHTML)
    app.innerHTML =
      '<p>연결을 확인한 뒤 <a href="./">다시 시도</a>해 주세요.</p>';
  if (String(e).includes("다시 로그인")) {
    sessionStorage.removeItem("moaTest");
    location.reload();
  }
}
async function login() {
  const names = ["가상가온초", "가상누리초"];
  app.innerHTML =
    "<section class=login><div class=hero>" +
    logo +
    "<h1>연수 기록과 자료 제출을<br>한곳에서 관리하세요.</h1><svg width='510' height='290' viewBox='0 0 510 290'><circle cx='382' cy='73' r='43' fill='#ffce62'/><path d='M0 250Q83 100 260 220Q450 70 510 250V275H0' fill='#9bdad1'/><path d='M58 145H442V269H58' fill='#fff'/><path d='M45 150H455L430 118H70' fill='#5285fc'/><path d='M185 270V100L250 50L315 100V270' fill='#ffedc3'/><path d='M168 108L250 44L332 108' fill='none' stroke='#2359d6' stroke-width='15' stroke-linejoin='round'/><circle cx='250' cy='127' r='25' fill='white'/><path d='M250 110V127L261 134' stroke='#234678' stroke-width='5' fill='none'/><path d='M223 270V203A27 27 0 0 1 277 203V270' fill='#4278f0'/><rect x='83' y='171' width='32' height='32' rx='4' fill='#accdff'/><rect x='83' y='219' width='32' height='32' rx='4' fill='#accdff'/><rect x='132' y='171' width='32' height='32' rx='4' fill='#accdff'/><rect x='132' y='219' width='32' height='32' rx='4' fill='#accdff'/><rect x='339' y='171' width='32' height='32' rx='4' fill='#accdff'/><rect x='339' y='219' width='32' height='32' rx='4' fill='#accdff'/><rect x='388' y='171' width='32' height='32' rx='4' fill='#accdff'/><rect x='388' y='219' width='32' height='32' rx='4' fill='#accdff'/><path d='M0 271H510' stroke='#48b6a3' stroke-width='12' stroke-linecap='round'/></svg></div>" +
    form(
      "login",
      "<h1>로그인</h1><p>가상 학교 통합 테스트 · 예시 자료만 사용합니다.</p><br>" +
        "<label for=school>학교</label>" +
        sel("school", names) +
        "<label for=name>이름</label>" +
        sel("name", ["가상교사1", "가상담당자", "가상교사2"]) +
        "<label for=pass>테스트 비밀번호</label>" +
        field(
          "",
          "pass",
          "school26",
          "password",
          'readonly autocomplete="off"',
        ) +
        "<p>비밀번호는 자동 입력됩니다. 가상교사1로 응답하고 가상담당자로 바꿔 결과를 확인하세요.</p><p><a href=../practice/>계정 관리·파일 제출 연습하기 →</a></p>",
      "로그인",
    ) +
    "</section>";
}
const paths = [
  "M3 10L12 3L21 10V21H15V14H9V21H3Z",
  "M3 5Q8 3 12 6Q16 3 21 5V20Q16 18 12 21Q8 18 3 20ZM12 6V21",
  "M5 3H19V21H5ZM8 9H16M8 13H16M8 17H13",
  "M3 6H10L12 9H21V20H3Z",
  "M3 6H21M3 12H21M3 18H21",
];
const nav = () => [
  "홈",
  ...(D.open ? ["법정꾸러미 현황"] : []),
  "내 연수 이력",
  "받은 요청",
  "보낸 요청",
  "자료함",
  ...(D.admin ? ["학교 관리"] : []),
  ...(D.root ? ["총괄 관리"] : []),
  "로그아웃",
];
const list = () =>
  nav()
    .map(
      (x) =>
        '<nav data-k="go" data-v="' +
        x +
        '" class="' +
        (page === x ? "on" : "") +
        '">' +
        x +
        "</nav>",
    )
    .join("");
const mine = (r) => r.targets.includes(D.me.id),
  sent = (r) => r.creator === D.me.id;
const kids = (r) =>
  D.kids.filter((k) => k.room === D.me.room && k.year === r.year);
function done(r) {
  return r.type === "학생 조사"
    ? kids(r).length &&
        kids(r).every((k) => studentValues_(r, r.answer, k.id).every(Boolean))
    : r.answer || r.hits.length;
}
const requests = () => D.requests.filter((r) => r.year === year);
function inbox(all = false) {
  return (
    requests()
      .filter((r) => mine(r) && (all || !done(r)))
      .sort((a, b) => a.due.localeCompare(b.due))
      .map((r) =>
        item(
          "<p><i class=c" +
            ["", "학생 조사", "교직원 조사", "파일 제출"].indexOf(r.type) +
            ">" +
            r.type +
            "</i>　" +
            E(r.due) +
            "</p><b>" +
            E(r.title) +
            "</b>",
          action(done(r) ? "확인 ›" : "제출 ›", "answer", r.id),
        ),
      )
      .join("") || "<p>제출할 자료가 없습니다.</p>"
  );
}
function outbox() {
  return (
    requests()
      .filter(sent)
      .map((r) => {
        let n = r.rows.filter((x) => x.value).length;
        return (
          row(
            "<b>" +
              E(r.title) +
              "</b><p>" +
              n +
              " / " +
              r.rows.length +
              "건 응답</p>",
            action("결과 보기 ›", "result", r.id),
          ) + bar(n, r.rows.length)
        );
      })
      .join("") || "<p>보낸 요청이 없습니다.</p>"
  );
}
const board = () =>
  D.users.map((u) => ({
    ...u,
    items: D.board.filter((c) => c.owner === u.id && c.date.startsWith(year)),
  }));
function render() {
  const r = D.requests.find((x) => x.id === rid),
    home = page === "홈",
    count = board().filter((x) => x.items.length).length;
  let body = "";
  switch (page) {
    case "홈":
      body =
        "<p>선택한 응답은 같은 가상 학교의 테스트 사용자와 공유됩니다.</p>" +
        card(
          row(
            "<h3>내가 제출할 자료　<span>" +
              requests().filter((r) => mine(r) && !done(r)).length +
              "</span></h3>",
            go("전체 보기 ›", "받은 요청"),
          ) + inbox(),
        ) +
        "<div class=grid>" +
        card("<h3>보낸 요청</h3>" + outbox()) +
        card(
          D.open
            ? row(
                "<h3>법정꾸러미 등록 현황</h3>",
                go("현황 보기 ›", "법정꾸러미 현황"),
              ) +
                "<strong>" +
                count +
                "</strong> / " +
                D.users.length +
                "명" +
                bar(count, D.users.length)
            : go("내 연수 이력"),
        ) +
        "</div>";
      break;
    case "전체":
      body = card(list());
      break;
    case "법정꾸러미 현황":
      body = D.open
        ? card(
            "<h3>등록 " +
              count +
              "명　미등록 " +
              (D.users.length - count) +
              '명</h3><p>교내 공개 · 원본 비공개</p><input id=search placeholder="이름 검색">' +
              sel("job", ["전체 직종", ...new Set(D.users.map((x) => x.job))]) +
              action("엑셀 다운로드", "excel") +
              "<div id=board></div>",
          )
        : "";
      break;
    case "내 연수 이력":
    case "자료함":
      body = card(
        D.own
          .filter((c) => c.date.startsWith(year))
          .map((c) =>
            item(
              E(c.title) +
                "<p>" +
                E(c.date + " · " + c.hours + "") +
                "</p>" +
                E(c.tags.join(", ")),
              action("원본 ↓", "file", c.file.id),
            ),
          )
          .join("") +
          requests()
            .filter((r) => r.answer?.id)
            .map((r) =>
              item(E(r.title), action("제출 파일 ↓", "file", r.answer.id)),
            )
            .join(""),
      );
      break;
    case "받은 요청":
      body = card(inbox(true));
      break;
    case "보낸 요청":
      body = card(outbox());
      break;
    case "자료 제출":
      body = card(
        "<h3>" + E(r.title) + "</h3><p>" + E(r.due) + " 마감</p>" + answer(r),
      );
      break;
    case "취합 결과":
      body = results(r);
      break;
  }
  const dock = ["홈", "연수", "자료 취합", "자료함", "전체"]
    .map(
      (x, j) =>
        '<button data-k=go data-v="' +
        ["홈", "내 연수 이력", "받은 요청", "자료함", "전체"][j] +
        '"><svg width=23 height=23 viewBox="0 0 24 24" stroke="currentColor" fill=none stroke-width=1.8><path d="' +
        paths[j] +
        '"/></svg>' +
        x +
        "</button>",
    )
    .join("");
  app.innerHTML =
    "<section><aside>" +
    logo +
    list() +
    "</aside><main><header><div class=mobile>" +
    logo +
    "</div><b>" +
    E(D.school) +
    "</b>" +
    go("계정 전환", "로그아웃", "link") +
    "<div class=desktop>" +
    E(D.me.name) +
    '</div></header><div class="row heading"><div><h1>' +
    (home ? E(D.me.name) + " 선생님, 안녕하세요" : page) +
    "</h1>" +
    (home
      ? "<p>" +
        new Date().toLocaleDateString("ko-KR") +
        " · 가상 학교 테스트" +
        "</p>"
      : "") +
    "</div><div class=actions>" +
    (home
      ? D.me.id === "교사1"
        ? action("학생 조사 응답", "answer", "trip", "blue")
        : D.me.id === "담당자"
          ? action("조사 결과 확인", "result", "trip", "blue")
          : go("자료함")
      : "") +
    "</div></div>" +
    body +
    '</main><div class="mobile dock">' +
    dock +
    "</div></section>";
  if ($("board")) filterBoard();
}
function filterBoard() {
  const rows = board().filter(
    (u) =>
      u.name.includes($("search").value) &&
      (!$("job").selectedIndex || u.job === $("job").value),
  );
  $("board").innerHTML = rows
    .map((u) =>
      item(
        "<b>" +
          E(u.name) +
          "</b>　" +
          E(u.job) +
          u.items
            .map(
              (c) =>
                "<details><summary>" +
                E(c.title + " · " + c.date + " · " + c.hours + "") +
                "</summary>" +
                E(c.tags.join(", ")) +
                "</details>",
            )
            .join(""),
        u.items.length ? "<i class=c1>등록</i>" : "미등록",
      ),
    )
    .join("");
  return rows.flatMap((u) =>
    u.items.length
      ? u.items.map((c) => [
          u.name,
          u.job,
          c.title,
          c.date,
          c.hours,
          c.tags.join(", "),
        ])
      : [[u.name, u.job, "미등록"]],
  );
}
function answer(r) {
  if (r.type === "학생 조사") {
    const K = kids(r),
      qs = questions_(r),
      n = K.filter((k) =>
        studentValues_(r, r.answer, k.id).every(Boolean),
      ).length;
    return (
      row(
        "<b>" + E(D.me.room) + "　" + n + " / " + K.length + "명</b>",
        "<span id=saved>선택 시 자동 저장</span>",
      ) +
      bar(n, K.length) +
      action("미입력 찾기", "missing") +
      K.map((k) => {
        const values = studentValues_(r, r.answer, k.id);
        return (
          "<div class=item><b>" +
          E(k.no + "　" + k.name) +
          "</b>" +
          qs
            .map(({ label, choices }, i) =>
              row(
                E(label),
                '<select class=compact aria-label="' +
                  E(k.name + " " + label) +
                  '" data-kid="' +
                  k.id +
                  '" data-index="' +
                  i +
                  '"><option disabled ' +
                  (!values[i] ? "selected" : "") +
                  ">선택</option>" +
                  choices
                    .map(
                      (v) =>
                        "<option " +
                        (values[i] === v ? "selected" : "") +
                        ">" +
                        E(v) +
                        "</option>",
                    )
                    .join("") +
                  "</select>",
              ),
            )
            .join("") +
          "</div>"
        );
      }).join("")
    );
  }
  return r.answer?.id
    ? item(E(r.answer.name), action("제출 파일 ↓", "file", r.answer.id))
    : "<p>등록된 예시 파일이 없습니다.</p>";
}
function grade(room) {
  return room.match(/^\d+/)?.[0] || "기타";
}
function selectedRows(r) {
  return r.rows.filter(
    (x) =>
      (!$("grade")?.selectedIndex ||
        grade(x.room) + "학년" === $("grade").value) &&
      (!$("roomFilter")?.selectedIndex || x.room === $("roomFilter").value),
  );
}
function counts(r, rows) {
  return questions_(r).map(({ label, choices }, i) => ({
    label,
    items: choices.map((v) => [
      v,
      rows.filter((x) => x.values[i] === v).length,
    ]),
    missing: rows.filter((x) => !x.values[i]).length,
  }));
}
function studentReport(r) {
  const rows = selectedRows(r),
    n = rows.filter((x) => x.value).length;
  return (
    row(
      "<b>전체 문항 완료 " + n + " / " + rows.length + "명</b>",
      action("엑셀 ↓", "excel"),
    ) +
    bar(n, rows.length) +
    counts(r, rows)
      .map(
        (q) =>
          "<hr>" +
          row("<h3>" + E(q.label) + "</h3>", "미응답 " + q.missing + "명") +
          q.items
            .map(([v, num]) => row(E(v), num + "명") + bar(num, rows.length))
            .join(""),
      )
      .join("") +
    "<hr><h3>학생별 응답</h3>" +
    rows
      .map((x) =>
        item(
          E(x.room + "　" + x.no + "　" + x.student),
          E(x.values.map((v) => v || "미응답").join(" · ")),
        ),
      )
      .join("")
  );
}
function results(r) {
  if (r.type === "학생 조사") {
    const rooms = [...new Set(r.rows.map((x) => x.room))].sort();
    return card(
      "<h3>" +
        E(r.title) +
        "</h3><div class=filters>" +
        sel("grade", [
          "전체 학년",
          ...new Set(rooms.map((x) => grade(x) + "학년")),
        ]) +
        sel("roomFilter", ["전체 학급", ...rooms]) +
        "</div><div id=stats>" +
        studentReport(r) +
        "</div>",
    );
  }

  const rows = r.rows,
    n = rows.filter((x) => x.value).length;
  return card(
    "<h3>" +
      E(r.title) +
      "</h3>" +
      row(
        "응답 " + n + " / " + rows.length,
        action("엑셀 ↓", "excel") +
          (rows.some((x) => x.files?.length) ? action("ZIP ↓", "zip") : ""),
      ) +
      bar(n, rows.length) +
      r.options
        .map((x) => {
          let v = rows.filter((y) => y.value === x).length;
          return row(E(x), v + "명") + bar(v, n);
        })
        .join("") +
      rows
        .map((x) =>
          item(
            E(x.student ? x.room + " " + x.no + " " + x.student : x.name),
            E(x.value || "미응답") +
              (x.files || []).map((f) => action("↓", "file", f.id)).join(""),
          ),
        )
        .join(""),
  );
}

function download(blob, name) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
async function excel(r) {
  const book = new ExcelJS.Workbook(),
    sheet = book.addWorksheet("결과");
  if (r?.type === "학생 조사") {
    const rows = selectedRows(r);
    sheet.addRows([
      ["담당자", "학급", "번호", "학생", ...questions_(r).map((q) => q.label)],
      ...rows.map((x) => [x.name, x.room, x.no, x.student, ...x.values]),
    ]);
    const stats = book.addWorksheet("항목별 통계");
    stats.addRow(["범위", "질문", "항목", "인원"]);
    const rooms = [...new Set(rows.map((x) => x.room))];
    const groups = [
      ["선택 전체", rows],
      ...[...new Set(rooms.map(grade))].map((g) => [
        g + "학년",
        rows.filter((x) => grade(x.room) === g),
      ]),
      ...rooms.map((room) => [room, rows.filter((x) => x.room === room)]),
    ];
    for (const [scope, group] of groups)
      for (const q of counts(r, group))
        for (const [v, num] of [...q.items, ["미응답", q.missing]])
          stats.addRow([scope, q.label, v, num]);
    stats.columns.forEach((c) => (c.width = 22));
  } else
    sheet.addRows(
      r
        ? [
            ["담당자", "학급", "번호", "학생", "응답"],
            ...r.rows.map((x) => [x.name, x.room, x.no, x.student, x.value]),
          ]
        : [
            ["이름", "직종", "과정명", "이수일", "시간", "세부 연수"],
            ...filterBoard(),
          ],
    );
  sheet.columns.forEach((c) => (c.width = 24));
  sheet.getRow(1).font = { bold: true };
  download(new Blob([await book.xlsx.writeBuffer()]), page + ".xlsx");
}
async function refresh() {
  D = await api("view");
  render();
}
async function click(k, v) {
  const r = D.requests.find((x) => x.id === rid);
  if (k === "go" && v === "로그아웃") {
    try {
      await api("logout");
    } catch {
      alert("서버 연결을 확인하세요. 이 기기에서 로그아웃합니다.");
    }
    sessionStorage.removeItem("moaTest");
    token = "";
    D = null;
    rid = "";
    return login();
  }
  if (k === "missing") {
    const input = [...document.querySelectorAll("[data-kid]")].find(
      (x) => !x.selectedIndex,
    );
    if (input) {
      input.scrollIntoView({ block: "center" });
      input.focus();
    } else alert("모두 입력했습니다.");
    return;
  }
  if (k === "excel") return excel(page === "취합 결과" ? r : null);
  if (k === "file" || k === "zip") {
    const files =
      r?.rows?.flatMap((x) =>
        (x.files || []).map((f) => ({ ...f, name: x.name + "_" + f.name })),
      ) || [];
    if (k === "file") {
      const f = [
        ...D.own.map((c) => c.file),
        ...files,
        ...D.requests.map((x) => x.answer),
      ].find((x) => x?.id === v);
      return download(
        new Blob(
          [
            Uint8Array.from(atob(await api("download", { id: v })), (c) =>
              c.charCodeAt(0),
            ),
          ],
          { type: "application/pdf" },
        ),
        f.name,
      );
    }
    const z = new JSZip();
    for (const [j, f] of files.entries())
      z.file(
        j + "_" + f.name.replace(/[\/\\]/g, "_"),
        await api("download", { id: f.id }),
        { base64: true },
      );
    return download(await z.generateAsync({ type: "blob" }), "제출자료.zip");
  }
  if (k === "go") page = v;
  else if (["answer", "result"].includes(k)) {
    rid = v;
    page = k === "answer" ? "자료 제출" : "취합 결과";
  } else if (confirm("변경하시겠습니까?")) await api(k, { id: v, name: v });
  await refresh();
  window.scrollTo(0, 0);
}
async function submit(f) {
  const p = Object.fromEntries(new FormData(f));
  const result = await api("login", p);
  sessionStorage.moaTest = token = result;
  page = "홈";
  rid = "";
  await refresh();
}
app.onclick = (e) => {
  const el = e.target.closest("[data-k]");
  if (el && !busy) click(el.dataset.k, el.dataset.v).catch(err);
};
app.onsubmit = (e) => {
  e.preventDefault();
  if (!busy && e.target.id === "login") submit(e.target).catch(err);
};
app.oninput = (e) => {
  if (e.target.id === "search") filterBoard();
};
app.onchange = async (e) => {
  const x = e.target;
  try {
    if (["grade", "roomFilter"].includes(x.id)) {
      const r = D.requests.find((y) => y.id === rid);
      if (x.id === "grade") {
        $("roomFilter").selectedIndex = 0;
        for (const opt of [...$("roomFilter").options].slice(1))
          opt.hidden =
            !!x.selectedIndex && grade(opt.value) + "학년" !== x.value;
      }
      $("stats").innerHTML = studentReport(r);
    }
    if (x.id === "job") filterBoard();
    if (x.dataset.kid && x.selectedIndex) {
      const r = D.requests.find((y) => y.id === rid);
      $("saved").textContent = "저장 중";
      const index = Number(x.dataset.index),
        value = x.value;
      x.disabled = true;
      await api("answer", { id: rid, kid: x.dataset.kid, index, value });
      r.answer = r.answer || {};
      r.answer[answerKey_(x.dataset.kid, index)] = value;
      if (!busy && page === "자료 제출") {
        render();
        $("saved").textContent = "저장 완료";
      }
    }
  } catch (e) {
    err(e);
    await refresh();
  }
};
(token ? refresh() : login()).catch(err);
