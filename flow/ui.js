(() => {
  const survey = "설문 조사",
    normal = "일반 파일",
    training = "연수 이수증";
  const qs = (sel, el = app) => el.querySelector(sel),
    all = (sel, el = app) => Array.from(el.querySelectorAll(sel));
  const val = (sel, el) => qs(sel, el)?.value || "",
    uniq = (xs) => Array.from(new Set(xs));
  const label = (t, control) => "<label>" + E(t) + control + "</label>";
  const input = (title, id, value = "", type = "text", more = "") =>
    label(
      title,
      '<input type="' +
        type +
        '" id="' +
        id +
        '" value="' +
        E(value) +
        '" ' +
        more +
        ">",
    );
  const options = (items, current) =>
    items
      .map(
        (v) =>
          "<option " +
          (v === current ? "selected" : "") +
          ">" +
          E(v) +
          "</option>",
      )
      .join("");
  const pick = (id, items, current) =>
    '<select id="' + id + '">' + options(items, current) + "</select>";
  const tick = (name, value, title, on = false, kind = "checkbox") =>
    '<label class="fx-choice"><input type="' +
    kind +
    '" name="' +
    name +
    '" value="' +
    E(value) +
    '" ' +
    (on ? "checked" : "") +
    ">" +
    E(title) +
    "</label>";
  const radios = (name, items, current) =>
    '<div class="fx-radios">' +
    items.map((x) => tick(name, x, x, x === current, "radio")).join("") +
    "</div>";
  const btn = (t, k, id = "", style = "") =>
    '<button type="button" class="' +
    style +
    '" data-fx="' +
    k +
    '" data-id="' +
    E(id) +
    '">' +
    E(t) +
    "</button>";
  const tools = (...parts) =>
    '<div class="fx-tools">' + parts.join("") + "</div>";
  const panel = (x) => '<article class="fx">' + x + "</article>";
  const wrap = (id, x) => '<div class="fx" id="' + id + '">' + x + "</div>";
  const checked = (name, el) =>
    all('input[name="' + name + '"]:checked', el).map((x) => x.value);
  const one = (name) => checked(name)[0];
  const member = (id) => D.users.find((x) => x.id === id)?.name || "";
  const requestsNow = () => D.flow.mine.filter((r) => r.year === year);
  const get = (id) => D.flow.mine.find((r) => r.id === id);
  const pending = (x) => x.state === "미응답";
  const incomplete = (r) => r.own.some(pending);
  const status = (r) => (flowClosed_(r) ? "마감" : "진행 중");
  const safeName = (s) =>
    s.replace(/[\\/:*?"<>|\x00-\x1f]/g, "_").slice(0, 130);
  const files = (arr, r) =>
    arr.map((f) => btn("↓ " + f.name, "file", f.id, "link")).join(" ");
  const criteriaText = (q) =>
    q.keys +
    " · " +
    q.start +
    " ~ " +
    q.end +
    " · " +
    q.mode +
    (q.hours ? " " + q.hours + "시간 이상" : "");
  const intro = (r) =>
    "<h3>" +
    E(r.title) +
    "</h3><p>" +
    E([r.kind, member(r.creator), r.due + " 마감", status(r)].join(" · ")) +
    (r.criteria
      ? "</p><p><b>기존 이력 자동 확인</b> · " + E(criteriaText(r.criteria))
      : "") +
    '</p><div class="fx-note">' +
    r.note
      .split(/(https?:\/\/[^\s]+)/g)
      .map((t) =>
        /^https?:\/\//.test(t)
          ? '<a target="_blank" rel="noopener noreferrer" href="' +
            E(t) +
            '">' +
            E(t) +
            "</a>"
          : E(t),
      )
      .join("") +
    "</div>" +
    files(r.refs, r);
  const selectedFiles = async (el) => {
    const list = Array.from(el.files);
    if (list.reduce((n, f) => n + f.size, 0) > 10000000)
      throw Error("첨부 파일 합계는 10MB 이하여야 합니다.");
    return Promise.all(list.map(loadFile));
  };
  const attachment = (title, old = []) =>
    "<h4>" +
    title +
    "</h4>" +
    old.map((f) => tick("keep", f.id, "유지 · " + f.name, true)).join("") +
    '<label class="fx-drop">파일을 끌어다 놓거나 선택하세요 · 합계 10MB 이하<input id="fxUpload" type="file" multiple></label>';
  let tab = "",
    edit = null,
    copy = false,
    focusId = "",
    personal = true,
    certReturn = "",
    selectedCerts = [],
    sending = false;
  const originalRender = render,
    originalInbox = inbox,
    originalOut = outbox;
  function requestList(incoming, full) {
    return requestsNow()
      .filter((r) =>
        incoming
          ? r.own.length && (full || (incomplete(r) && !flowClosed_(r)))
          : sent(r),
      )
      .map((r) => {
        const rows = incoming ? r.own : r.rows,
          n = rows.filter((x) => !pending(x)).length;
        return (
          '<div class="fx-item" data-stage="' +
          status(r) +
          '"><div><small>' +
          E(r.kind + " · " + status(r) + " · " + r.due) +
          "</small><h3>" +
          E(r.title) +
          "</h3><p>" +
          n +
          " / " +
          rows.length +
          "명 응답" +
          (incoming ? " · " + E(member(r.creator)) : "") +
          "</p>" +
          bar(n, rows.length) +
          "</div>" +
          tools(
            incoming
              ? btn(
                  flowClosed_(r) || !incomplete(r) ? "확인" : "제출",
                  "answer",
                  r.id,
                  "blue",
                )
              : btn("취합 결과", "result", r.id, "blue") +
                  btn("요청 관리", "manage", r.id),
          ) +
          "</div>"
        );
      })
      .join("");
  }
  inbox = function (full = false) {
    if (!D.flow) return originalInbox(full);
    const html = requestList(true, full);
    const old = requests().some(
      (r) => mine(r) && (full || (!r.closed && !done(r))),
    );
    return wrap("fxInbox", html) + (old || !html ? originalInbox(full) : "");
  };
  outbox = function () {
    if (!D.flow) return originalOut();
    const full = page === "보낸 요청",
      html = requestList(false, true);
    const legacy = requests().filter(sent);
    return wrap(
      "fxSent",
      (full
        ? tools(
            ...["전체", "진행 중", "마감", "휴지통"].map((t) =>
              btn(t, "filter", t, t === "전체" ? "blue" : ""),
            ),
          )
        : "") +
        '<div id="fxActive">' +
        html +
        (legacy.length
          ? "<h3>이전 요청</h3>" +
            legacy
              .map(
                (r) =>
                  '<div class="fx-item" data-stage="' +
                  (r.closed ? "마감" : "진행 중") +
                  '"><div>' +
                  E(r.title) +
                  "<p>" +
                  E(r.due) +
                  "</p></div>" +
                  tools(
                    action(r.closed ? "재개" : "마감", "toggleRequest", r.id),
                    action("결과 보기", "result", r.id),
                    full ? btn("삭제", "delete", r.id, "fx-danger") : "",
                  ) +
                  "</div>",
              )
              .join("")
          : "") +
        (!html && !legacy.length ? "<p>보낸 요청이 없습니다.</p>" : "") +
        '</div><div id="fxTrash" hidden>' +
        D.flow.trash
          .map((r) =>
            row(
              E(r.title) +
                "<p>" +
                E(member(r.creator)) +
                " · 복구 기한 " +
                new Date(r.deleted + 2592000000).toLocaleString("ko-KR") +
                "</p>",
              btn("복구", "restore", r.id),
            ),
          )
          .join("") +
        (!D.flow.trash.length ? "<p>휴지통이 비어 있습니다.</p>" : "") +
        "</div>",
    );
  };
  const renderPage = (title, html) => {
    const header = qs("main .heading");
    qs("h1", header).textContent = title;
    while (header.nextElementSibling) header.nextElementSibling.remove();
    header.insertAdjacentHTML("afterend", html);
  };
  function showPage(next, id = "") {
    page = next;
    focusId = id;
    render();
    window.scrollTo(0, 0);
  }
  render = function () {
    originalRender();
    if (!D?.flow) return;
    const total =
      requests().filter((r) => mine(r) && !r.closed && !done(r)).length +
      requestsNow().filter((r) => !flowClosed_(r) && incomplete(r)).length;
    if (total)
      all('nav[data-v="받은 요청"],.dock [data-v="받은 요청"]').forEach((x) =>
        x.append(" (" + total + ")"),
      );
    if (page === "홈" && qs("main article h3 span"))
      qs("main article h3 span").textContent = total;
    if (page === "새 요청 만들기") compose();
    if (page === "요청 관리") manageRequest(get(focusId));
    if (page === "제출하기") response(get(focusId));
    if (page === "집계") report(get(focusId));
    if (page === "총괄 관리" && D.root) {
      qs("main").insertAdjacentHTML(
        "beforeend",
        panel(
          "<h3>관리를 허용한 학교의 요청</h3>" +
            (D.flow.delegated
              .map((x, i) =>
                row(
                  E(x.school + " · " + x.title),
                  btn(x.deleted ? "복구" : "삭제", "delegated", i),
                ),
              )
              .join("") || "관리할 요청이 없습니다."),
        ),
      );
    }
    if (page === "학교 관리" && D.admin) {
      qs("main").insertAdjacentHTML(
        "beforeend",
        panel(
          "<h3>총괄 관리자의 요청 삭제·복구</h3><p>허용하면 총괄 관리자가 요청 제목을 보고 삭제하거나 복구할 수 있습니다. 응답과 원본은 공유되지 않습니다.</p>" +
            btn(
              D.flow.moderation
                ? "현재 허용 중 · 해제하기"
                : "현재 차단 중 · 허용하기",
              "delegate",
            ),
        ),
      );
      qs("main").insertAdjacentHTML(
        "beforeend",
        panel(
          "<h3>학교 요청 관리</h3><p>크기가 기록된 첨부 파일 · " +
            (D.flow.bytes / 1000000).toFixed(2) +
            " MB</p>" +
            D.flow.managed
              .filter((r) => r.year === year)
              .map((r) =>
                row(
                  E(r.title) + " · " + E(member(r.creator)),
                  btn("삭제", "delete", r.id, "fx-danger"),
                ),
              )
              .join("") +
            btn("휴지통 열기", "bin"),
        ),
      );
    }
    if (page === "자료함") {
      qs("main .heading").insertAdjacentHTML(
        "afterend",
        panel(
          "<h3>통합 요청 검색</h3>" +
            tools(
              input("제목", "fxSearch"),
              pick("fxKind", ["전체", normal, training, survey]),
            ) +
            wrap("fxFound", ""),
        ),
      );
      const search = () =>
        ($("fxFound").innerHTML =
          requestsNow()
            .filter(
              (r) =>
                r.title.includes($("fxSearch").value) &&
                (!$("fxKind").selectedIndex || r.kind === $("fxKind").value),
            )
            .map((r) =>
              row(
                E(r.title) + "<p>" + E(r.kind + " · " + r.due) + "</p>",
                (sent(r) ? btn("결과", "result", r.id) : "") +
                  (r.own.length ? btn("내 제출", "answer", r.id) : ""),
              ),
            )
            .join("") || "<p>검색 결과가 없습니다.</p>");
      $("fxSearch").oninput = $("fxKind").onchange = search;
      search();
    }
    if (page === "이수증 등록") addCertFields();
    if (page === "내 연수 이력") {
      if (D.flow.certManage) {
        for (const link of all('main .item [data-k="file"]')) {
          const cert = D.own.find((c) => c.file.id === link.dataset.v);
          if (!cert) continue;
          const id = cert.file.id;
          link
            .closest(".item")
            .insertAdjacentHTML(
              "beforeend",
              '<div class="fx"><p>이수번호 · ' +
                E(cert.number || "미입력") +
                "</p>" +
                tools(
                  btn("번호 다시 읽기", "certRead", id),
                  btn(
                    cert.number ? "번호 수정" : "번호 입력",
                    "certNumber",
                    id,
                  ),
                  btn("이수증 삭제", "certDelete", id, "fx-danger"),
                ) +
                '<small role="status"></small></div>',
            );
        }
      }
      const rows = D.own
        .filter((c) => c.date.startsWith(year))
        .map((c) => [
          c.title,
          c.number || "미입력",
          c.issuer || "미입력",
          c.date,
          c.hours,
        ]);
      if (rows.length)
        qs("main .heading").insertAdjacentHTML(
          "afterend",
          panel(
            "<h3>이수 정보</h3>" +
              table([
                ["과정명", "이수번호", "기관", "이수일", "시간"],
                ...rows,
              ]),
          ),
        );
    }
  };
  function manageRequest(r) {
    if (!r) return showPage("보낸 요청");
    renderPage(
      "요청 관리",
      panel(
        intro(r) +
          tools(
            btn("취합 결과", "result", r.id, "blue"),
            btn("내용·대상·마감일 수정", "edit", r.id),
            btn("요청 복제", "copy", r.id),
            btn(flowClosed_(r) ? "제출 재개" : "제출 마감", "close", r.id),
            btn("요청 삭제", "delete", r.id, "fx-danger"),
          ) +
          btn("목록으로", "sent", "", "link"),
      ),
    );
  }
  // Request builder
  const newQuestion = () => ({
    label: "",
    mode: "단일 선택",
    scope: "전체",
    required: true,
    parent: -1,
    when: "",
    options: ["", ""],
    exclude: [],
  });
  let draft = [];
  function readQuestions() {
    return all(".fx-question").map((el) => ({
      label: val(".fx-label", el),
      mode: val(".fx-mode", el),
      scope: val(".fx-scope", el),
      required: qs(".fx-required", el).checked,
      parent: Number(val(".fx-parent", el)),
      when: val(".fx-when", el),
      options: all(".fx-option", el).map((x) => x.value.trim()),
      exclude: all(".fx-option", el)
        .filter((x) => qs("input[type=checkbox]", x.parentElement).checked)
        .map((x) => x.value.trim()),
    }));
  }
  function drawQuestions() {
    const field = (cls, list, value, disabled) =>
      '<select class="' +
      cls +
      '" ' +
      (disabled ? "disabled" : "") +
      ">" +
      options(list, value) +
      "</select>";
    $("fxQuestions").innerHTML = draft
      .map((q, i) => {
        const lock = !!edit?.hasAnswers && i < edit.questions.length;
        const prev = draft[q.parent];
        return (
          '<fieldset class="fx-question"><legend>질문 ' +
          (i + 1) +
          '</legend><input class="fx-label" placeholder="질문을 입력하세요" value="' +
          E(q.label) +
          '" ' +
          (lock ? "readonly" : "") +
          ">" +
          tools(
            label(
              "응답 대상",
              field("fx-scope", ["전체", "교직원", "학생"], q.scope, lock),
            ),
            label(
              "응답 방식",
              field(
                "fx-mode",
                ["단일 선택", "복수 선택", "직접 입력"],
                q.mode,
                lock,
              ),
            ),
            '<label class="fx-choice"><input class="fx-required" type="checkbox" ' +
              (q.required ? "checked " : "") +
              (lock ? "disabled" : "") +
              ">필수 응답</label>",
          ) +
          (q.mode === "직접 입력"
            ? ""
            : "<p>수량 제외를 선택하면 응답 통계에는 포함하고 주문 수량에서는 뺍니다.</p>" +
              q.options
                .map((o, j) => {
                  const fixed = lock && j < edit.questions[i].options.length;
                  return (
                    '<div class="fx-option-row"><input class="fx-option" value="' +
                    E(o) +
                    '" placeholder="선택지 ' +
                    (j + 1) +
                    '" ' +
                    (fixed ? "readonly" : "") +
                    ">" +
                    tick("exclude", j, "수량 제외", q.exclude.includes(o)) +
                    (fixed
                      ? ""
                      : btn("삭제", "optionRemove", i + ":" + j, "link")) +
                    "</div>"
                  );
                })
                .join("") +
              btn("＋ 선택지 추가", "option", i, "link")) +
          (i
            ? tools(
                label(
                  "표시 조건",
                  '<select class="fx-parent" ' +
                    (lock ? "disabled" : "") +
                    '><option value="-1">항상 표시</option>' +
                    draft
                      .slice(0, i)
                      .map((d, j) =>
                        d.mode === "직접 입력"
                          ? ""
                          : '<option value="' +
                            j +
                            '" ' +
                            (j === q.parent ? "selected" : "") +
                            ">질문 " +
                            (j + 1) +
                            " · " +
                            E(d.label) +
                            "</option>",
                      )
                      .join("") +
                    "</select>",
                ),
                prev
                  ? label(
                      "다음 응답을 선택할 때",
                      field("fx-when", prev.options, q.when, lock),
                    )
                  : "",
              )
            : '<input class="fx-parent" type=hidden value="-1">') +
          (!lock && draft.length > 1
            ? btn("질문 삭제", "qRemove", i, "fx-danger")
            : "") +
          "</fieldset>"
        );
      })
      .join("");
  }
  function autoForm(r) {
    if (!D.flow.autoTraining) return "";
    const q = r.criteria || {};
    return wrap(
      "fxAuto",
      "<fieldset class=fx-flat " +
        (r.hasAnswers ? "disabled" : "") +
        ">" +
        tick("autoCheck", "yes", "기존 이력 자동 확인", !!r.criteria) +
        "</fieldset>" +
        wrap(
          "fxRule",
          "<p>과정명에 검색어 중 하나가 포함되면 확인합니다. 원본은 공개되지 않습니다.</p>" +
            input(
              "과정명 검색어 · 쉼표로 구분",
              "fxKeys",
              q.keys,
              "text",
              'placeholder="안전교육, 안전연수" maxlength="250"',
            ) +
            tools(
              input(
                "인정 시작일",
                "fxStart",
                q.start || Number(year) - 2 + "-01-01",
                "date",
              ),
              input("인정 종료일", "fxEnd", q.end || year + "-12-31", "date"),
            ) +
            label(
              "인정 방식",
              pick("fxMode", ["단일 과정", "합산", "시간 제한 없음"], q.mode),
            ) +
            wrap(
              "fxLimit",
              input(
                "최소 이수 시간",
                "fxHours",
                q.hours || 15,
                "number",
                'min="0.01" step="0.01"',
              ),
            ) +
            "<p>단일 과정은 한 건으로 충족해야 합니다. 합산은 인정 기간 전체의 시간을 더합니다.</p>",
        ),
    );
  }
  function compose() {
    const r = edit || {},
      kind = r.kind || normal,
      locked = r.hasAnswers;
    const people = r.rows || [],
      picked = new Set(people.map((x) => x.id));
    const staff = D.users.filter((u) => !u.suspended);
    const pupils = D.flow.directory.filter((x) => x.year === year);
    const rooms = uniq(pupils.map((k) => k.room)).sort();
    const teachers = (room) => staff.filter((u) => u.room === room);
    const staffOn = !edit || people.some((x) => !x.student);
    const kidsOn = people.some((x) => x.student);
    draft = r.questions?.length
      ? structuredClone(r.questions)
      : [newQuestion()];
    renderPage(
      edit ? (copy ? "요청 복제" : "요청 수정") : "새 요청 만들기",
      panel(
        '<h3>요청 유형</h3><fieldset class="fx-flat" ' +
          (locked ? "disabled" : "") +
          ">" +
          radios(
            "category",
            ["자료 제출", survey],
            kind === survey ? survey : "자료 제출",
          ) +
          wrap(
            "fxSub",
            "<h4>제출 자료 종류</h4>" +
              radios("subtype", [normal, training], kind),
          ) +
          "</fieldset>" +
          input("요청 제목", "fxTitle", r.title) +
          label(
            "안내 사항",
            '<textarea id="fxNote" placeholder="이수 방법, 참고 링크 등을 작성하세요.">' +
              E(r.note) +
              "</textarea>",
          ) +
          attachment("참고자료 및 제출 양식", copy ? [] : r.refs) +
          input("제출 마감일", "fxDue", copy ? "" : r.due, "date") +
          autoForm(r) +
          wrap(
            "fxOriginal",
            D.me.files && (!locked || r.original)
              ? tick("original", "yes", "이수증 원본 요청", !copy && r.original)
              : "<p>이수증 원본은 비공개입니다.</p>",
          ),
      ) +
        panel(
          '<h3>제출 대상 <span id="fxCount"></span></h3>' +
            wrap(
              "fxGroups",
              tools(
                tick("aud", "staff", "교직원", staffOn),
                tick("aud", "kids", "학생", kidsOn),
              ),
            ) +
            wrap(
              "fxStaff",
              tools(
                btn("전체 선택", "staffAll"),
                btn("전체 해제", "staffNone"),
                ...uniq(staff.map((x) => x.job)).map((j) => btn(j, "job", j)),
              ) +
                '<div class="fx-grid">' +
                staff
                  .map((u) =>
                    tick(
                      "staffId",
                      u.id,
                      [u.name, u.job, u.room].filter(Boolean).join(" · "),
                      !edit || picked.has(u.id),
                    ),
                  )
                  .join("") +
                "</div>",
            ) +
            wrap(
              "fxKids",
              "<p>학급당 담임 한 명이 필요합니다. 다른 학급은 학생 번호로 선택합니다.</p>" +
                tools(
                  btn("전체 학년", "allKids"),
                  btn("전체 해제", "noKids"),
                  ...uniq(rooms.map((x) => x.split("-")[0])).map((g) =>
                    btn(g + "학년", "grade", g),
                  ),
                ) +
                (rooms
                  .map((room) => {
                    const kids = pupils.filter((x) => x.room === room);
                    return (
                      '<div class="fx-room" data-room="' +
                      E(room) +
                      '">' +
                      tools(
                        tick("room", room, room + " · " + kids.length + "명"),
                        "<small>" +
                          E(
                            teachers(room).length === 1
                              ? teachers(room)[0].name
                              : "담임 설정 필요",
                          ) +
                          "</small>",
                      ) +
                      '<details><summary>학생 개별 선택</summary><div class="fx-grid">' +
                      kids
                        .map((k) =>
                          tick(
                            "kidId",
                            k.id,
                            k.no +
                              "번 " +
                              (D.kids.find((x) => x.id === k.id)?.name || ""),
                            picked.has(k.id) ||
                              (copy &&
                                people.some(
                                  (x) => x.student && x.room === room,
                                )),
                          ),
                        )
                        .join("") +
                      "</div></details></div>"
                    );
                  })
                  .join("") || "<p>등록된 학생이 없습니다.</p>"),
            ),
        ) +
        wrap(
          "fxSurvey",
          panel(
            "<h3>설문 문항</h3>" +
              wrap("fxQuestions", "") +
              btn("＋ 질문 추가", "question"),
          ),
        ) +
        panel(
          (copy ? "<p>올해 대상과 참고자료를 다시 확인하세요.</p>" : "") +
            btn(
              edit && !copy ? "변경 저장" : "요청 만들기",
              "write",
              "",
              "blue wide",
            ),
        ),
    );
    drawQuestions();
    updateGroups();
  }
  function kindNow() {
    return one("category") === survey ? survey : one("subtype");
  }
  function targets() {
    return [
      ...($("fxStaff").hidden ? [] : checked("staffId")),
      ...($("fxKids").hidden ? [] : checked("kidId")),
    ];
  }
  function updateGroups() {
    const poll = kindNow() === survey;
    $("fxGroups").hidden = $("fxSurvey").hidden = !poll;
    $("fxSub").hidden = poll;
    const auto = !!one("autoCheck");
    if ($("fxAuto")) {
      $("fxAuto").hidden = kindNow() !== training;
      $("fxRule").hidden = !auto;
      $("fxLimit").hidden = val("#fxMode") === "시간 제한 없음";
    }
    $("fxOriginal").hidden = kindNow() !== training || auto;
    $("fxStaff").hidden = poll && !checked("aud").includes("staff");
    $("fxKids").hidden = !poll || !checked("aud").includes("kids");
    for (const room of all(".fx-room")) {
      const control = qs("[name=room]", room),
        n = checked("kidId", room).length;
      control.checked = n === all("[name=kidId]", room).length;
      control.indeterminate = n > 0 && !control.checked;
    }
    const count = $("fxStaff").hidden ? 0 : checked("staffId").length;
    $("fxCount").textContent =
      "총 " +
      targets().length +
      "명 · 교직원 " +
      count +
      "명 · 학생 " +
      (targets().length - count) +
      "명";
  }
  async function write() {
    const data = {
      title: val("#fxTitle").trim(),
      year,
      due: val("#fxDue"),
      kind: kindNow(),
      note: val("#fxNote"),
      questions: readQuestions(),
      targets: targets(),
      keep: checked("keep"),
      criteria:
        kindNow() === training && one("autoCheck")
          ? {
              keys: val("#fxKeys"),
              start: val("#fxStart"),
              end: val("#fxEnd"),
              mode: val("#fxMode"),
              hours: val("#fxHours"),
            }
          : null,
      original: !one("autoCheck") && !!one("original"),
      uploads: await selectedFiles($("fxUpload")),
    };
    if (edit && !copy)
      Object.assign(data, { id: edit.id, version: edit.version });
    if (!data.title || !data.due || !data.targets.length)
      throw Error("제목, 마감일과 제출 대상을 확인하세요.");
    if (!confirm(data.targets.length + "명 대상 요청을 저장할까요?")) return;
    await api("flowWrite", data);
    edit = null;
    copy = false;
    page = "보낸 요청";
    await refresh();
  }
  function answerField(q, i, person, values) {
    const group = "ans-" + person.id + "-" + i,
      selected = values[i] || [];
    const control =
      q.mode === "직접 입력"
        ? '<input type=text maxlength=1500 name="' +
          group +
          '" value="' +
          E(selected[0]) +
          '" aria-label="' +
          E(q.label) +
          '">'
        : person.student && q.mode === "단일 선택"
          ? '<select name="' +
            group +
            '" aria-label="' +
            E(q.label) +
            '"><option value="">선택하세요</option>' +
            options(q.options, selected[0]) +
            "</select>"
          : tools(
              ...q.options.map((o) =>
                tick(
                  group,
                  o,
                  o,
                  selected.includes(o),
                  q.mode === "단일 선택" ? "radio" : "checkbox",
                ),
              ),
            );
    return (
      '<div class="fx-field" data-index="' +
      i +
      '" ' +
      (applies_(q, person.student, values) ? "" : "hidden") +
      "><b>" +
      E(q.label) +
      (q.required ? " *" : "") +
      "</b>" +
      control +
      "</div>"
    );
  }
  function personFields(r, x) {
    return (
      '<section class="fx-person" data-person="' +
      x.id +
      '">' +
      (x.student ? "<h4>" + E(x.no + "번 " + x.name) + "</h4>" : "") +
      r.questions.map((q, i) => answerField(q, i, x, x.values || [])).join("") +
      "</section>"
    );
  }
  function readPerson(el, r, x) {
    const raw = r.questions.map((q, i) =>
      all(
        '[data-index="' + i + '"] :is(input[type=text],select,input:checked)',
        el,
      ).map((node) => node.value),
    );
    const { values } = answers_(r.questions, x.student, raw);
    r.questions.forEach((q, i) => {
      const field = qs('[data-index="' + i + '"]', el);
      field.hidden = !applies_(q, x.student, values);
      if (field.hidden)
        all("input,select", field).forEach((c) => {
          if (c.type === "text" || c.tagName === "SELECT") c.value = "";
          else c.checked = false;
        });
    });
    return { id: x.id, values };
  }
  let onlyMissing = false;
  function response(r) {
    if (!r?.own.length) return showPage("받은 요청");
    const self = r.own.find((x) => !x.student),
      pupils = r.own.filter((x) => x.student);
    if (!self) personal = false;
    if (!pupils.length) personal = true;
    const closed = flowClosed_(r);
    const tabs = tools(
      self
        ? btn("내 응답 · " + self.state, "self", "", personal ? "blue" : "")
        : "",
      pupils.length
        ? btn(
            "우리 반 응답 · " +
              pupils.filter((x) => !pending(x)).length +
              "/" +
              pupils.length,
            "class",
            "",
            personal ? "" : "blue",
          )
        : "",
    );
    let body = "";
    if (!personal) {
      const batch = r.questions
        .map((q, i) =>
          q.scope !== "교직원" && q.mode !== "직접 입력"
            ? tools(
                label(
                  q.label,
                  '<select id="batch' +
                    i +
                    '"><option value="">선택하세요</option>' +
                    options(q.options) +
                    "</select>",
                ),
                btn("전체 적용", "batch", i),
                btn("빈칸만 적용", "blank", i),
              )
            : "",
        )
        .join("");
      body =
        "<h3>" +
        E(pupils[0].room) +
        " · 학급 응답</h3><p>변경 시 자동 저장 · * 필수 응답</p>" +
        btn(onlyMissing ? "전체 학생 보기" : "미응답만 보기", "missing") +
        (!closed
          ? "<details><summary>학급 일괄 적용</summary>" + batch + "</details>"
          : "") +
        pupils
          .filter((x) => !onlyMissing || pending(x))
          .map((x) => personFields(r, x))
          .join("");
    } else if (r.kind === survey) body = personFields(r, self);
    else if (r.kind === normal)
      body = files(self.files, r) + attachment("제출 파일", self.files);
    else if (r.criteria) {
      body =
        "<h3>" +
        E(self.state + " · " + self.reason) +
        "</h3>" +
        (self.state === "이수"
          ? "<p>자동으로 인정되어 따로 제출할 필요가 없습니다.</p>" +
            self.certs
              .map(
                (c) =>
                  "<p>" +
                  E([c.title, c.date, c.hours, c.number].join(" · ")) +
                  "</p>",
              )
              .join("")
          : "<p>원본은 비공개입니다. 인정 기간과 과정명, 이수 시간을 확인하세요.</p>" +
            (closed
              ? ""
              : btn("＋ 이수증 등록하기", "newCert", "", "blue wide") +
                (self.at
                  ? btn("미이수 응답 회수", "withdraw", "", "link")
                  : btn("미이수로 응답", "none", "", "link"))));
    } else
      body =
        "<p>" +
        (r.original
          ? "담당자가 제출한 이수증 원본을 내려받을 수 있습니다."
          : "담당자에게 이수 정보만 전달됩니다.") +
        "</p>" +
        btn("＋ 이수증 등록하기", "newCert", "", "blue wide") +
        btn("미이수로 응답", "none", "", "link") +
        "<h4>내 이수증 선택 · 여러 장 가능</h4>" +
        D.own
          .slice()
          .reverse()
          .map(
            (c, i) =>
              tick(
                "certId",
                c.file.id,
                c.title + " · " + c.date + " · " + (c.number || "번호 미입력"),
                selectedCerts.includes(c.file.id) ||
                  !!self.certs?.some((f) => f.id === c.file.id),
              ) +
              (!c.number
                ? input(
                    "이수번호 (기존 이력에 저장)",
                    "fxSerial" + i,
                    "",
                    "text",
                    'data-serial="' + E(c.file.id) + '" maxlength=200',
                  )
                : ""),
          )
          .join("");
    renderPage(
      "자료 제출",
      panel(
        intro(r) +
          tabs +
          '<div role=status id="fxSaved">' +
          (closed ? "제출 마감" : "") +
          '</div><fieldset class="fx-flat" ' +
          (closed ? "disabled" : "") +
          ">" +
          body +
          (!closed && personal && !r.criteria
            ? tools(
                btn("제출하기", "send", "", "blue"),
                self.at ? btn("제출 회수", "withdraw", "", "fx-danger") : "",
              )
            : "") +
          "</fieldset>" +
          btn("받은 요청", "received", "", "link"),
      ),
    );
  }
  async function reply(r, rows, auto = false) {
    await api("flowAnswer", { id: r.id, version: r.version, rows });
    if (auto) {
      for (const row of rows) {
        const x = r.own.find((y) => y.id === row.id);
        x.at = new Date().toISOString();
        x.values = row.values;
        x.state = answers_(r.questions, true, x.values).complete
          ? "응답 완료"
          : "미응답";
        const reportRow = r.rows.find((y) => y.id === row.id);
        if (reportRow) Object.assign(reportRow, x);
      }
      const pupils = r.own.filter((x) => x.student);
      qs('[data-fx="class"]').textContent =
        "우리 반 응답 · " +
        pupils.filter((x) => !pending(x)).length +
        "/" +
        pupils.length;
      $("fxSaved").textContent = "✓ 자동 저장 완료";
    } else {
      selectedCerts = [];
      page = "받은 요청";
      await refresh();
    }
  }
  async function answerNow(r, k) {
    const x = r.own.find((y) => !y.student);
    const data = { id: x.id };
    if (k === "withdraw" || k === "none") {
      if (
        !confirm(
          k === "withdraw" ? "제출을 회수할까요?" : "미이수로 응답할까요?",
        )
      )
        return;
      data.withdraw = k === "withdraw";
      data.none = k === "none";
    } else if (r.kind === survey)
      Object.assign(data, readPerson(qs(".fx-person"), r, x));
    else if (r.kind === normal)
      Object.assign(data, {
        keep: checked("keep"),
        uploads: await selectedFiles($("fxUpload")),
      });
    else {
      data.ids = checked("certId");
      data.numbers = all("[data-serial]")
        .filter((el) => data.ids.includes(el.dataset.serial) && el.value.trim())
        .map((el) => ({ id: el.dataset.serial, number: el.value.trim() }));
    }
    await reply(r, [data]);
  }
  function addCertFields() {
    const form = $("cert");
    if (!form || $("fxNumber")) return;
    $("title").insertAdjacentHTML(
      "afterend",
      '<div class="fx">' +
        input(
          "이수번호",
          "fxNumber",
          "",
          "text",
          'name="number" maxlength="200" placeholder="원본과 대조해 주세요"',
        ) +
        input(
          "이수기관",
          "fxIssuer",
          "",
          "text",
          'name="issuer" maxlength="200"',
        ) +
        "</div>",
    );
    if (certReturn)
      form.insertAdjacentHTML(
        "beforebegin",
        panel(
          "<p>등록 후 요청으로 돌아갑니다. 자동 확인 요청은 판정 결과를 확인하고, 일반 요청은 이수증을 선택해 제출하세요.</p>" +
            btn("요청으로 돌아가기", "backCert"),
        ),
      );
  }
  const extract = certificateFields;
  certificateFields = function (lines) {
    const fields = extract(lines);
    const compact = lines.map((x) => x.replace(/\s/g, ""));
    const clean = lines
      .map((t) =>
        t
          .normalize("NFKC")
          .replace(/[\s\u200B-\u200D\uFEFF]/g, "")
          .replace(/[‐‑‒–—―−﹣]/g, "-"),
      )
      .filter(Boolean);
    const serial = clean
      .map((line, i) => {
        const t =
          line +
          (/^(?:(?:이수|수료|발급|등록|문서)(?:증)?번호[:：]?|제)$/.test(
            line,
          ) || line.endsWith("-")
            ? clean[i + 1] || ""
            : "");
        return (
          t.match(
            /^(?:(?:이수|수료|발급|등록|문서)(?:증)?번호[:：]?|제)(?:제(?=[가-힣0-9]))?([가-힣A-Za-z0-9._/()-]{0,100}?\d[가-힣A-Za-z0-9._/()-]{0,60}?)(?:호)?(?:이수증|수료증)?$/,
          ) || t.match(/(?:^|제)(경남교연-20\d{2}-\d{3,12})(?!\d)/)
        );
      })
      .find(Boolean);
    const issuer = compact
      .map(
        (t) =>
          t.match(/^(?:이수기관|연수기관|발급기관|교육기관)[:：]?(.{2,60})$/) ||
          t.match(/^([가-힣]{2,30}(?:연수원|교육원|교육청))장?$/),
      )
      .find(Boolean);
    fields.number = serial?.[1] || "";
    if ($("fxIssuer") && issuer) $("fxIssuer").value = issuer[1];
    return fields;
  };
  // Use only the page chosen by the parser; never apply a late result to another form.
  const pdfReader = parsePDF;
  const imageReader =
    typeof scanCertificate === "function" ? scanCertificate : null;
  function applyNumber(fields, box) {
    if (box && box.isConnected && fields?.number) box.value = fields.number;
    return fields;
  }
  parsePDF = async function (file, status) {
    const box = $("fxNumber");
    return applyNumber(await pdfReader(file, status), box);
  };
  if (imageReader)
    scanCertificate = async function (file, page, status) {
      const box = file ? $("fxNumber") : null;
      return applyNumber(await imageReader(file, page, status), box);
    };
  async function manageCert(k, id) {
    const cert = D.own.find((c) => c.file.id === id);
    if (!cert) return;
    const previous = cert.number || "",
      caption = cert.title + " · " + cert.date;
    if (k === "certDelete") {
      if (
        !confirm(
          caption +
            "\n이 이수증을 삭제할까요? 연수 이력과 관련 제출에서 빠지며 이수 판정이 바뀔 수 있습니다. 원본은 30일 후 Drive 휴지통으로 이동합니다.",
        )
      )
        return;
      await api("flowCertDelete", { id, previous });
      return refresh();
    }
    let number = previous,
      message = "이수번호를 입력하세요.";
    if (k === "certRead") {
      const status = all('[data-fx="certRead"]')
        .find((el) => el.dataset.id === id)
        .closest(".fx")
        .querySelector("small");
      status.textContent = "원본에서 번호를 읽고 있습니다…";
      try {
        const raw = await api("download", { id });
        if (!status.isConnected) return;
        const bytes = Uint8Array.from(atob(raw), (ch) => ch.charCodeAt(0));
        const file = new File([bytes], cert.file.name);
        const pdf =
          /\.pdf$/i.test(file.name) ||
          String.fromCharCode(...bytes.slice(0, 4)) === "%PDF";
        const fields = pdf
          ? await pdfReader(file, status)
          : imageReader
            ? await imageReader(file, null, status)
            : null;
        number = fields?.number || previous;
        message = fields?.number
          ? "인식한 이수번호를 원본과 대조한 뒤 확인을 누르세요."
          : "번호를 읽지 못했습니다. 직접 입력하세요.";
      } catch (e) {
        message = "원본을 분석하지 못했습니다. 직접 입력하세요.";
      } finally {
        status.textContent = "";
      }
      if (!status.isConnected) return;
    }
    const value = prompt(caption + "\n" + message, number)?.trim();
    if (!value || value === previous) return;
    await api("flowCertNumber", { id, previous, number: value });
    return refresh();
  }
  const oldSubmit = submit;
  submit = async function (form) {
    if (form.id !== "cert" || !certReturn) return oldSubmit(form);
    const previous = D.own.map((x) => x.file.id),
      requestId = certReturn;
    await oldSubmit(form);
    const added = D.own.filter((x) => !previous.includes(x.file.id));
    if (added.length) {
      selectedCerts.push(...added.map((x) => x.file.id));
      certReturn = "";
      personal = true;
      const r = get(requestId);
      if (r) {
        year = r.year;
        showPage("제출하기", r.id);
      }
    }
  };
  function table(rows) {
    return (
      '<div class="fx-table"><table>' +
      rows
        .map(
          (row, i) =>
            "<tr>" +
            row
              .map((v) =>
                i ? "<td>" + E(v) + "</td>" : "<th>" + E(v) + "</th>",
              )
              .join("") +
            "</tr>",
        )
        .join("") +
      "</table></div>"
    );
  }
  const audience = (x) => (x.student ? "학생" : "교직원");
  const gradeOf = (x) => (x.student ? x.room.split("-")[0] + "학년" : "교직원");
  const roomOf = (x) => (x.student ? x.room : "교직원");
  const percent = (n, total) =>
    total ? ((n * 100) / total).toFixed(1) + "%" : "—";
  const passed = (x) => !pending(x) && x.state !== "미이수";
  const groupRows = (rows, key, fn) =>
    uniq(rows.map(key))
      .sort()
      .map((k) => [k, ...fn(rows.filter((x) => key(x) === k))]);
  function summary(r, rows, key) {
    const train = r.kind === training;
    function counts(list) {
      const n = list.filter(passed).length;
      return [
        list.length,
        n,
        ...(train ? [list.filter((x) => x.state === "미이수").length] : []),
        list.filter(pending).length,
        percent(n, list.length),
      ];
    }
    return [
      [
        "구분",
        "대상",
        train ? "이수" : r.kind === normal ? "제출" : "응답",
        ...(train ? ["미이수"] : []),
        "미응답",
        train ? "이수율" : "응답률",
      ],
      ...groupRows(rows, key, counts),
      ["합계", ...counts(rows)],
    ];
  }
  function breakdown(r, rows, key) {
    const result = [];
    r.questions.forEach((q, i) => {
      const targets = rows.filter((x) =>
        applies_(q, x.student, x.values || []),
      );
      const cols = q.mode === "직접 입력" ? ["입력 완료"] : q.options;
      function count(list) {
        const counts = cols.map(
          (o) =>
            list.filter((x) =>
              q.mode === "직접 입력"
                ? x.values?.[i]?.length
                : x.values?.[i]?.includes(o),
            ).length,
        );
        return [
          list.length,
          ...counts,
          list.filter((x) => !x.values?.[i]?.length).length,
          ...(q.options.length
            ? [
                counts.reduce(
                  (n, c, j) => n + (q.exclude.includes(cols[j]) ? 0 : c),
                  0,
                ),
              ]
            : []),
        ];
      }
      result.push([
        [
          q.label,
          "대상",
          ...cols,
          "미응답",
          ...(q.options.length ? ["주문 수량"] : []),
        ],
        ...groupRows(targets, key, count),
        ["합계", ...count(targets)],
      ]);
    });
    return result;
  }
  function names(r, rows) {
    const train = r.kind === training;
    return [
      [
        "구분",
        "직종",
        "학급",
        "번호",
        "성명",
        "상태",
        ...(r.criteria ? ["자동 판정"] : []),
        ...(train
          ? ["연수명", "이수번호", "이수일", "시간", "기관"]
          : r.kind === normal
            ? ["파일명"]
            : r.questions.map((q) => q.label)),
        "제출 일시",
      ],
      ...rows.flatMap((x) =>
        (train && x.certs?.length ? x.certs : [{}]).map((c) => [
          audience(x),
          x.job || "",
          x.room || "",
          x.no || "",
          x.name,
          x.state,
          ...(r.criteria ? [x.reason] : []),
          ...(train
            ? [c.title, c.number, c.date, c.hours, c.issuer]
            : r.kind === normal
              ? [x.files.map((f) => f.name).join(", ")]
              : r.questions.map((q, i) =>
                  applies_(q, x.student, x.values || [])
                    ? x.values?.[i]?.join(", ") || ""
                    : "해당 없음",
                )),
          x.at
            ? new Date(x.at).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" })
            : "",
        ]),
      ),
    ];
  }
  async function workbook(r, statsOnly) {
    const book = new ExcelJS.Workbook();
    function add(title, data) {
      const sheet = book.addWorksheet(title, {
        views: [{ state: "frozen", ySplit: 1 }],
      });
      sheet.addRows(data);
      sheet.columns.forEach((c) => (c.width = 21));
      sheet.getRow(1).font = { bold: true, color: { argb: "FF1648AF" } };
    }
    const rows = r.rows;
    add(
      r.kind === training
        ? "이수 현황"
        : r.kind === normal
          ? "제출 현황"
          : "전체 통계",
      summary(r, rows, r.kind === survey ? audience : (x) => x.job),
    );
    if (r.criteria)
      add("인정 기준", [
        ["과정명 검색어", "시작일", "종료일", "방식", "최소 시간"],
        [
          r.criteria.keys,
          r.criteria.start,
          r.criteria.end,
          r.criteria.mode,
          r.criteria.hours,
        ],
      ]);
    if (r.kind === survey) {
      for (const [name, key] of [
        ["대상별 통계", audience],
        ["학년별 통계", gradeOf],
        ["학급별 통계", roomOf],
      ])
        add(name, [
          ...summary(r, rows, key),
          [],
          ...breakdown(r, rows, key).flatMap((g) => [...g, []]),
        ]);
      if (!statsOnly)
        for (const kind of ["교직원", "학생"])
          add(
            kind + " 명단",
            names(
              r,
              rows.filter((x) => audience(x) === kind),
            ),
          );
    } else if (!statsOnly) add("개인별 명단", names(r, rows));
    if (!statsOnly)
      add(
        r.kind === training ? "미이수 및 미응답" : "미응답",
        names(
          r,
          rows.filter((x) => !passed(x)),
        ),
      );
    download(
      new Blob([await book.xlsx.writeBuffer()]),
      safeName(r.title) + (statsOnly ? "_통계" : "_전체") + ".xlsx",
    );
  }
  function report(r) {
    if (!r || !sent(r)) return showPage("보낸 요청");
    const rows = r.rows,
      n = rows.filter(passed).length;
    const filter = (id, title, values) =>
      label(title, pick(id, ["전체", ...uniq(values.filter(Boolean)).sort()]));
    const kinds = r.kind === survey;
    renderPage(
      "취합 결과",
      panel(
        intro(r) +
          tools(
            btn("엑셀 다운로드", "excel", "", "blue"),
            btn("통계만 다운로드", "stats"),
            rows.some((x) => x.files.length)
              ? btn("원본 일괄 다운로드", "zip")
              : "",
            btn("미응답자 복사", "pending"),
            r.kind === training ? btn("미이수자 복사", "failed") : "",
            btn("요청 관리", "manage", r.id),
          ) +
          "<h3>" +
          n +
          " / " +
          rows.length +
          "명 " +
          (r.kind === training ? "이수" : r.kind === normal ? "제출" : "응답") +
          " · " +
          percent(n, rows.length) +
          "</h3>" +
          (r.criteria
            ? "<p>추가 확인 필요 " + (rows.length - n) + "명</p>"
            : "") +
          bar(n, rows.length) +
          table(summary(r, rows, kinds ? audience : (x) => x.job)),
      ) +
        panel(
          "<h3>개인별 응답 및 상세 통계</h3>" +
            wrap(
              "fxFilters",
              tools(
                filter("fxAudience", "대상", rows.map(audience)),
                filter(
                  "fxJob",
                  "직종",
                  rows.map((x) => x.job),
                ),
                filter(
                  "fxGrade",
                  "학년",
                  rows.filter((x) => x.student).map(gradeOf),
                ),
                filter(
                  "fxRoom",
                  "학급",
                  rows.map((x) => x.room),
                ),
                filter(
                  "fxState",
                  "상태",
                  rows.map((x) => x.state),
                ),
                kinds
                  ? label(
                      "질문 · 선택지",
                      '<select id="fxChoice"><option value="">전체</option>' +
                        r.questions
                          .flatMap((q, i) =>
                            q.options.map(
                              (o, j) =>
                                '<option value="' +
                                i +
                                ":" +
                                j +
                                '">' +
                                E(q.label + " · " + o) +
                                "</option>",
                            ),
                          )
                          .join("") +
                        "</select>",
                    )
                  : "",
              ),
            ) +
            wrap("fxDetail", ""),
        ),
    );
    const draw = () => {
      const group = rows
        .filter((x) =>
          [
            ["fxAudience", audience(x)],
            ["fxJob", x.job],
            ["fxGrade", gradeOf(x)],
            ["fxRoom", x.room],
            ["fxState", x.state],
          ].every(([id, v]) => !$(id).selectedIndex || $(id).value === v),
        )
        .filter((x) => {
          if (!val("#fxChoice")) return true;
          const [i, j] = val("#fxChoice").split(":");
          return x.values?.[i]?.includes(r.questions[i].options[j]);
        });
      $("fxDetail").innerHTML =
        (kinds
          ? breakdown(r, group, audience)
              .map((data, i) => {
                const q = r.questions[i],
                  last = data.at(-1);
                return (
                  "<h4>" +
                  E(q.label) +
                  "</h4>" +
                  table(data) +
                  q.options
                    .map(
                      (o, j) =>
                        "<p>" +
                        E(o) +
                        (q.exclude.includes(o) ? " · 수량 제외" : "") +
                        " · " +
                        last[j + 2] +
                        "명</p>" +
                        bar(last[j + 2], last[1]),
                    )
                    .join("")
                );
              })
              .join("") +
            "<details><summary>학년별 · 학급별 통계</summary>" +
            [gradeOf, roomOf]
              .map(
                (key) =>
                  table(summary(r, group, key)) +
                  breakdown(r, group, key).map(table).join(""),
              )
              .join("") +
            "</details>"
          : "") +
        "<h4>명단 · " +
        group.length +
        "명</h4>" +
        table(names(r, group)) +
        group
          .filter((x) => x.files.length)
          .map((x) => row(E(x.name), files(x.files, r)))
          .join("");
    };
    $("fxFilters").onchange = draw;
    draw();
  }
  async function fileDownload(r, id) {
    const items = [...r.refs, ...[...r.own, ...r.rows].flatMap((x) => x.files)];
    const read = (file) => api("flowRead", { id: r.id, file: file.id });
    if (id) {
      const f = items.find((x) => x.id === id);
      download(
        new Blob([
          Uint8Array.from(atob(await read(f)), (c) => c.charCodeAt(0)),
        ]),
        safeName(f.name),
      );
    } else {
      const zip = new JSZip();
      let n = 0;
      for (const x of r.rows)
        for (const f of x.files)
          zip.file(++n + "_" + safeName(x.name + "_" + f.name), await read(f), {
            base64: true,
          });
      download(
        await zip.generateAsync({ type: "blob" }),
        safeName(r.title) + ".zip",
      );
    }
  }
  function markStaff(check) {
    for (const el of all('[name="staffId"]'))
      el.checked = check(D.users.find((x) => x.id === el.value));
    updateGroups();
  }
  function markStudents(check) {
    for (const room of all(".fx-room"))
      for (const el of all('[name="kidId"]', room))
        el.checked = check(room.dataset.room);
    updateGroups();
  }
  async function perform(k, id) {
    if (["certDelete", "certRead", "certNumber"].includes(k))
      return manageCert(k, id);
    const r = get(["batch", "blank"].includes(k) ? focusId : id || focusId);
    if (k === "delegate") {
      if (confirm("총괄 관리자의 요청 관리 권한을 변경할까요?")) {
        await api("flowDelegate", { enabled: !D.flow.moderation });
        await refresh();
      }
      return;
    }
    if (k === "delegated") {
      const x = D.flow.delegated[id];
      if (
        confirm(
          x.school +
            " · " +
            x.title +
            (x.deleted ? " 요청을 복구할까요?" : " 요청을 삭제할까요?"),
        )
      ) {
        await api("flowDelegated", {
          school: x.school,
          id: x.id,
          restore: x.deleted,
        });
        await refresh();
      }
      return;
    }
    if (k === "staffAll" || k === "staffNone")
      return markStaff(() => k === "staffAll");
    if (k === "job") {
      const inputs = all('[name="staffId"]').filter(
        (el) => D.users.find((x) => x.id === el.value)?.job === id,
      );
      const next = inputs.some((x) => !x.checked);
      inputs.forEach((x) => (x.checked = next));
      return updateGroups();
    }
    if (k === "grade") {
      const boxes = all(".fx-room")
        .filter((x) => x.dataset.room.split("-")[0] === id)
        .flatMap((x) => all("[name=kidId]", x));
      const on = boxes.some((x) => !x.checked);
      boxes.forEach((x) => (x.checked = on));
      return updateGroups();
    }
    if (k === "allKids" || k === "noKids")
      return markStudents(() => k === "allKids");
    if (["question", "qRemove", "option", "optionRemove"].includes(k)) {
      draft = readQuestions();
      const [i, j] = id.split(":").map(Number);
      if (k === "question") draft.push(newQuestion());
      if (k === "qRemove") {
        if (draft.some((q) => q.parent === i))
          throw Error("이 질문을 사용하는 표시 조건을 먼저 변경하세요.");
        draft.splice(i, 1);
        draft.forEach((q) => {
          if (q.parent > i) q.parent--;
        });
      }
      if (k === "option") draft[i].options.push("");
      if (k === "optionRemove") draft[i].options.splice(j, 1);
      return drawQuestions();
    }
    if (k === "write") return write();
    if (k === "edit" || k === "copy") {
      copy = k === "copy";
      edit = { ...r, hasAnswers: !copy && r.hasAnswers };
      if (copy) year = String(new Date().getFullYear());
      return showPage("새 요청 만들기");
    }
    if (k === "answer" || k === "backCert") {
      if (k === "answer") selectedCerts = [];
      personal = true;
      onlyMissing = false;
      const next = id || certReturn;
      certReturn = "";
      return showPage("제출하기", next);
    }
    if (k === "newCert") {
      selectedCerts = checked("certId");
      certReturn = r.id;
      return showPage("이수증 등록");
    }
    if (k === "result") return showPage("집계", id);
    if (k === "manage") return showPage("요청 관리", id);
    if (k === "sent" || k === "received")
      return showPage(k === "sent" ? "보낸 요청" : "받은 요청");
    if (k === "bin") {
      showPage("보낸 요청");
      return perform("filter", "휴지통");
    }
    if (k === "filter") {
      $("fxActive").hidden = id === "휴지통";
      $("fxTrash").hidden = id !== "휴지통";
      for (const el of all("[data-stage]"))
        el.hidden = id !== "전체" && el.dataset.stage !== id;
      for (const el of all('[data-fx="filter"]'))
        el.classList.toggle("blue", el.dataset.id === id);
      return;
    }
    if (k === "delete" || k === "restore") {
      const target = [
        ...D.flow.mine,
        ...D.flow.managed,
        ...D.requests,
        ...D.flow.trash,
      ].find((x) => x.id === id);
      if (
        !confirm(
          target.title +
            "\n" +
            (k === "delete"
              ? "요청을 삭제하고 제출을 중단할까요? 30일 동안 복구할 수 있습니다. 개인 이수증은 유지됩니다."
              : "요청과 응답을 복구할까요?"),
        )
      )
        return;
      await api(k === "delete" ? "flowTrash" : "flowRestore", { id });
      page = "보낸 요청";
      return refresh();
    }
    if (k === "close") {
      const closed = !flowClosed_(r);
      if (!confirm(closed ? "제출을 마감할까요?" : "제출을 다시 열까요?"))
        return;
      await api("flowClose", { id, closed });
      return refresh();
    }
    if (k === "self" || k === "class" || k === "missing") {
      if (personal) selectedCerts = checked("certId");
      if (k === "missing") onlyMissing = !onlyMissing;
      else personal = k === "self";
      return response(r);
    }
    if (k === "batch" || k === "blank") {
      const value = $("batch" + id).value;
      if (!value) throw Error("일괄 적용할 선택지를 골라 주세요.");
      const updates = [];
      for (const x of r.own.filter((x) => x.student)) {
        const values = structuredClone(x.values || []);
        if (
          !applies_(r.questions[id], true, values) ||
          (k === "blank" && values[id]?.length)
        )
          continue;
        values[id] = [value];
        updates.push({
          id: x.id,
          values: answers_(r.questions, true, values).values,
        });
      }
      if (!updates.length) throw Error("적용할 학생이 없습니다.");
      if (
        !confirm(
          "학급 전체에서 조건에 맞는 " +
            updates.length +
            "명의 해당 응답을 ‘" +
            value +
            "’로 설정할까요?",
        )
      )
        return;
      await reply(r, updates, true);
      response(r);
      $("fxSaved").textContent = "✓ 일괄 저장 완료";
      return;
    }
    if (["send", "none", "withdraw"].includes(k)) return answerNow(r, k);
    if (k === "pending" || k === "failed") {
      const list = r.rows
        .filter((x) => x.state === (k === "pending" ? "미응답" : "미이수"))
        .map((x) => (x.student ? x.room + " " : "") + x.name);
      if (!list.length) return alert("해당하는 사람이 없습니다.");
      await navigator.clipboard.writeText(list.join(", "));
      return alert(list.length + "명 명단을 복사했습니다.");
    }
    if (k === "file" || k === "zip") return fileDownload(get(focusId), id);
    if (k === "excel" || k === "stats") return workbook(r, k === "stats");
  }
  async function guarded(work) {
    if (sending || busy) return;
    sending = true;
    try {
      await work();
    } catch (e) {
      if ($("fxSaved"))
        $("fxSaved").textContent =
          "저장되지 않았습니다. 변경한 응답을 다시 확인하세요.";
      alert(e.message || String(e));
    } finally {
      sending = false;
    }
  }
  app.addEventListener(
    "click",
    (e) => {
      const el = e.target.closest("[data-fx]");
      if (el) {
        e.preventDefault();
        guarded(() => perform(el.dataset.fx, el.dataset.id));
        return;
      }
      if (e.target.closest("[data-k]")) {
        edit = null;
        copy = false;
        certReturn = "";
        selectedCerts = [];
      }
    },
    true,
  );
  app.addEventListener("change", (e) => {
    const el = e.target;
    if (el.id === "year") {
      edit = null;
      copy = false;
      certReturn = "";
    }
    if (el.id === "upload" && $("fxNumber"))
      $("fxNumber").value = $("fxIssuer").value = "";
    if (!el.closest(".fx")) return;
    if (el.matches(".fx-mode,.fx-parent,.fx-scope")) {
      draft = readQuestions();
      drawQuestions();
      return;
    }
    if (el.name === "room")
      for (const box of all("[name=kidId]", el.closest(".fx-room")))
        box.checked = el.checked;
    if ($("fxGroups")) updateGroups();
    const person = el.closest(".fx-person");
    if (person) {
      const r = get(focusId),
        x = r.own.find((x) => x.id === person.dataset.person);
      const data = readPerson(person, r, x);
      if (x.student) {
        $("fxSaved").textContent = "저장 중…";
        guarded(() => reply(r, [data], true));
      }
    }
  });
  for (const type of ["dragover", "drop"])
    app.addEventListener(type, (e) => {
      if (!$("fxUpload") || !e.dataTransfer?.types.includes("Files")) return;
      e.preventDefault();
      if (type === "drop" && e.target.closest(".fx-drop"))
        $("fxUpload").files = e.dataTransfer.files;
    });
})();
