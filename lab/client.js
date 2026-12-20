const samples = {
  safety: {
    title: "응급처치 실습",
    date: "2026-04-02",
    hours: "2시간",
    tags: ["응급처치"],
    bundle: false,
    digest: "D3IqvZ0w8CGlfqxa+CLzAhxpsF7pnMvoH4al8ljMa5M=",
  },
  pack: {
    title: "(교원) 2026년 법정의무연수 꾸러미",
    date: "2026-04-02",
    hours: "15시간",
    tags: ["안전교육", "학교폭력 예방", "아동학대 예방", "장애인식 개선"],
    bundle: true,
    digest: "S7qSj0sUF1Qwip4loSHVRCIitwBwHnQLWfjeYJrgC5Y=",
  },
};
// Unlisted and edited documents never leave this tab.
const temporaryCerts = [];
function labCertificateForm() {
  return (
    card(
      '<h3>이수증 자동 분석</h3><p>아래 예시 두 개만 Google Drive에 저장할 수 있습니다. 다른 파일이나 수정한 내용은 현재 탭에서만 확인하며 조사에 전송되지 않습니다.</p><div class="sample-picker">' +
        action("법정꾸러미 예시", "sample", "pack", "") +
        action("응급처치 예시", "sample", "safety", "") +
        "</div>",
    ) + card(certificateForm())
  );
}
async function chooseSample(sample) {
  const input = $("upload");
  const response = await fetch("./" + sample + ".pdf");
  if (!response.ok || !input.isConnected)
    throw Error("예시 파일을 다시 선택해 주세요.");
  const transfer = new DataTransfer();
  transfer.items.add(
    new File([await response.blob()], sample + ".pdf", {
      type: "application/pdf",
    }),
  );
  if (!input.isConnected) return;
  input.files = transfer.files;
  await inspectCertificate(input);
}
function approvedSample(digest) {
  return Object.keys(samples).find((k) => {
    const m = samples[k];
    return (
      m.digest === digest &&
      m.title === $("title").value.trim() &&
      m.date === $("date").value &&
      m.hours === $("hours").value.trim() &&
      m.bundle === $("bundle").checked &&
      JSON.stringify(m.tags) === JSON.stringify(split($("tags").value))
    );
  });
}
function showStorage() {
  const form = $("cert");
  showDetails(form);
  const cloud = approvedSample(form.dataset.digest);
  $("destination").textContent = cloud
    ? "예시 PDF와 이수 정보가 가상 학교에 저장됩니다."
    : "현재 탭 전용 · 새로고침, 로그아웃 또는 계정 전환 시 사라집니다.";
  form.querySelector("button[type=submit],button.blue").textContent = cloud
    ? "예시 이수증 등록"
    : "이 탭에만 등록";
}
function temporaryHistory() {
  if (!temporaryCerts.length) return "";
  return card(
    "<h3>이 탭에서만 보이는 이수증</h3><p>서버와 교내 현황에는 반영되지 않습니다.</p>" +
      temporaryCerts
        .map((c, i) =>
          item(
            E(c.title) +
              "<p>" +
              E(c.date + " · " + c.hours + (c.bundle ? " · 법정꾸러미" : "")) +
              "</p>" +
              (c.tags.length
                ? "<details><summary>세부 연수 " +
                  c.tags.length +
                  "개</summary>" +
                  detailList(c.tags, c.periods) +
                  "</details>"
                : ""),
            action("원본 ↓", "localFile", i),
          ),
        )
        .join(""),
  );
}
async function registerLab(p) {
  const f = p.upload;
  if (!f?.size || f.size > 10000000 || !p.title.trim() || !p.hours.trim())
    throw Error("파일과 이수 정보를 확인하세요.");
  const bytes = await f.arrayBuffer();
  const digest = btoa(
    String.fromCharCode(
      ...new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
    ),
  );
  const sample = approvedSample(digest);
  if (duplicateCertificate(digest, p.title, p.date))
    throw Error("이미 등록된 이수증입니다.");
  if (sample) {
    // Send only the exact approved bytes checked above. Never include the user's file name or form.
    const file = await loadFile(
      new File([bytes], sample + ".pdf", { type: "application/pdf" }),
    );
    await api("cert", { sample, data: file.data });
  } else {
    temporaryCerts.unshift({
      title: p.title.trim(),
      date: p.date,
      hours: p.hours,
      bundle: !!p.bundle,
      tags: split(p.tags),
      file: f,
      digest,
      periods: $("cert").dataset.periods === "true",
    });
  }
  return !!sample;
}

function certKey(s) {
  return s
    .normalize("NFKC")
    .replace(/[\s\u200B-\u200D\uFEFF]/g, "")
    .toLowerCase();
}
function duplicateCertificate(digest, title, date) {
  const sample = Object.values(samples).find((m) => m.digest === digest);
  return [...temporaryCerts, ...D.own].find(
    (c) =>
      (digest && c.digest === digest) ||
      (sample &&
        sample.date === c.date &&
        certKey(sample.title) === certKey(c.title)) ||
      (date && c.date === date && certKey(title) === certKey(c.title)),
  );
}
function breakDown(raw, periods) {
  const m = raw.match(
    /^(.+?)\s*[(（]?(\d+(?:\.\d+)?\s*시간(?:\s*\d+\s*분)?|\d+\s*(?:차시|분))\s*[)）]?$/,
  );
  if (m) return [m[1].trim(), m[2]];
  const n = periods && raw.match(/^(.+[가-힣])\s*(\d{1,2})$/);
  return n ? [n[1], n[2] + "차시"] : [raw, "표기 없음"];
}
function detailList(tags, periods) {
  return (
    '<div class="cert-details">' +
    tags
      .map((t) => {
        const [name, unit] = breakDown(t, periods);
        return "<div><span>" + E(name) + "</span><b>" + E(unit) + "</b></div>";
      })
      .join("") +
    "</div>"
  );
}
function showDetails(form) {
  const tags = split($("tags").value);
  const periods = form.dataset.periods === "true";
  $("detailPreview").innerHTML = tags.length
    ? "<p>세부 연수별 표기 · " +
      tags.length +
      "개</p>" +
      detailList(tags, periods) +
      (periods
        ? "<p>끝에 붙은 숫자는 차시로 표시합니다. 총 이수시간은 이수증에 기재된 값을 사용합니다.</p>"
        : "")
    : "";
  const dup = duplicateCertificate(
    form.dataset.digest,
    $("title").value,
    $("date").value,
  );
  $("certDuplicate").textContent = dup
    ? "이미 등록된 이수증입니다. " + dup.date + " · " + dup.title
    : "";
  form.querySelector("button.blue").disabled = !!dup;
}
const $ = (id) => document.getElementById(id),
  app = $("app"),
  mock = typeof demo === "function";
let year = "2026",
  D,
  token = sessionStorage.moaLab || "",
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
  $("app").inert = true;
  try {
    return await requestSchool(
      "https://script.google.com/macros/s/AKfycbxisd153-NjFSPAc9lT8cXUWR0z1JB_8HK381jpEwOz8dDGRhIlNRD7R0wphpmrXb9v/exec",
      action,
      params,
      token,
    );
  } finally {
    if (!--busy) {
      $("busy").hidden = true;
      $("app").inert = false;
    }
  }
}
function err(e) {
  alert(e.message || e);
  if (String(e).includes("다시 로그인")) {
    sessionStorage.removeItem("moaLab");
    location.reload();
  }
}
let pendingLogin = null;
function passwordFields() {
  return (
    field(
      "새 비밀번호 (8자 이상)",
      "next",
      "",
      "password",
      'required autocomplete="new-password"',
    ) +
    field(
      "새 비밀번호 확인",
      "repeat",
      "",
      "password",
      'required autocomplete="new-password"',
    )
  );
}
async function login() {
  pendingLogin = null;
  const code = sessionStorage.labCode || "";
  app.innerHTML =
    "<section class=login><div class=hero>" +
    logo +
    "<h1>자료 제출부터 취합까지<br>가상 학교에서 연습하세요.</h1><svg width='510' height='290' viewBox='0 0 510 290'><circle cx='382' cy='73' r='43' fill='#ffce62'/><path d='M0 250Q83 100 260 220Q450 70 510 250V275H0' fill='#9bdad1'/><path d='M58 145H442V269H58' fill='#fff'/><path d='M45 150H455L430 118H70' fill='#5285fc'/><path d='M185 270V100L250 50L315 100V270' fill='#ffedc3'/><path d='M168 108L250 44L332 108' fill='none' stroke='#2359d6' stroke-width='15' stroke-linejoin='round'/><circle cx='250' cy='127' r='25' fill='white'/><path d='M250 110V127L261 134' stroke='#234678' stroke-width='5' fill='none'/><path d='M223 270V203A27 27 0 0 1 277 203V270' fill='#4278f0'/><rect x='83' y='171' width='32' height='32' rx='4' fill='#accdff'/><rect x='83' y='219' width='32' height='32' rx='4' fill='#accdff'/><rect x='132' y='171' width='32' height='32' rx='4' fill='#accdff'/><rect x='132' y='219' width='32' height='32' rx='4' fill='#accdff'/><rect x='339' y='171' width='32' height='32' rx='4' fill='#accdff'/><rect x='339' y='219' width='32' height='32' rx='4' fill='#accdff'/><rect x='388' y='171' width='32' height='32' rx='4' fill='#accdff'/><rect x='388' y='219' width='32' height='32' rx='4' fill='#accdff'/><path d='M0 271H510' stroke='#48b6a3' stroke-width='12' stroke-linecap='round'/></svg></div>" +
    form(
      "login",
      "<h1>통합 연습</h1><p>예시 자료 전용 · 실제 비밀번호는 사용하지 마세요.</p>" +
        row(
          "<b>연습 코드</b>",
          action(code ? "새 공간 만들기" : "처음이라면 공간 만들기", "space"),
        ) +
        field(
          "",
          "code",
          code,
          "text",
          'required placeholder="다른 기기에서 복사한 코드" autocomplete=off',
        ) +
        row(
          "<p>다른 기기에서도 같은 코드를 사용하세요.</p>",
          action("코드 복사", "copy"),
        ) +
        "학교" +
        sel("school", [
          "가상가온초",
          "가상누리초",
          "가상다온초",
          "가상라온초",
          "가상마루초",
        ]) +
        "이름" +
        sel("name", [
          "가상교사1",
          "가상담당자",
          "가상관리자",
          "가상교사2",
          ...Array.from({ length: 8 }, (_, i) => "가상교사" + (i + 3)),
        ]) +
        field(
          "비밀번호",
          "pass",
          "",
          "password",
          'required autocomplete=off placeholder="최초 로그인은 1234"',
        ) +
        "<p>가상가온초의 가상관리자가 총괄합니다. 가상다온초·가상라온초·가상마루초는 총괄 관리에서 추가한 뒤 이용하세요.</p>",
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
  "이수증 등록",
  "받은 요청",
  "보낸 요청",
  "새 요청 만들기",
  "자료함",
  ...(D.admin ? ["학교 관리"] : []),
  ...(D.root ? ["총괄 관리"] : []),
  ...(mock ? [] : ["비밀번호 변경"]),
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
      .filter((r) => mine(r) && (all || (!r.closed && !done(r))))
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
          r.closed
            ? "<p>제출 마감</p>"
            : action(done(r) ? "확인 ›" : "제출 ›", "answer", r.id),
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
              E(r.due) +
              "까지 · " +
              n +
              " / " +
              r.rows.length +
              "건 응답</p>",
            action(
              r.closed ? "제출 재개" : "제출 마감",
              "toggleRequest",
              r.id,
            ) + action("결과 보기 ›", "result", r.id),
          ) + bar(n, r.rows.length)
        );
      })
      .join("") || "<p>보낸 요청이 없습니다.</p>"
  );
}
const activeUsers = () => D.users.filter((u) => !u.suspended);
const board = () =>
  activeUsers().map((u) => ({
    ...u,
    items: D.board.filter((c) => c.owner === u.id && c.date.startsWith(year)),
  }));
function render() {
  const r = D?.requests.find((x) => x.id === rid),
    home = page === "홈",
    count = board().filter((x) => x.items.length).length;
  let body = "";
  switch (page) {
    case "비밀번호 변경":
      body = card(
        form(
          "changePassword",
          field("현재 비밀번호", "pass", "", "password") + passwordFields(),
          "변경 후 다시 로그인",
        ),
      );
      break;
    case "홈":
      body =
        card(
          row(
            "<h3>내가 제출할 자료　<span>" +
              requests().filter((r) => mine(r) && !r.closed && !done(r))
                .length +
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
                activeUsers().length +
                "명" +
                bar(count, activeUsers().length)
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
              (activeUsers().length - count) +
              '명</h3><p>교내 공개 · 원본 비공개</p><input id=search placeholder="이름 검색">' +
              sel("job", [
                "전체 직종",
                ...new Set(activeUsers().map((x) => x.job)),
              ]) +
              action("엑셀 다운로드", "excel") +
              "<div id=board></div>",
          )
        : "";
      break;
    case "자료함":
      body = temporaryHistory() + archive();
      break;
    case "내 연수 이력":
      body =
        temporaryHistory() +
        card(
          go("＋ 이수증 등록", "이수증 등록", "blue") +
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
    case "이수증 등록":
      body = labCertificateForm();
      break;
    case "받은 요청":
      body = card(inbox(true));
      break;
    case "보낸 요청":
      body = card(outbox());
      break;
    case "새 요청 만들기":
      body = card(
        form(
          "create",
          "<p>가상 자료로만 연습하세요. 실제 이름이나 연락처는 입력하지 마세요.</p>요청 유형" +
            sel("type", [
              "연수 조사",
              "파일 제출",
              "교직원 조사",
              "학생 조사",
            ]) +
            field("요청 제목", "title") +
            "<div id=details></div>" +
            field("제출 마감일", "due", "", "date") +
            "<p>보낸 요청에서 직접 제출을 마감하거나 다시 열 수 있습니다.</p><div id=targets></div><br>",
          "요청 만들기",
        ),
      );
      break;
    case "자료 제출":
      body = card(
        "<h3>" +
          E(r.title) +
          "</h3><p>" +
          E(r.due) +
          " 마감</p>" +
          (r.closed ? "제출이 마감되었습니다." : answer(r)),
      );
      break;
    case "취합 결과":
      body = results(r);
      break;
    case "학교 관리":
    case "총괄 관리":
      body = manage();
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
    go("계정 전환", "계정 전환", "link") +
    "<div class=desktop>" +
    E(D.me.name) +
    '</div></header><div class=lab>2026 · 가상 학교 전용　<button type=button data-k=copy class=link>연습 코드 복사</button></div><div class="row heading"><div><h1>' +
    (home ? E(D.me.name) + " 선생님, 안녕하세요" : page) +
    "</h1>" +
    (home
      ? "<p>" +
        new Date().toLocaleDateString("ko-KR") +
        (mock ? " · 체험판" : "") +
        "</p>"
      : "") +
    "</div><div class=actions>" +
    (home
      ? go("↑ 이수증 등록", "이수증 등록", "") +
        go("＋ 새 요청 만들기", "새 요청 만들기", "blue")
      : "") +
    "</div></div>" +
    body +
    '</main><div class="mobile dock">' +
    dock +
    "</div></section>";
  if ($("rosterPanel")) mountRoster();
  if ($("cert")) certificateSummary();
  if ($("board")) filterBoard();
  if ($("archiveList")) showArchive();
  if ($("details")) details();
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
function details() {
  const student = $("type").value === "학생 조사";
  const users = activeUsers().filter((u) => !student || u.room);
  const el = $("targets");
  el.innerHTML =
    "<h3>제출 대상" +
    (student ? " · 담임만" : "") +
    ' <span id="selected"></span></h3><button type="button" class="link">전체 선택</button> <button type="button" class="link">전체 해제</button>' +
    users
      .map(
        (u) =>
          '<label style="display:block;padding:6px"><input type="checkbox" checked name="target" value="' +
          E(u.id) +
          '"> ' +
          E([u.name, u.job, u.room].filter(Boolean).join(" · ")) +
          "</label>",
      )
      .join("");
  const update = () => {
    $("selected").textContent =
      el.querySelectorAll("input:checked").length + " / " + users.length + "명";
  };
  el.querySelectorAll("button").forEach(
    (b, i) =>
      (b.onclick = () => {
        el.querySelectorAll("input").forEach((x) => (x.checked = !i));
        update();
      }),
  );
  el.onchange = update;
  update();

  const t = $("type").value;
  $("details").innerHTML =
    t === "연수 조사"
      ? field("검색어 (쉼표 구분, 하나 이상 일치)", "keys") +
        field("이수 시작", "start", year + "-01-01", "date") +
        field("이수 종료", "end", year + "-12-31", "date") +
        (D.me.files ? "<input type=checkbox name=original>원본 요청" : "")
      : t === "파일 제출"
        ? "<p>연습용 평가계획 PDF로 제출을 시험합니다.</p>"
        : t === "학생 조사"
          ? "<p>질문은 최대 10개, 선택지는 질문마다 최대 25개까지 입력하세요.</p><div id=questions>" +
            questionForm() +
            "</div>" +
            action("＋ 질문 추가", "addQuestion")
          : field("선택지 (쉼표 구분)", "options");
}

function questionForm() {
  return (
    '<fieldset>질문<input name="question" required placeholder="예: 옷 사이즈">선택지 (쉼표 구분)<input name="choices" required placeholder="130, 140, 150">' +
    action("질문 삭제", "removeQuestion") +
    "</fieldset>"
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
  if (r.type === "연수 조사")
    return (
      "<p>검색어　" +
      E(r.keys.join(", ")) +
      "</p>" +
      r.hits.map((c) => item(E(c.title), "자료 일치")).join("") +
      go("이수증 등록", "이수증 등록", "blue wide cert-upload") +
      (r.hits.length
        ? ""
        : '<form id="submitAnswer"><input name="value" type="hidden" value="미이수">' +
          '<button type="submit" class="link incomplete-response">' +
          (r.answer ? "미이수로 응답함" : "미이수로 응답") +
          "</button></form>")
    );
  return form(
    "submitAnswer",
    r.type === "파일 제출"
      ? "<p>가상 평가계획 PDF를 제출합니다.</p>"
      : sel("value", r.options),
    r.answer ? "다시 제출" : "제출하기",
  );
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
      (r.type === "교직원 조사" ? r.options : [])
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

const labRoster = true;
let rosterKind = "staff";
function roster() {
  return card('<div id="rosterPanel"></div>');
}
function mountRoster() {
  const box = $("rosterPanel");
  if (!box || !D.admin) return;
  const student = rosterKind === "kids",
    pupils = D.kids.filter((x) => x.year === year);
  const list = student ? pupils : D.users;
  const headers = student
    ? ["학급", "번호", "이름"]
    : [
        "이름",
        "직종",
        "담당 학급",
        labRoster ? "초기 번호" : "전화번호 끝 4자리",
      ];
  const examples = student
    ? [
        ["2-1", "1", "예시학생4"],
        ["2-1", "2", "예시학생5"],
      ]
    : [
        ["가상교사3", "교원", "2-1", "1234"],
        ["가상교사4", "일반직", "", "1234"],
      ];
  const title = student ? "학생" : "교직원";
  const button = (key, label, style = "", id = "") =>
    '<button type="button" data-r="' +
    key +
    '" data-id="' +
    E(id) +
    '" class="' +
    style +
    '">' +
    label +
    "</button>";
  const input = (key, label, value = "", attrs = "") =>
    "<label>" +
    label +
    '<input id="ro-' +
    key +
    '" value="' +
    E(value) +
    '" ' +
    attrs +
    "></label>";
  box.innerHTML =
    row("<h3>명단 관리</h3>", "<small>" + year + "학년도</small>") +
    '<div class="ro-tabs">' +
    button("staff", "교직원 " + D.users.length + "명", student ? "" : "blue") +
    button("kids", "학생 " + pupils.length + "명", student ? "blue" : "") +
    "</div>" +
    '<div class="ro-tools">' +
    button("add", "+ 한 명 등록", "blue") +
    button("import", "일괄 등록") +
    button("export", "명단 엑셀 ↓") +
    "</div>" +
    '<div id="ro-editor" hidden></div><div class="ro-filters"><input id="ro-search" type=search placeholder="이름 검색" aria-label="이름 검색">' +
    sel(
      "ro-filter",
      [
        student ? "전체 학급" : "전체 직종",
        ...new Set(
          list
            .map((x) => (student ? x.room : x.job))
            .filter(Boolean)
            .sort((a, b) => a.localeCompare(b, "ko", { numeric: true })),
        ),
      ],
      'aria-label="명단 필터"',
    ) +
    '</div><div id="ro-summary" role="status"></div><div id="ro-list"></div>';
  const editor = $("ro-editor");
  const notice = labRoster
    ? student
      ? "예시학생1~60만 입력하세요. 학교당 최대 60명입니다."
      : "가상교사1~10만 등록할 수 있습니다. 초기 번호는 1234입니다. 담당 학급은 담임만 입력하세요."
    : "";
  function filtered() {
    const q = $("ro-search").value.trim(),
      filter = $("ro-filter");
    return list
      .filter(
        (x) =>
          x.name.includes(q) &&
          (!filter.selectedIndex ||
            filter.value === (student ? x.room : x.job)),
      )
      .sort((a, b) =>
        student
          ? a.room.localeCompare(b.room, "ko", { numeric: true }) ||
            Number(a.no) - Number(b.no)
          : a.name.localeCompare(b.name, "ko", { numeric: true }),
      );
  }
  function draw() {
    const rows = filtered();
    $("ro-summary").textContent =
      rows.length + "명 표시 · 전체 " + list.length + "명";
    $("ro-list").innerHTML =
      rows
        .map((x) =>
          item(
            "<b>" +
              E(x.name) +
              "</b><p>" +
              E(
                student
                  ? x.room + " · " + x.no + "번"
                  : [
                      x.job,
                      x.room,
                      x.suspended ? "사용 중지" : "",
                      x.role === "staff" ? "" : "관리자",
                    ]
                      .filter(Boolean)
                      .join(" · "),
              ) +
              "</p>",
            (student || x.role === "staff"
              ? button("edit", "수정", "link", x.id)
              : "") + (student ? button("remove", "삭제", "link", x.id) : ""),
          ),
        )
        .join("") || "<p>표시할 명단이 없습니다.</p>";
  }
  draw();
  function open(content) {
    editor.innerHTML =
      row(
        "<b>" + title + " " + content.heading + "</b>",
        button("cancel", "닫기", "link"),
      ) +
      "<p>" +
      E(notice) +
      "</p>" +
      content.body +
      '<div id="ro-error" role="alert"></div>';
    editor.hidden = false;
    editor.scrollIntoView({ block: "nearest" });
  }
  let target = null;
  function single(x) {
    target = x;
    const room = input(
      "room",
      student ? "학급" : "담당 학급 (선택)",
      x?.room,
      'placeholder="예시 2-1"',
    );
    const name = input(
      "name",
      "이름",
      x?.name,
      labRoster && x && !student ? "readonly" : "",
    );
    const jobs = [
      ...new Set([
        "교원",
        "일반직",
        "교육공무직",
        ...(labRoster ? [] : ["교사", "기타", x?.job].filter(Boolean)),
      ]),
    ];
    open({
      heading: x ? "수정" : "등록",
      body:
        (student
          ? room + input("no", "번호", x?.no, 'inputmode="numeric"') + name
          : name +
            "<label>직종" +
            sel("ro-job", jobs) +
            "</label>" +
            room +
            (x
              ? ""
              : input(
                  "last",
                  headers[3],
                  labRoster ? "1234" : "",
                  labRoster
                    ? "readonly"
                    : 'inputmode="numeric" maxlength="4" autocomplete="off"',
                ))) + button("save", x ? "변경 저장" : "등록", "blue wide"),
    });
    if (x && !student) $("ro-job").value = x.job;
    if (!x && labRoster) {
      const names = new Set(list.map((person) => person.name));
      const prefix = student ? "예시학생" : "가상교사";
      for (let i = 1; i <= (student ? 60 : 10); i++)
        if (!names.has(prefix + i)) {
          $("ro-name").value = prefix + i;
          break;
        }
    }
  }
  function bulk() {
    open({
      heading: "일괄 등록",
      body:
        '<p>첫 시트를 불러오거나 엑셀에서 복사한 행을 붙여넣으세요. 양식의 예시 행은 교체해 주세요.</p><div class="ro-tools">' +
        button("template", "엑셀 양식 ↓") +
        button("example", "예시 채우기") +
        '</div><input id="ro-file" type=file accept=".xlsx" aria-label="엑셀 파일 선택"><b>' +
        headers.join(" / ") +
        '</b><textarea id="ro-rows" aria-label="명단 붙여넣기" placeholder="탭으로 구분한 값을 붙여넣으세요"></textarea><div id="ro-preview"></div>' +
        button("commit", "확인 후 등록", "blue wide"),
    });
    preview();
  }
  function preview() {
    const lines = $("ro-rows")
      .value.split(/\r?\n/)
      .filter((x) => x.trim())
      .map((x) => x.split("\t"));
    if (lines[0]?.map((x) => x.trim()).join("|") === headers.join("|"))
      lines.shift();
    const checked = rosterRows_(D, rosterKind, year, lines, labRoster);
    const errors = checked.filter((x) => x.error).length;
    $("ro-preview").innerHTML =
      "<b>미리보기 · " +
      lines.length +
      "명 / 오류 " +
      errors +
      '건</b><div class="ro-scroll">' +
      checked
        .map(
          ({ row, error }, i) =>
            '<p class="' +
            (error ? "ro-bad" : "") +
            '">' +
            (i + 1) +
            "행　" +
            E(row.slice(0, 3).join(" · ")) +
            (error ? " — " + E(error) : "") +
            "</p>",
        )
        .join("") +
      "</div>";
    $("ro-error").textContent = errors
      ? "오류가 있는 행을 수정하면 등록할 수 있습니다."
      : "";
    editor.querySelector("[data-r=commit]").disabled =
      !!errors || !lines.length;
    return errors ? [] : checked.map((x) => x.row);
  }
  async function workbook(template) {
    const book = new ExcelJS.Workbook(),
      sheet = book.addWorksheet(title);
    const fields =
      template || student ? headers : [...headers.slice(0, 3), "상태"];
    const data = template
      ? examples
      : filtered().map((x) =>
          student
            ? [x.room, x.no, x.name]
            : [x.name, x.job, x.room, x.suspended ? "사용 중지" : "활성"],
        );
    sheet.addRows([fields, ...data]);
    sheet.columns.forEach((c) => {
      c.width = 23;
      c.numFmt = "@";
    });
    sheet.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
    sheet.getRow(1).eachCell(
      (c) =>
        (c.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FF245EEA" },
        }),
    );
    sheet.views = [{ state: "frozen", ySplit: 1 }];
    download(
      new Blob([await book.xlsx.writeBuffer()]),
      D.school +
        "_" +
        year +
        "_" +
        title +
        (template ? "_양식" : "_명단") +
        ".xlsx",
    );
  }
  async function importSheet(file) {
    if (!file) return;
    const area = $("ro-rows");
    area.value = "";
    preview();
    if (!/\.xlsx$/i.test(file.name) || file.size > 5000000)
      throw Error("5MB 이하의 xlsx 파일을 선택하세요.");
    const book = new ExcelJS.Workbook();
    await book.xlsx.load(await file.arrayBuffer());
    const sheet = book.worksheets[0],
      lines = [];
    if (!sheet || sheet.rowCount > 5001 || sheet.columnCount > 30)
      throw Error("첫 시트의 범위를 확인하세요.");
    sheet.eachRow((r) => {
      const values = Array.from(
        { length: Math.max(headers.length, r.cellCount) },
        (_, i) => {
          const c = r.getCell(i + 1);
          if (
            c.formula ||
            c.type === ExcelJS.ValueType.Formula ||
            c.value instanceof Date ||
            /[\t\r\n]/.test(c.text)
          )
            throw Error(
              r.number + "행 · 수식, 날짜, 줄바꿈 대신 텍스트를 입력하세요.",
            );
          return !student &&
            i === 3 &&
            typeof c.value === "number" &&
            /^\d{1,4}$/.test(c.text)
            ? c.text.padStart(4, "0")
            : c.text;
        },
      );
      while (values.length > headers.length && !values.at(-1)) values.pop();
      lines.push(values.join("\t"));
    });
    if (area.isConnected) {
      area.value = lines.join("\n");
      preview();
    }
  }
  function fail(e) {
    if (
      box.isConnected &&
      $("ro-error") &&
      !editor.hidden &&
      !String(e).includes("다시 로그인")
    )
      $("ro-error").textContent = e.message || "입력 내용을 확인하세요.";
    else err(e);
  }
  box.oninput = (e) => {
    if (e.target.id === "ro-search") draw();
    if (e.target.id === "ro-rows") preview();
  };
  box.onchange = (e) => {
    if (e.target.id === "ro-filter") draw();
    if (e.target.id === "ro-file") {
      const file = e.target.files[0];
      if (!file) return;
      e.target.value = "";
      editor.inert = true;
      importSheet(file)
        .catch(fail)
        .finally(() => {
          editor.inert = false;
        });
    }
  };
  async function run(key, id) {
    if (key === "staff" || key === "kids") {
      rosterKind = key;
      return mountRoster();
    }
    if (key === "cancel") {
      editor.hidden = true;
      editor.innerHTML = "";
      return;
    }
    if (key === "import") return bulk();
    if (key === "template" || key === "export")
      return workbook(key === "template");
    if (key === "example") {
      $("ro-rows").value = examples.map((r) => r.join("\t")).join("\n");
      return preview();
    }
    const x = list.find((x) => x.id === id);
    if (key === "add" || key === "edit") return single(x);
    if (key === "remove") {
      if (!confirm(x.name + " 학생을 삭제할까요?")) return;
      await api("roster", { target: "student", id, remove: true });
    } else if (key === "commit") {
      const rows = preview();
      if (
        !rows.length ||
        !confirm(title + " " + rows.length + "명을 등록할까요?")
      )
        return;
      await api(rosterKind, { year, rows });
    } else if (key === "save") {
      const val = (id) => $("ro-" + id).value.trim();
      const row = student
        ? [val("room"), val("no"), val("name")]
        : [
            val("name"),
            val("job"),
            val("room"),
            ...(target ? [] : [val("last")]),
          ];
      const [check] = rosterRows_(
        D,
        rosterKind,
        year,
        [row],
        labRoster,
        target?.id,
      );
      if (check.error) throw Error(check.error);
      if (target)
        await api("roster", {
          target: student ? "student" : "staff",
          id: target.id,
          name: val("name"),
          room: val("room"),
          ...(student ? { no: val("no") } : { job: val("job") }),
        });
      else await api(rosterKind, { year, rows: [check.row] });
    } else return;
    await refresh();
    $("ro-summary").textContent = "저장 완료 · " + $("ro-summary").textContent;
  }
  box.onclick = (e) => {
    const b = e.target.closest("[data-r]");
    if (b && !busy) run(b.dataset.r, b.dataset.id).catch(fail);
  };
}
function manage() {
  if (page === "총괄 관리" && D.root) {
    const remaining = ["가상다온초", "가상라온초", "가상마루초"].filter(
      (name) => !D.schools.some((s) => s.name === name),
    );
    return (
      card(
        "<h3>등록 학교 " +
          D.schools.length +
          " / 5개교</h3><p>학교별 계정 수와 운영 상태만 표시합니다. 이용을 중지해도 자료는 유지됩니다.</p>" +
          D.schools
            .map((s) =>
              item(
                "<b>" +
                  E(s.name) +
                  "</b><p>계정 " +
                  s.count +
                  "명 · " +
                  (s.disabled ? "이용 중지" : "운영 중") +
                  "</p>",
                s.name === D.school
                  ? "현재 학교"
                  : action(
                      s.disabled ? "이용 재개" : "이용 중지",
                      "toggleSchool",
                      s.name,
                    ),
              ),
            )
            .join(""),
      ) +
      (remaining.length
        ? card(
            form(
              "school",
              "<h3>가상 학교 추가</h3>" +
                sel("name", remaining, 'aria-label="추가할 학교"') +
                "<p>새 학교에는 가상관리자 계정만 생성됩니다. 초기 번호는 1234입니다.</p>",
              "학교 추가",
            ),
          )
        : card("최대 5개교가 등록되었습니다."))
    );
  }
  return (
    card(
      row(
        "<h3>법정꾸러미 현황</h3>",
        action(
          D.open ? "교내 공개 중 · 숨기기" : "비공개 중 · 공개하기",
          "visibility",
        ),
      ) + "<p>개인 기록과 요청 결과에는 영향이 없습니다.</p>",
    ) +
    roster() +
    card(
      "<h3>계정 및 이수증 원본 권한</h3>" +
        D.users
          .map((u) =>
            item(
              E(u.name) +
                "<p>" +
                { root: "총괄 관리자", admin: "학교 관리자", staff: "교직원" }[
                  u.role
                ] +
                (u.suspended
                  ? " · 사용 중지"
                  : u.files
                    ? " · 원본 요청 가능"
                    : " · 원본 요청 불가") +
                "</p>",
              (u.role === "staff"
                ? action(
                    u.suspended ? "계정 복구" : "계정 중지",
                    "suspend",
                    u.id,
                  )
                : "") +
                (u.id !== D.me.id && u.role !== "root"
                  ? action("암호 초기화", "reset", u.id)
                  : "") +
                (u.suspended
                  ? ""
                  : action(
                      u.files ? "권한 해제" : "권한 부여",
                      "permission",
                      u.id,
                    )),
            ),
          )
          .join(""),
    )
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
  download(
    new Blob([await book.xlsx.writeBuffer()]),
    (r ? archiveName(r) : page) + ".xlsx",
  );
}
async function loadFile(f) {
  if (!f?.size || f.size > 10000000) throw Error("10MB 이하 파일을 선택하세요");
  return {
    name: f.name,
    data: await new Promise((ok, no) => {
      const reader = new FileReader();
      reader.onload = () => ok(reader.result.split(",")[1]);
      reader.onerror = no;
      reader.readAsDataURL(f);
    }),
  };
}
// Recover visual lines instead of relying on the PDF's internal object order.
function certificateLines(items) {
  const lines = [];
  for (const item of items
    .filter((i) => i.str?.trim())
    .sort((a, b) => b.transform[5] - a.transform[5])) {
    const y = item.transform[5];
    let line = lines.at(-1);
    if (!line || Math.abs(line.y - y) > 3) {
      line = { y, parts: [] };
      lines.push(line);
    }
    line.parts.push(item);
  }
  return lines.map(({ parts }) =>
    parts
      .sort((a, b) => a.transform[4] - b.transform[4])
      .map((i, n, row) => {
        const prev = row[n - 1];
        const gap = prev ? i.transform[4] - prev.transform[4] - prev.width : 0;
        return (gap > i.height * 0.14 ? " " : "") + i.str;
      })
      .join("")
      .normalize("NFKC")
      .trim(),
  );
}
function certificateFields(lines) {
  const text = lines.join("\n");
  const compact = text.replace(/\s/g, "");
  const label =
    /^(?:연\s*수\s*과\s*정\s*명|과\s*정\s*명|연\s*수\s*명|교\s*육\s*명)\s*[:：]?\s*/;
  const first = lines.findIndex((l) => label.test(l));
  let title = "";
  if (first >= 0) {
    title = lines[first].replace(label, "");
    for (const next of lines.slice(first + 1, first + 4)) {
      if (
        /[:：]|^(?:성명|소속|직급|연수기간|생년월일|근무기관|이수일|이수시간|직위|교육기간|위와)/.test(
          next.replace(/\s/g, ""),
        )
      )
        break;
      if (title && !/^(?:[A-ZⅠⅡ]+\s*[,·]|\(통합\)|꾸러미|과정)/.test(next))
        break;
      title += " " + next;
    }
  }
  title = title.trim().replace(/\s+/g, " ");
  const d =
    compact.match(
      /(?:이수일자?|수료일자?|종료일자?)[:：]?(20\d\d)[.년/-](\d{1,2})[.월/-](\d{1,2})/,
    ) ||
    compact.match(
      /(?:이수일자?|수료일자?|종료일자?|[~∼～–])[:：]?(20\d\d)[.년/-](\d{1,2})[.월/-](\d{1,2})/,
    );
  const date = d
    ? [d[1], d[2].padStart(2, "0"), d[3].padStart(2, "0")].join("-")
    : "";
  const hours =
    compact.match(
      /(?:이수|교육|연수)시간[:：]?(\d+(?:\.\d+)?시간(?:\d+분)?|\d+분)/,
    )?.[1] || "";
  const bundle = /법정(?:의무)?(?:연수)?꾸러미/.test(title.replace(/\s/g, ""));
  // The left-column label may sit halfway down the wrapped list.
  const start = lines.findIndex((l) =>
    /^(?:이수|교육|연수)시간/.test(l.replace(/\s/g, "")),
  );
  const marker =
    /법\s*정\s*의\s*무\s*연\s*수\s*차(?:\s*시)?|세\s*부\s*연\s*수(?:\s*내\s*역)?|세\s*부\s*과\s*정/;
  let tags = [];
  if (start >= 0) {
    const tail = lines
      .slice(start + 1)
      .join("\n")
      .split(/위\s*와|연습용 문서|이수하였|발급일|담당자|\d{4}\s*년/)[0];
    if (marker.test(tail)) {
      const raw = tail
        .replace(marker, "")
        .replace(/^[\s:：]+/, "")
        .split("\n")
        .map((x) => x.trim())
        .join("");
      tags = [...new Set(split(raw))];
    }
  }
  const periods = /법정의무연수차|세부연수차시/.test(compact);
  return { title, date, hours, tags, bundle, periods };
}
async function parsePDF(f, status) {
  const lib = await import("../vendor/pdf.min.mjs");
  lib.GlobalWorkerOptions.workerSrc = "../vendor/pdf.worker.min.mjs";
  const task = lib.getDocument({
    data: await f.arrayBuffer(),
    isEvalSupported: false,
  });
  try {
    const doc = await task.promise;
    let best,
      score = 0;
    for (let n = 1; n <= Math.min(doc.numPages, 5); n++) {
      const page = await doc.getPage(n);
      const fields = certificateFields(
        certificateLines((await page.getTextContent()).items),
      );
      const rank =
        Number(!!fields.title) * 3 +
        Number(!!fields.hours) * 2 +
        Number(!!fields.date);
      if (rank > score) {
        best = fields;
        score = rank;
      }
      if (score === 6) break;
    }
    if (score === 6) return best;
    try {
      const scan = await scanCertificate(null, await doc.getPage(1), status);
      if (!best || !scan) return scan || best;
      if (!scan.title || !scan.date || !scan.hours)
        return best.title ? best : scan;
      return scan;
    } catch (e) {
      if (best) return best;
      throw e;
    }
  } finally {
    await task.destroy();
  }
}
function certificateForm() {
  return form(
    "cert",
    '<div class="cert-intro"><b>이수증 파일 선택</b><p>PDF·사진·스캔본을 이 기기에서 분석합니다. 글자가 선명하고 정면으로 찍힌 사진을 선택하세요. 스캔 PDF는 첫 장을 인식합니다.</p></div>' +
      field(
        "",
        "upload",
        "",
        "file",
        'required aria-label="이수증 파일" accept=".pdf,application/pdf,image/*"',
      ) +
      '<p id="status" role="status">10MB 이하 · 원본 기본 비공개</p>' +
      field("과정명", "title") +
      '<div class="cert-pair"><div>' +
      field("이수일", "date", "", "date") +
      "</div><div>" +
      field(
        "이수시간",
        "hours",
        "",
        "text",
        'required placeholder="예시 25시간 30분"',
      ) +
      "</div></div>" +
      '<label class="bundle-choice"><input type=checkbox name=bundle id=bundle> 법정꾸러미</label>' +
      '<div>세부 연수 <span id="tagCount"></span></div><textarea name=tags id=tags aria-label="세부 연수" placeholder="쉼표로 구분해 입력하세요"></textarea><div id="detailPreview"></div><p id="certDuplicate" role="alert"></p><p id="destination"></p>',
    "확인 후 등록",
  );
}
function certificateSummary() {
  showStorage();
  $("tagCount").textContent = split($("tags").value).length + "개";
}
async function inspectCertificate(input) {
  const form = input.form,
    f = input.files[0];
  const status = $("status");
  for (const k of ["title", "tags", "date", "hours"]) $(k).value = "";
  $("bundle").checked = false;
  form.dataset.digest = "";
  form.dataset.periods = "false";
  certificateSummary();
  if (!f) {
    status.textContent = "파일을 선택하세요.";
    return;
  }
  if (!f.size || f.size > 10000000) {
    input.value = "";
    status.textContent = "10MB 이하의 빈 파일이 아닌 자료를 선택하세요.";
    return;
  }
  const pdf = /\.pdf$/i.test(f.name) || f.type === "application/pdf";
  if (!pdf && !f.type.startsWith("image/")) {
    input.value = "";
    status.textContent = "PDF 또는 사진을 선택하세요.";
    return;
  }
  status.textContent = "이수증을 분석하고 있습니다…";
  const buttons = form.querySelectorAll("input,textarea,button");
  buttons.forEach((x) => (x.disabled = true));
  try {
    const digest = await crypto.subtle.digest("SHA-256", await f.arrayBuffer());
    form.dataset.digest = btoa(String.fromCharCode(...new Uint8Array(digest)));
    const fields = pdf
      ? await parsePDF(f, status)
      : await scanCertificate(f, null, status);
    if (!form.isConnected) return;
    if (fields) {
      for (const k of ["title", "hours", "date"]) $(k).value = fields[k];
      form.dataset.periods = String(fields.periods);
      $("tags").value = fields.tags.join(", ");
      $("bundle").checked = fields.bundle;
    }
    status.textContent = fields?.ocr
      ? !fields.title || !fields.hours || !$("date").value
        ? "일부 정보를 읽지 못했습니다. 선명한 사진을 선택하거나 직접 입력하세요."
        : "사진·스캔 문자 인식 완료 · 원본과 비교해 오탈자와 누락된 항목을 수정하세요."
      : fields?.title && fields.date && fields.hours
        ? "분석 완료 · 내용을 확인하고 필요하면 수정하세요."
        : "읽지 못한 항목을 직접 입력하세요.";
  } catch {
    status.textContent =
      "자동 분석이 어렵습니다. 파일과 이수 정보를 직접 확인하세요.";
  } finally {
    buttons.forEach((x) => (x.disabled = false));
    if (form.isConnected) certificateSummary();
  }
}
async function refresh() {
  D = await api("view");
  render();
}
async function click(k, v) {
  const fromArchive = ["archiveExcel", "archiveZip", "pendingExcel"].includes(
    k,
  );
  const r = D?.requests.find((x) =>
    fromArchive ? sent(x) && x.id === v : x.id === rid,
  );
  if (fromArchive) {
    if (!r) return;
    if (k === "pendingExcel") return pendingExcel(r);
    if (k === "archiveExcel") return excel(r);
    k = "zip";
  }
  if (k === "space") {
    if (
      $("code").value &&
      !confirm("새 공간을 만들기 전에 이전 코드를 따로 보관하세요. 계속할까요?")
    )
      return;
    const code = await api("create");
    sessionStorage.labCode = code;
    $("code").value = code;
    $("pass").focus();
    alert(
      "공간이 생성되었습니다. 다른 기기에서 사용하려면 코드를 복사해 보관하세요.",
    );
    return;
  }
  if (k === "copy") {
    const code = $("code")?.value.trim() || sessionStorage.labCode;
    if (!code) return alert("먼저 공간을 만드세요.");
    try {
      await navigator.clipboard.writeText(code);
      alert("연습 코드를 복사했습니다. 다른 사람에게 공유하지 마세요.");
    } catch {
      prompt("연습 코드를 복사하세요.", code);
    }
    return;
  }
  if (k === "go" && v === "로그아웃") {
    if (
      !confirm(
        "로그아웃하면 이 탭에서 연습 코드가 지워집니다. 코드를 따로 보관하셨나요?",
      )
    )
      return;
    sessionStorage.removeItem("labCode");
  }
  if (k === "go" && ["계정 전환", "로그아웃"].includes(v)) {
    await api("logout");
    sessionStorage.removeItem("moaLab");
    token = "";
    temporaryCerts.length = 0;
    D = null;
    return login();
  }
  if (k === "sample") return chooseSample(v);
  if (k === "localFile") {
    const f = temporaryCerts[v].file;
    return download(f, f.name);
  }
  if (k === "addQuestion")
    return $("questions").insertAdjacentHTML("beforeend", questionForm());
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
  if (k === "reset") {
    if (confirm("연습용 초기 번호 1234로 재설정할까요?")) {
      await api("reset", { id: v });
      alert("초기화했습니다.");
    }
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
        new Blob([
          Uint8Array.from(atob(await api("download", { id: v })), (c) =>
            c.charCodeAt(0),
          ),
        ]),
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
    return download(
      await z.generateAsync({ type: "blob" }),
      archiveName(r) + "_제출자료.zip",
    );
  }
  if (k === "go") page = v;
  else if (["answer", "result"].includes(k)) {
    rid = v;
    page = k === "answer" ? "자료 제출" : "취합 결과";
  } else if (
    confirm(
      k === "toggleSchool"
        ? v +
            (D.schools.find((s) => s.name === v).disabled
              ? " 이용을 재개할까요?"
              : " 이용을 중지할까요? 모든 계정은 다시 로그인해야 합니다.")
        : k === "permission"
          ? D.users.find((u) => u.id === v).name +
            " 계정의 이수증 원본 요청 권한을 변경할까요?"
          : k === "suspend"
            ? "계정 상태를 변경할까요? 중지하면 로그인과 원본 권한이 해제되며 기록은 유지됩니다."
            : k === "toggleRequest"
              ? "제출 가능 상태를 변경할까요? 기존 응답은 유지됩니다."
              : "변경하시겠습니까?",
    )
  )
    await api(k, { id: v, name: v });
  await refresh();
  window.scrollTo(0, 0);
}
async function submit(f) {
  const data = new FormData(f),
    p = Object.fromEntries(data),
    a = f.id;
  if (a === "firstPassword" || a === "changePassword") {
    if (p.next !== p.repeat) throw Error("비밀번호가 일치하지 않습니다.");
    if (
      Array.from(p.next).length < 8 ||
      new TextEncoder().encode(p.next).length > 72
    )
      throw Error("새 비밀번호는 8자 이상 72바이트 이하로 입력하세요.");
    delete p.repeat;
    if (a === "changePassword") {
      await api(a, p);
      sessionStorage.removeItem("moaLab");
      token = "";
      temporaryCerts.length = 0;
      D = null;
      alert("변경한 비밀번호로 다시 로그인하세요.");
      return login();
    }
  }
  if (a === "login" || a === "firstPassword") {
    if (a === "login") p.code = p.code.trim();
    const result = await api(
      "login",
      a === "login" ? p : { ...pendingLogin, next: p.next },
    );
    if (a === "login") sessionStorage.labCode = p.code;
    if (result?.needsPassword) {
      pendingLogin = p;
      f.outerHTML = form(
        "firstPassword",
        "<h1>새 비밀번호 설정</h1><p>첫 로그인입니다. 다음부터 사용할 비밀번호를 정하세요.</p>" +
          passwordFields(),
        "저장하고 로그인",
      );
      $("next").focus();
      return;
    }
    pendingLogin = null;
    token = result;
    sessionStorage.moaLab = token;
    page = "홈";
  } else if (a === "cert") {
    const remote = await registerLab(p);
    page = "내 연수 이력";
    if (!remote) {
      render();
      window.scrollTo(0, 0);
      return;
    }
  } else if (a === "school") {
    if (!D.root || !confirm(p.name + "를 추가할까요?")) return;
    await api("school", { name: p.name });
  } else if (a === "create") {
    if (p.type === "학생 조사") {
      const choices = data.getAll("choices");
      p.questions = data.getAll("question").map((label, i) => ({
        label: label.trim(),
        choices: split(choices[i]),
      }));
      p.options = choices[0];
    }
    Object.assign(p, {
      targets: data.getAll("target"),
      year,
      keys: split(p.keys || ""),
      options: split(p.options || ""),
      original: !!p.original,
      start: p.start || "",
      end: p.end || "",
    });
    if (
      p.type === "연수 조사" &&
      !confirm(
        "기등록 자료 일치 " +
          (await api("preview", p)) +
          "명입니다. 요청을 생성할까요?",
      )
    )
      return;
    await api("new", p);
    page = "보낸 요청";
  } else if (a === "submitAnswer") {
    await api("answer", {
      id: rid,
      value: p.value || "",
      file: p.upload ? await loadFile(p.upload) : null,
    });
    page = "받은 요청";
  } else {
    if (p.rows)
      p.rows = p.rows
        .trim()
        .split(/\r?\n/)
        .map((x) => x.split("\t").map((v) => v.trim()));
    await api(a, { ...p, year });
    if (["staff", "school"].includes(a))
      alert("등록 완료. 첫 로그인에는 전화번호 끝 4자리를 사용하세요.");
  }
  await refresh();
  window.scrollTo(0, 0);
}
app.onclick = (e) => {
  const el = e.target.closest("[data-k]");
  if (el?.dataset.k === "removeQuestion") {
    if ($("questions").children.length > 1) el.closest("fieldset").remove();
    return;
  }
  if (el && !busy) click(el.dataset.k, el.dataset.v).catch(err);
};
app.onsubmit = (e) => {
  e.preventDefault();
  if (!busy) submit(e.target).catch(err);
};
app.oninput = (e) => {
  if (["archiveSearch", "archiveType", "pendingOnly"].includes(e.target.id))
    showArchive();
  if (e.target.form?.id === "cert") certificateSummary();
  if (e.target.id === "search") filterBoard();
};
app.onchange = async (e) => {
  const x = e.target;
  try {
    if (["grade", "roomFilter"].includes(x.id)) {
      const r = D?.requests.find((y) => y.id === rid);
      if (x.id === "grade") {
        $("roomFilter").selectedIndex = 0;
        for (const opt of [...$("roomFilter").options].slice(1))
          opt.hidden =
            !!x.selectedIndex && grade(opt.value) + "학년" !== x.value;
      }
      $("stats").innerHTML = studentReport(r);
    }
    if (x.id === "type") details();
    if (x.id === "year") {
      year = x.value;
      page = "홈";
      await refresh();
    }
    if (x.id === "job") filterBoard();
    if (x.id === "upload" && $("status")) await inspectCertificate(x);
    if (x.dataset.kid && x.selectedIndex) {
      const r = D?.requests.find((y) => y.id === rid);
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

function archive() {
  return (
    card(
      '<h3>자료 검색</h3><input id="archiveSearch" type="search" aria-label="자료 검색" placeholder="업무명, 연수명, 제출자 또는 학급 검색">' +
        '<div class="filters">' +
        sel(
          "archiveType",
          [
            "전체 자료",
            "내 이수증",
            "내 제출 파일",
            "연수 조사",
            "파일 제출",
            "교직원 조사",
            "학생 조사",
          ],
          'aria-label="자료 유형"',
        ) +
        '<label><input type="checkbox" id="pendingOnly"> 미제출이 있는 요청만</label></div>',
    ) + '<div id="archiveList"></div>'
  );
}
function showArchive() {
  const term = $("archiveSearch").value.trim().toLowerCase(),
    type = $("archiveType").value,
    pending = $("pendingOnly").checked;
  const match = (kind, ...fields) =>
    (type === "전체 자료" || type === kind) &&
    fields.join(" ").toLowerCase().includes(term);
  const mine = pending
    ? []
    : [
        ...D.own
          .filter(
            (c) =>
              c.date.startsWith(year) &&
              match("내 이수증", c.title, c.tags.join(" "), c.file.name),
          )
          .map((c) =>
            item(
              E(c.title) +
                "<p>" +
                E(c.date + " · " + c.hours + " · " + c.tags.join(", ")) +
                "</p>",
              action("원본 ↓", "file", c.file.id),
            ),
          ),
        ...requests()
          .filter(
            (r) =>
              r.answer?.id && match("내 제출 파일", r.title, r.answer.name),
          )
          .map((r) =>
            item(E(r.title), action("제출 파일 ↓", "file", r.answer.id)),
          ),
      ];
  const list = requests()
    .filter(sent)
    .filter(
      (r) =>
        match(
          r.type,
          r.title,
          ...r.rows.map((x) => [x.name, x.room, x.student, x.value].join(" ")),
        ) &&
        (!pending || r.rows.some((x) => !x.value)),
    );
  $("archiveList").innerHTML =
    (list.length
      ? card(
          "<h3>내가 요청한 자료 · " +
            list.length +
            "건</h3>" +
            list
              .map((r) => {
                const missing = r.rows.filter((x) => !x.value),
                  files = r.rows.reduce(
                    (n, x) => n + (x.files?.length || 0),
                    0,
                  );
                return (
                  '<div class="item"><p>' +
                  E(
                    r.type +
                      " · " +
                      r.due +
                      " · " +
                      (r.closed ? "마감" : "접수 중"),
                  ) +
                  "</p><b>" +
                  E(r.title) +
                  "</b><p>응답 " +
                  (r.rows.length - missing.length) +
                  " / " +
                  r.rows.length +
                  "건</p>" +
                  (missing.length
                    ? "<details><summary>미제출 " +
                      missing.length +
                      "명 보기</summary>" +
                      missing
                        .map(
                          (x) =>
                            "<p>" +
                            E(
                              [
                                x.room,
                                x.student ? x.no + "번 " + x.student : "",
                                x.name,
                                x.values?.some(Boolean) ? "일부 응답" : "",
                              ]
                                .filter(Boolean)
                                .join(" · "),
                            ) +
                            "</p>",
                        )
                        .join("") +
                      action("미제출 명단 엑셀 ↓", "pendingExcel", r.id) +
                      "</details>"
                    : r.rows.length
                      ? "<p>모두 응답했습니다.</p>"
                      : "<p>대상자가 없습니다.</p>") +
                  '<div style="display:flex;flex-wrap:wrap;gap:12px;margin-top:12px">' +
                  action("결과 보기 ›", "result", r.id) +
                  action("전체 엑셀 ↓", "archiveExcel", r.id) +
                  (files
                    ? action("파일 " + files + "개 ZIP ↓", "archiveZip", r.id)
                    : "") +
                  "</div></div>"
                );
              })
              .join(""),
        )
      : "") +
    (mine.length
      ? card("<h3>내 파일 · " + mine.length + "건</h3>" + mine.join(""))
      : "") +
    (!list.length && !mine.length ? card("조건에 맞는 자료가 없습니다.") : "");
}
async function pendingExcel(r) {
  const b = new ExcelJS.Workbook(),
    s = b.addWorksheet("미제출");
  s.addRow([
    "요청명",
    "마감일",
    "담당자",
    "학급",
    "번호",
    "학생",
    "미응답 문항",
  ]);
  for (const x of r.rows.filter((x) => !x.value))
    s.addRow([
      r.title,
      r.due,
      x.name,
      x.room,
      x.no,
      x.student,
      x.values
        ? questions_(r)
            .filter((q, i) => !x.values[i])
            .map((q) => q.label)
            .join(", ")
        : "",
    ]);
  s.columns.forEach((c) => (c.width = 22));
  download(
    new Blob([await b.xlsx.writeBuffer()]),
    archiveName(r) + "_미제출.xlsx",
  );
}
function archiveName(r) {
  return r.title.replace(/[\\/:*?"<>|]/g, "_");
}
// Run OCR in a same-origin worker, without sending document bytes to any service.
async function scanCertificate(file, page, status) {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d", { alpha: false });
  const fit = (w, h) =>
    Math.min(2600 / Math.max(w, h), Math.sqrt(5000000 / (w * h)));
  if (page) {
    const base = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale: fit(base.width, base.height) });
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    await page.render({ canvasContext: context, viewport }).promise;
  } else {
    const bitmap = await createImageBitmap(file, {
      imageOrientation: "from-image",
    });
    try {
      const scale = Math.min(2, fit(bitmap.width, bitmap.height));
      canvas.width = Math.round(bitmap.width * scale);
      canvas.height = Math.round(bitmap.height * scale);
      context.fillStyle = "white";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    } finally {
      bitmap.close();
    }
  }
  status.textContent = "한글 인식 준비 중 · 처음에는 인식 도구를 내려받습니다.";
  const { default: engine } = await import("./ocr/tesseract.esm.min.js");
  const path = new URL("./ocr/", document.baseURI).href;
  let worker,
    timer,
    cancelled = false;
  const read = async () => {
    worker = await engine.createWorker("kor", 1, {
      workerPath: path + "worker.min.js",
      workerBlobURL: false,
      corePath: path,
      langPath: path.slice(0, -1),
      logger: (m) => {
        if (m.status === "recognizing text")
          status.textContent =
            "한글 인식 중 · " + Math.round(m.progress * 100) + "%";
      },
    });
    if (cancelled || !status.isConnected) {
      await worker.terminate();
      return;
    }
    await worker.setParameters({
      tessedit_pageseg_mode: "6",
      user_defined_dpi: "220",
    });
    const { data } = await worker.recognize(canvas, { rotateAuto: true });
    const lines = data.text
      .normalize("NFKC")
      .split(/\n/)
      .map((s) =>
        s
          .trim()
          .replace(/^과[\s_、]*[정점]\s*명\s*[:：]+/, "과정명:")
          .replace(/^이\s*수\s*시\s*[간잔]\s*[:：]+/, "이수시간:")
          .replace(/[~∼～–]\s*(20\d\d)/, "~$1"),
      )
      .filter(Boolean);
    const fields = certificateFields(lines);
    const hours = lines.find((l) => /^이수시간:/.test(l))?.replace(/\s/g, "");
    const units = hours?.match(/:(\d+)시간[^()]*\((\d+)[가-힣]\)/);
    if (units && Math.floor(+units[2] / 60) === +units[1]) {
      const mins = +units[2] % 60;
      fields.hours = units[1] + "시간" + (mins ? mins + "분" : "");
    }
    // The Gyeongnam A4 template prints two small lines to the right of the label.
    const compact = lines.join("").replace(/\s/g, "");
    if (
      /경남교연/.test(compact) &&
      /[꾸고규]러미/.test(fields.title.replace(/\s/g, ""))
    ) {
      fields.bundle = true;
      fields.title = fields.title
        .replace("(교윗)", "(교원)")
        .replace(/[멈법]정의.연[수숙]\s*[꾸고규]러미/, "법정의무연수 꾸러미");
      if (Math.abs(canvas.width / canvas.height - 0.707) < 0.035) {
        status.textContent = "세부 연수를 확대해 읽는 중입니다.";
        const c = document.createElement("canvas");
        c.width = 3200;
        c.height = 290;
        c.getContext("2d").drawImage(
          canvas,
          canvas.width * 0.337,
          canvas.height * 0.634,
          canvas.width * 0.6,
          canvas.height * 0.038,
          0,
          0,
          3200,
          290,
        );
        const res = await worker.recognize(c);
        const tags = split(res.data.text.trim().replace(/\s*\n\s*/g, ""));
        if (tags.length >= 4 && tags.every((t) => t.length < 45)) {
          fields.tags = tags;
          fields.periods = true;
        }
      }
    }
    return { ...fields, ocr: true };
  };
  try {
    return await Promise.race([
      read(),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(Error("OCR timeout")), 90000);
      }),
    ]);
  } finally {
    cancelled = true;
    clearTimeout(timer);
    canvas.width = canvas.height = 0;
    if (worker) await worker.terminate();
  }
}
