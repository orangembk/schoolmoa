function flowPerson_(s, person) {
  if (!person.student) return person.id;
  const teachers = s.users.filter(
    (u) => !u.suspended && u.room && u.room === person.room,
  );
  return teachers.length === 1 ? teachers[0].id : null;
}
function flowRow_(s, r, x, original) {
  const match = r.matches?.[x.id];
  const answer = match?.ids.length ? match : r.replies[x.id],
    row = { ...x, at: answer?.at || "", state: "미응답", files: [] };
  if (match) row.reason = match.reason;
  if (!answer) return row;
  if (r.kind === "설문 조사") {
    const { values, complete } = answers_(
      r.questions,
      x.student,
      answer.values,
    );
    row.values = values;
    if (complete) row.state = "응답 완료";
  } else if (r.kind === "일반 파일") {
    row.state = "제출";
    row.files = answer.files;
  } else {
    row.certs = s.certs
      .filter((c) => c.owner === x.id && answer.ids.includes(c.file.id))
      .map((c) => {
        if (original) row.files.push(c.file);
        return {
          id: original ? c.file.id : undefined,
          title: c.title,
          date: c.date,
          hours: c.hours,
          number: c.number || "",
          issuer: c.issuer || "",
        };
      });
    row.state = answer.none ? "미이수" : row.certs.length ? "이수" : "미응답";
  }
  return row;
}
function flowView_(s, me, admin) {
  const mine = [],
    trash = [],
    managed = [];
  const summary = (r) => ({
    id: r.id,
    title: r.title,
    kind: r.kind || r.type,
    year: r.year,
    creator: r.creator,
    deleted: r.deleted,
  });
  for (const r of s.flows || []) {
    const owner = r.creator === me.id;
    if (admin && !owner) managed.push(summary(r));
    const own = r.people.filter((x) => flowPerson_(s, x) === me.id);
    if (!owner && !own.length) continue;
    const { people, replies, matches, ...meta } = r;
    const rows = owner
      ? people.map((x) => flowRow_(s, r, x, r.original && me.files === true))
      : [];
    mine.push({
      ...meta,
      rows,
      own: own.map((x) => flowRow_(s, r, x, true)),
      hasAnswers: owner && !!Object.keys(replies).length,
    });
  }
  if (admin)
    for (const r of s.requests)
      if (r.creator !== me.id) managed.push(summary(r));
  for (const r of s.bin || [])
    if ((admin || r.creator === me.id) && Date.now() - r.deleted < 2592000000)
      trash.push(summary(r));
  const directory = s.kids.map((k) => ({
    id: k.id,
    year: k.year,
    room: k.room,
    no: k.no,
  }));
  return {
    certManage: true,
    autoTraining: true,
    moderation: admin && !!s.rootModeration,
    mine,
    managed,
    trash,
    directory,
    bytes: admin ? flowFiles_(s).reduce((n, f) => n + (f.bytes || 0), 0) : 0,
  };
}
function flowFiles_(s) {
  const all = [...s.certs.map((c) => c.file)];
  for (const r of [...s.requests, ...(s.flows || []), ...(s.bin || [])])
    all.push(...flowOwned_(r));
  return all.filter(Boolean);
}
function flowOwned_(r) {
  if (!r.kind)
    return r.type === "파일 제출"
      ? Object.values(r.answers).filter((f) => f?.id)
      : [];
  return [...r.refs, ...Object.values(r.replies).flatMap((a) => a.files || [])];
}
function flowText_(x, n = 200) {
  check_(
    typeof x === "string" && x.length <= n,
    "입력 내용의 길이를 확인하세요.",
  );
  return x.trim();
}
function flowQuestions_(list) {
  check_(
    Array.isArray(list) && list.length && list.length <= 40,
    "질문은 1~40개까지 등록하세요.",
  );
  const out = [];
  for (const raw of list) {
    const { scope, mode, parent } = raw,
      label = flowText_(raw.label);
    check_(
      label &&
        ["전체", "학생", "교직원"].includes(scope) &&
        ["단일 선택", "복수 선택", "직접 입력"].includes(mode),
      "질문과 응답 방식을 확인하세요.",
    );
    const options =
      mode === "직접 입력" ? [] : raw.options.map((o) => flowText_(o, 100));
    check_(
      mode === "직접 입력" ||
        (options.length &&
          options.length <= 100 &&
          options.every(Boolean) &&
          new Set(options).size === options.length),
      "선택지를 입력하고 중복을 제거하세요.",
    );
    const prev = out[parent];
    check_(
      parent === -1 ||
        (Number.isInteger(parent) &&
          prev &&
          prev.options.includes(raw.when) &&
          (prev.scope === "전체" || prev.scope === scope)),
      "조건에 사용할 이전 질문과 선택지를 확인하세요.",
    );
    out.push({
      label,
      scope,
      mode,
      required: !!raw.required,
      options,
      exclude: options.filter((o) => raw.exclude.includes(o)),
      parent,
      when: parent === -1 ? "" : raw.when,
    });
  }
  return out;
}
function flowSave_(s, items) {
  check_(
    Array.isArray(items) &&
      items.length <= 20 &&
      items.every(
        (f) =>
          typeof f.name === "string" &&
          typeof f.data === "string" &&
          f.data.length,
      ),
    "파일을 확인하세요.",
  );
  check_(
    items.reduce((n, f) => n + f.data.length, 0) <= 13333400,
    "한 번에 합계 10MB까지 첨부할 수 있습니다.",
  );
  return items.map((f) => ({
    ...save_(s, f),
    bytes: Math.floor(f.data.length * 0.75),
  }));
}
function flowAction_(s, me, admin, a, p) {
  const list = s.flows || (s.flows = []),
    bin = s.bin || (s.bin = []);
  const r = list.find((x) => x.id === p.id);
  const now = Date.now(),
    stamp = new Date(now).toISOString();
  const audit = (act, id) => s.audit.push([stamp, me.id, act, id]);
  const retire = (arr) => {
    if (arr.length)
      (s.retired || (s.retired = [])).push({ at: now, files: arr });
  };
  if (a === "flowCertDelete" || a === "flowCertNumber") {
    const index = s.certs.findIndex(
      (c) => c.owner === me.id && c.file?.id === p.id,
    );
    check_(index >= 0, "본인의 이수증을 다시 선택하세요.");
    const cert = s.certs[index];
    check_(
      (cert.number || "") === p.previous,
      "이수번호가 변경됐습니다. 새로고침하세요.",
    );
    const remove = a === "flowCertDelete";
    if (remove) {
      s.certs.splice(index, 1);
      retire([cert.file]);
    } else {
      const value = flowText_(p.number);
      check_(value && !/[\r\n]/.test(value), "이수번호를 한 줄로 입력하세요.");
      cert.number = value;
    }
    for (const req of [...list, ...bin]) {
      if (
        req.kind !== "연수 이수증" ||
        (!req.people.some((x) => x.id === me.id) && !req.replies[me.id])
      )
        continue;
      const reply = req.replies[me.id];
      if (remove && reply?.ids?.includes(p.id)) {
        reply.ids = reply.ids.filter((id) => id !== p.id);
        if (!reply.ids.length) delete req.replies[me.id];
      }
      if (!req.criteria) continue;
      if (!flowClosed_(req)) flowAssess_(s, req, me.id);
      else if (remove && req.matches?.[me.id]?.ids.includes(p.id))
        req.matches[me.id] = { ids: [], reason: "이수증 삭제" };
    }
    audit(a, p.id);
    return true;
  }
  if (a === "flowDelegate") {
    check_(admin);
    s.rootModeration = p.enabled === true;
    audit(a, String(s.rootModeration));
    return true;
  }
  if (a === "flowTrash" || a === "flowRestore") {
    const source = a === "flowRestore" ? bin : r ? list : s.requests;
    const old = source.find((x) => x.id === p.id);
    check_(old && (admin || old.creator === me.id));
    if (a === "flowRestore")
      check_(now - old.deleted < 2592000000, "복구 기간이 지났습니다.");
    source.splice(source.indexOf(old), 1);
    if (a === "flowRestore") {
      delete old.deleted;
      if (old.criteria && !flowClosed_(old)) flowAssess_(s, old);
      (old.kind ? list : s.requests).unshift(old);
    } else {
      old.deleted = now;
      bin.unshift(old);
    }
    audit(a, old.id);
    return true;
  }
  if (a === "flowWrite") {
    check_(
      !p.id || (r && r.creator === me.id && p.version === r.version),
      "요청이 변경되었습니다. 다시 열어 주세요.",
    );
    const title = flowText_(p.title),
      note = flowText_(p.note, 5000),
      year = r ? r.year : p.year,
      kind = p.kind;
    check_(
      title &&
        /^20\d\d$/.test(year) &&
        /^20\d\d-\d\d-\d\d$/.test(p.due) &&
        Number.isFinite(Date.parse(p.due)) &&
        ["일반 파일", "연수 이수증", "설문 조사"].includes(kind),
      "제목과 마감일을 확인하세요.",
    );
    const questions = kind === "설문 조사" ? flowQuestions_(p.questions) : [];
    check_(
      !r?.criteria || p.criteria !== undefined,
      "새로고침 후 다시 수정하세요.",
    );
    const criteria =
      kind === "연수 이수증" && p.criteria ? flowCriteria_(p.criteria) : null;
    check_(
      !criteria || !p.original,
      "자동 확인에서는 원본을 요청할 수 없습니다.",
    );
    check_(
      !r || !Object.keys(r.replies).length || !!criteria === !!r.criteria,
      "응답이 있으면 자동 확인 여부를 변경할 수 없습니다.",
    );
    const original = kind === "연수 이수증" && !!p.original;
    check_(!original || me.files === true, "원본 요청 권한이 없습니다.");
    if (r && Object.keys(r.replies).length) {
      check_(
        r.kind === kind && (!original || r.original),
        "응답이 있는 요청은 유형 변경이나 원본 요청 추가가 불가능합니다.",
      );
      r.questions.forEach((old, i) => {
        const q = questions[i];
        check_(
          q &&
            ["label", "scope", "mode", "required", "parent", "when"].every(
              (k) => old[k] === q[k],
            ) &&
            old.options.every((o) => q.options.includes(o)),
          "응답 후에는 기존 질문을 유지하고 질문·선택지만 추가하세요.",
        );
      });
    }
    check_(Array.isArray(p.targets));
    const ids = new Set(p.targets);
    const people = s.users
      .filter((u) => ids.has(u.id) && !u.suspended)
      .map((u) => ({
        id: u.id,
        name: u.name,
        job: u.job === "교사" ? "교원" : u.job,
        room: u.room,
        student: false,
      }));
    if (kind === "설문 조사")
      for (const k of s.kids.filter((k) => k.year === year && ids.has(k.id))) {
        const row = {
          id: k.id,
          room: k.room,
          no: k.no,
          name: k.name,
          student: true,
        };
        check_(flowPerson_(s, row), k.room + " 담임을 한 명 지정하세요.");
        people.push(row);
      }
    check_(
      people.length && people.length === ids.size,
      "제출 대상과 학년도를 확인하세요.",
    );
    if (questions.length)
      check_(
        people.every((x) => questions.some((q) => applies_(q, x.student, []))),
        "각 대상에게 조건 없이 표시되는 질문이 필요합니다.",
      );
    const keep = (r?.refs || []).filter((f) => p.keep.includes(f.id));
    const refs = keep.concat(flowSave_(s, p.uploads));
    if (r) retire(r.refs.filter((f) => !keep.includes(f)));
    const data = {
      title,
      note,
      kind,
      year,
      original,
      criteria,
      matches: null,
      questions,
      due: p.due,
      people,
      refs,
      version: (r?.version || 0) + 1,
    };
    if (r) Object.assign(r, data);
    else
      list.unshift({
        ...data,
        id: id_(),
        creator: me.id,
        replies: {},
        closed: false,
      });
    flowAssess_(s, r || list[0]);
    audit(a, r?.id || list[0].id);
    return r?.id || list[0].id;
  }
  check_(r, "요청을 찾을 수 없습니다.");
  const owner = r.creator === me.id;
  if (a === "flowClose") {
    check_(owner);
    r.closed = !!p.closed;
    if (!r.closed) check_(!flowClosed_(r), "마감일을 먼저 연장하세요.");
    if (!r.closed) flowAssess_(s, r);
    audit(a, r.id);
    return true;
  }
  if (a === "flowRead") {
    const own = r.people.filter((x) => flowPerson_(s, x) === me.id);
    check_(owner || own.length);
    const allowed = [
      ...r.refs,
      ...(owner ? r.people : own).flatMap(
        (x) =>
          flowRow_(s, r, x, x.id === me.id || (r.original && me.files === true))
            .files,
      ),
    ];
    const file = allowed.find((f) => f.id === p.file);
    check_(file);
    audit("원본 다운로드", file.id);
    return read_(file);
  }
  check_(
    a === "flowAnswer" && !flowClosed_(r) && r.version === p.version,
    "마감되었거나 변경된 요청입니다. 다시 열어 주세요.",
  );
  check_(
    Array.isArray(p.rows) && p.rows.length && p.rows.length <= r.people.length,
  );
  for (const raw of p.rows) {
    const person = r.people.find((x) => x.id === raw.id);
    check_(person && flowPerson_(s, person) === me.id);
    if (r.criteria)
      check_(
        !r.matches[person.id].ids.length &&
          (raw.none === true || raw.withdraw === true),
        "자동 확인 결과를 확인하세요.",
      );
    const old = r.replies[person.id];
    const answer = { at: stamp };
    if (raw.withdraw) {
      retire(old?.files || []);
      delete r.replies[person.id];
      continue;
    }
    if (r.kind === "설문 조사") {
      const cleaned = answers_(r.questions, person.student, raw.values);
      check_(person.student || cleaned.complete, "필수 질문에 응답해 주세요.");
      answer.values = cleaned.values;
    } else if (r.kind === "일반 파일") {
      const keep = (old?.files || []).filter((f) => raw.keep.includes(f.id));
      answer.files = keep.concat(flowSave_(s, raw.uploads));
      check_(answer.files.length, "파일을 첨부하세요.");
      retire((old?.files || []).filter((f) => !keep.includes(f)));
    } else {
      answer.none = !!raw.none;
      answer.ids = answer.none
        ? []
        : s.certs
            .filter((c) => c.owner === me.id && raw.ids.includes(c.file.id))
            .map((c) => c.file.id);
      for (const entry of raw.numbers || []) {
        const cert = s.certs.find(
          (c) =>
            c.owner === me.id &&
            c.file.id === entry.id &&
            answer.ids.includes(entry.id),
        );
        check_(cert && !cert.number);
        cert.number = flowText_(entry.number);
      }
      check_(answer.none || answer.ids.length, "본인의 이수증을 선택하세요.");
    }
    r.replies[person.id] = answer;
  }
  return true;
}
// Only the private owner route supplies a list of schools.
function flowDelegated_(schools) {
  return schools
    .filter((s) => s.rootModeration && !s.disabled)
    .flatMap((s) =>
      [
        ...s.requests,
        ...(s.flows || []),
        ...(s.bin || []).filter((r) => Date.now() - r.deleted < 2592000000),
      ].map((r) => ({
        school: s.name,
        title: r.title,
        id: r.id,
        deleted: !!r.deleted,
      })),
    );
}

// Keep the decision at closing time. Never expose the school-wide match map.
function flowDate_(v) {
  return (
    typeof v === "string" &&
    /^20\d\d-\d\d-\d\d$/.test(v) &&
    Number.isFinite(Date.parse(v)) &&
    new Date(v).toISOString().slice(0, 10) === v
  );
}
function flowCriteria_(p) {
  const { start, end, mode } = p;
  check_(
    flowDate_(start) && flowDate_(end) && start <= end,
    "이수 인정 기간을 확인하세요.",
  );
  check_(
    ["단일 과정", "합산", "시간 제한 없음"].includes(mode),
    "인정 방식을 선택하세요.",
  );
  const hours = mode === "시간 제한 없음" ? 0 : Number(p.hours);
  check_(
    mode === "시간 제한 없음" ||
      (Number.isFinite(hours) && hours >= 0.01 && hours <= 10000),
    "최소 이수 시간을 확인하세요.",
  );
  const keys = flowText_(p.keys, 250)
    .split(/[,，\n]/)
    .map((x) => x.trim())
    .filter(Boolean);
  check_(
    keys.length &&
      keys.length <= 10 &&
      keys.every((x) => x.replace(/\s/g, "").length >= 2),
    "과정명 검색어를 두 글자 이상으로 1~10개 입력하세요.",
  );
  return { start, end, mode, hours, keys: keys.join(", ") };
}
function flowMinutes_(value) {
  const text = String(value).replace(/\s/g, "");
  const h = text.match(/^(\d+(?:\.\d+)?)(?:시간(?:([0-5]?\d)분)?|h)?$/i);
  if (h) return Number(h[1]) * 60 + Number(h[2] || 0);
  return /^\d+분$/.test(text) ? parseInt(text, 10) : 0;
}
function flowAssess_(s, r, only) {
  if (!r?.criteria) return;
  const { start, end, keys, hours, mode } = r.criteria;
  const norm = (x) =>
    String(x || "")
      .replace(/\s/g, "")
      .toLowerCase();
  const terms = keys.split(", ").map(norm);
  const byOwner = new Map();
  for (const c of s.certs) {
    if (
      (only && c.owner !== only) ||
      !c.file ||
      !terms.some((t) => norm(c.title).includes(t))
    )
      continue;
    if (!byOwner.has(c.owner)) byOwner.set(c.owner, []);
    byOwner.get(c.owner).push(c);
  }
  if (!only) r.matches = {};
  for (const x of r.people) {
    if (only && x.id !== only) continue;
    const all = byOwner.get(x.id) || [],
      seen = new Set();
    const valid = all
      .filter((c) => flowDate_(c.date) && start <= c.date && c.date <= end)
      .sort((a, b) => b.date.localeCompare(a.date));
    const ids = [];
    let minutes = 0;
    for (const c of valid) {
      const m = flowMinutes_(c.hours);
      const key = c.number ? norm(c.issuer) + "#" + norm(c.number) : c.file.id;
      if ((hours && (!m || !Number.isFinite(m))) || seen.has(key)) continue;
      if (mode === "단일 과정" && m + 1e-8 < hours * 60) continue;
      seen.add(key);
      ids.push(c.file.id);
      minutes += m;
      if (minutes + 1e-8 >= hours * 60) break;
    }
    const passed = ids.length && minutes + 1e-8 >= hours * 60;
    r.matches[x.id] = {
      ids: passed ? ids : [],
      reason: passed
        ? "자동 인정"
        : valid.length
          ? "시간 부족 또는 확인 필요"
          : all.length
            ? "인정 기간 외"
            : "일치 이력 없음",
    };
  }
}
