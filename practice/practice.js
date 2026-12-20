function school_(name) {
  return {
    name,
    open: true,
    users: [],
    kids: [],
    certs: [],
    requests: [],
    audit: [],
  };
}
function check_(x, msg = "접근할 수 없습니다") {
  if (!x) {
    const err = Error(msg);
    err.name = "SchoolError";
    throw err;
  }
}
function account_(s, name, job, room, last, role) {
  check_(
    name && /^\d{4}$/.test(last) && !s.users.some((x) => x.name === name),
    "이름 중복 또는 전화번호 끝 4자리 오류",
  );
  const u = {
    id: id_(),
    name,
    job,
    room,
    role,
    first: true,
    initialPin: true,
    password: hash_(String(last)),
  };
  s.users.push(u);
}
function run_(db, a, p, session) {
  const schools = db.schools,
    s = schools.find((x) => x.name === session.school);
  const me = s?.users.find((x) => x.id === session.id);
  check_(
    me &&
      !me.suspended &&
      me.password === session.version &&
      me.revision === session.revision &&
      !s.disabled,
    "다시 로그인하세요",
  );
  const admin = ["root", "admin"].includes(me.role),
    root = me.role === "root";
  const own = s.certs.filter((c) => c.owner === me.id);
  const q = s.requests.find((r) => r.id === p.id);
  const kids = s.kids.filter((k) => k.room === me.room && me.room);
  const canRead = me.files === true;
  function publicUser({ id, name, job, room, role, files, suspended }) {
    return { id, name, job, room, role, files, suspended };
  }
  function meta({ file, fingerprint, owner, ...c }) {
    return { ...c, owner };
  }
  function matches(r, u) {
    return s.certs.filter(
      (c) =>
        c.owner === u.id &&
        c.date >= r.start &&
        c.date <= r.end &&
        r.keys.some((k) =>
          [c.title, ...c.tags].some((x) =>
            x.replace(/\s/g, "").includes(k.replace(/\s/g, "")),
          ),
        ),
    );
  }
  function report(r) {
    const rows = [];
    for (const u of s.users.filter((x) => r.targets.includes(x.id))) {
      const ans = r.answers[u.id],
        base = { name: u.name, room: u.room };
      if (r.type === "학생 조사") {
        for (const k of s.kids.filter(
          (k) => k.room === u.room && k.year === r.year,
        )) {
          const values = studentValues_(r, ans, k.id);
          rows.push({
            values,
            ...base,
            student: k.name,
            no: k.no,
            value: values.every(Boolean) ? values.join(" · ") : "",
          });
        }
      } else if (r.type === "연수 조사") {
        const found = matches(r, u);
        rows.push({
          ...base,
          value:
            found.map((c) => c.title + " (" + c.date + ")").join(", ") ||
            ans ||
            "",
          files: r.original && canRead ? found.map((c) => c.file) : [],
        });
      } else
        rows.push({
          ...base,
          value: ans?.name || ans || "",
          files: ans?.id ? [ans] : [],
        });
    }
    return rows;
  }
  if (a === "view")
    return {
      school: s.name,
      me: publicUser(me),
      admin,
      root,
      schools: root
        ? schools.map((x) => ({
            name: x.name,
            count: x.users.length,
            disabled: x.disabled,
          }))
        : [],
      open: s.open,
      users: s.users.map(publicUser),
      kids: admin ? s.kids : kids,
      own,
      board: s.open
        ? s.certs
            .filter(
              (c) =>
                c.bundle &&
                s.users.some((u) => u.id === c.owner && !u.suspended),
            )
            .map(({ owner, title, date, hours, tags }) => ({
              owner,
              tags,
              title,
              date,
              hours,
            }))
        : [],
      requests: s.requests
        .filter((r) => r.creator === me.id || r.targets.includes(me.id))
        .map((r) => {
          const { answers, ...rest } = r;
          return {
            ...rest,
            rows: r.creator === me.id ? report(r) : null,
            answer: answers[me.id],
            hits: r.type === "연수 조사" ? matches(r, me).map(meta) : [],
          };
        }),
    };
  if (a === "school" && root) {
    check_(
      p.name && schools.length < 5 && !schools.some((x) => x.name === p.name),
      "학교명 중복 또는 5개교 초과",
    );
    const x = school_(p.name);
    schools.push(x);
    return account_(x, p.manager, "관리자", "", p.last, "admin");
  }
  if (a === "toggleSchool" && root) {
    const x = schools.find((x) => x.name === p.name);
    check_(x && x !== s);
    x.disabled = !x.disabled;
    return;
  }
  if (a === "visibility" && admin) {
    s.open = !s.open;
    return;
  }
  if (a === "reset" && admin) {
    const u = s.users.find((x) => x.id === p.id);
    check_(u && u.id !== me.id && u.role !== "root" && /^\d{4}$/.test(p.last));
    u.initialPin = true;
    u.password = hash_(String(p.last));
    u.first = true;
    return;
  }
  if (a === "suspend" && admin) {
    const u = s.users.find((x) => x.id === p.id);
    check_(u && u.role === "staff");
    u.suspended = !u.suspended;
    u.revision = id_();
    if (u.suspended) u.files = false;
    return;
  }
  if (a === "toggleRequest") {
    check_(q && q.creator === me.id);
    q.closed = !q.closed;
    return;
  }
  if (a === "permission" && admin) {
    const u = s.users.find((x) => x.id === p.id);
    check_(u && !u.suspended);
    u.files = !u.files;
    return;
  }
  if (a === "roster" && admin) {
    const student = p.target === "student",
      entries = student ? s.kids : s.users;
    const entry = entries.find((x) => x.id === p.id);
    check_(entry && (student || entry.role === "staff" || entry === me));
    const linked = student
      ? s.requests.some((r) =>
          Object.values(r.answers).some(
            (ans) =>
              ans?.[entry.id] ||
              Object.keys(ans).some((key) => key.startsWith(entry.id + ":")),
          ),
        )
      : s.requests.some(
          (r) => r.type === "학생 조사" && r.targets.includes(entry.id),
        );
    if (p.remove) {
      check_(student && !linked, "이미 응답한 학생은 삭제할 수 없습니다");
      entries.splice(entries.indexOf(entry), 1);
      return;
    }
    const [edit] = rosterRows_(
      s,
      student ? "kids" : "staff",
      entry.year,
      [student ? [p.room, p.no, p.name] : [p.name, p.job, p.room]],
      false,
      entry.id,
    );
    check_(!edit.error, edit.error);
    if (student) [p.room, p.no, p.name] = edit.row;
    else [p.name, p.job, p.room] = edit.row;
    check_(
      !linked || p.room === entry.room,
      "조사와 연결된 학급은 변경할 수 없습니다",
    );
    if (student) {
      check_(
        p.room &&
          p.no &&
          !entries.some(
            (x) =>
              x !== entry &&
              x.year === entry.year &&
              x.room === p.room &&
              String(x.no) === p.no,
          ),
        "학급 또는 번호 중복을 확인하세요",
      );
      entry.no = p.no;
    } else {
      check_(
        p.job && !entries.some((x) => x !== entry && x.name === p.name),
        "직종이나 이름 중복을 확인하세요",
      );
      entry.job = p.job;
    }
    entry.name = p.name;
    entry.room = p.room;
    return;
  }
  if ((a === "staff" || a === "kids") && admin) {
    check_(Array.isArray(p.rows) && p.rows.length > 0, "등록할 행이 없습니다");
    check_(
      a !== "kids" || (typeof p.year === "string" && /^20\d{2}$/.test(p.year)),
      "학년도를 확인하세요",
    );
    const checked = rosterRows_(s, a, p.year, p.rows);
    const bad = checked.findIndex((x) => x.error);
    if (bad >= 0) check_(false, bad + 1 + "행 · " + checked[bad].error);
    for (const { row } of checked) {
      if (a === "staff") account_(s, ...row, "staff");
      else {
        const [room, no, name] = row;
        s.kids.push({ room, no, name, year: p.year, id: id_() });
      }
    }
    return;
  }
  if (a === "cert") {
    const { title, date, hours, tags, bundle, file } = p;
    const canonical = (v) =>
      v.normalize("NFKC").replace(/\s/g, "").toLowerCase();
    const fingerprint =
      file?.data && typeof fingerprint_ === "function"
        ? fingerprint_(file.data)
        : undefined;
    check_(
      typeof title === "string" &&
        title.trim() &&
        date &&
        Array.isArray(tags) &&
        !own.some(
          (c) =>
            (fingerprint && c.fingerprint === fingerprint) ||
            (canonical(c.title) === canonical(title) && c.date === date),
        ),
      "과정명과 날짜를 확인하세요. 중복 등록은 불가능합니다.",
    );
    s.certs.push({
      owner: me.id,
      fingerprint,
      title: title.trim(),
      date,
      hours,
      tags,
      bundle: !!bundle,
      file: save_(s, file),
    });
    return;
  }
  if (a === "new" || a === "preview") {
    const { type, title, due, start, end, keys, original, options, year } = p;
    check_(title && due && (!original || canRead));
    check_(
      ["학생 조사", "연수 조사", "교직원 조사", "파일 제출"].includes(type) &&
        Array.isArray(options) &&
        Array.isArray(keys) &&
        Array.isArray(p.targets),
    );
    if (type === "연수 조사")
      check_(
        keys.length && keys.every((k) => k.trim()) && start <= end,
        "검색어나 기간을 확인하세요",
      );
    if (["학생 조사", "교직원 조사"].includes(type))
      check_(
        options.length &&
          options.every((v) => typeof v === "string" && v.trim()),
        "선택지를 확인하세요",
      );
    const questions =
      type === "학생 조사"
        ? p.questions || [{ label: title, choices: options }]
        : null;
    if (questions)
      check_(
        Array.isArray(questions) &&
          questions.length > 0 &&
          questions.every(
            ({ label, choices }) =>
              typeof label === "string" &&
              label.trim() &&
              Array.isArray(choices) &&
              choices.length &&
              choices.every((v) => typeof v === "string" && v.trim()) &&
              new Set(choices).size === choices.length,
          ) &&
          new Set(questions.map((q) => q.label)).size === questions.length,
        "질문과 선택지는 중복 없이 입력하세요",
      );
    const targets = s.users
      .filter(
        (x) =>
          !x.suspended &&
          p.targets.includes(x.id) &&
          (type !== "학생 조사" || x.room),
      )
      .map((x) => x.id);
    check_(targets.length, "대상자가 없습니다");
    const r = {
      id: id_(),
      creator: me.id,
      type,
      title,
      due,
      start,
      end,
      keys,
      original,
      options,
      year,
      targets,
      questions,
      answers: {},
    };
    if (a === "preview")
      return report({ ...r, original: false }).filter((x) => x.value).length;
    if (type === "학생 조사")
      check_(
        new Set(
          s.users.filter((x) => targets.includes(x.id)).map((x) => x.room),
        ).size === targets.length,
        "학급별 담임을 한 명씩 선택하세요",
      );
    s.requests.unshift(r);
    return;
  }
  if (a === "answer" && q?.targets.includes(me.id)) {
    check_(!q.closed, "제출이 마감되었습니다.");
    const v = p.value;
    if (q.type === "학생 조사") {
      const index = p.index ?? 0;
      check_(Number.isInteger(index) && index >= 0);
      check_(
        kids.some((k) => k.id === p.kid && k.year === q.year) &&
          questions_(q)[index]?.choices.includes(v),
      );
      const map = q.answers[me.id] || {};
      map[answerKey_(p.kid, index)] = v;
      q.answers[me.id] = map;
    } else if (q.type === "파일 제출") q.answers[me.id] = save_(s, p.file);
    else {
      check_(q.type === "연수 조사" ? v === "미이수" : q.options.includes(v));
      q.answers[me.id] = v;
    }
    return;
  }
  if (a === "download") {
    const files = [
      ...own.map((c) => c.file),
      ...s.requests.map((r) => r.answers[me.id]),
      ...s.requests
        .filter((r) => r.creator === me.id)
        .flatMap((r) => report(r).flatMap((x) => x.files || [])),
    ];
    const f = files.find((x) => x?.id === p.id && x?.name);
    check_(f);
    s.audit.push([new Date().toISOString(), me.id, p.id]);
    return read_(f);
  }
  check_(false);
}
function setPassword_(u, next) {
  check_(
    typeof next === "string" &&
      Array.from(next).length >= 8 &&
      Utilities.newBlob(next).getBytes().length <= 72,
    "새 비밀번호는 8자 이상 72바이트 이하로 입력하세요.",
  );
  u.password = hash_(next);
  u.first = false;
  delete u.initialPin;
}
function dispatch_(db, cache, commit, a, p, token) {
  if (a === "schools")
    return db.schools.filter((s) => !s.disabled).map((s) => s.name);

  if (a === "login") {
    const u = db.schools
      .find((s) => s.name === p.school && !s.disabled)
      ?.users.find((x) => x.name === p.name);
    check_(u && !u.suspended, "로그인 정보를 확인하세요");
    const key = "tries" + u.id,
      n = Number(cache.get(key) || 0);
    check_(n < 6, "15분 후 다시 시도하세요");
    cache.put(key, String(n + 1), 900);
    check_(
      !u.first || u.initialPin,
      "이전 버전에서 등록된 초기 계정입니다. 학교관리자에게 비밀번호 초기화를 요청하세요.",
    );
    check_(
      typeof p.pass === "string" &&
        (!u.first || /^\d{4}$/.test(p.pass)) &&
        bcrypt_().compareSync(p.pass, u.password),
      "로그인 정보를 확인하세요",
    );
    if (u.first) {
      if (p.next === undefined) {
        cache.remove(key);
        return { needsPassword: true };
      }
      setPassword_(u, p.next);
      commit();
    }
    cache.remove(key);
    token = id_() + id_();
    cache.put(
      "session" + token,
      JSON.stringify({
        school: p.school,
        id: u.id,
        version: u.password,
        revision: u.revision,
      }),
      10800,
    );
    return token;
  }
  const key = "session" + token,
    session = JSON.parse(cache.get(key) || "null");
  check_(session, "다시 로그인하세요");
  if (a === "logout") {
    cache.remove(key);
    return;
  }
  if (a === "changePassword") {
    const u = db.schools
      .find((s) => s.name === session.school && !s.disabled)
      ?.users.find((x) => x.id === session.id);
    check_(
      u &&
        !u.suspended &&
        u.revision === session.revision &&
        !u.first &&
        u.password === session.version,
      "다시 로그인하세요",
    );
    check_(
      typeof p.pass === "string" && bcrypt_().compareSync(p.pass, u.password),
      "현재 비밀번호를 확인하세요.",
    );
    setPassword_(u, p.next);
    commit();
    cache.remove(key);
    return;
  }
  const result = run_(db, a, p, session);
  if (!["view", "preview"].includes(a)) commit();
  return result ?? null;
}
// Practice uses a fresh, in-memory school for each page load.
const id_ = () => crypto.randomUUID().replaceAll("-", "");
const bcrypt_ = () => dcodeIO.bcrypt;
const hash_ = (value) => bcrypt_().hashSync(value, 8);
const Utilities = {
  newBlob: (v) => ({ getBytes: () => new TextEncoder().encode(v) }),
};
const store = new Map(),
  files = new Map();
const cache = {
  get(key) {
    const row = store.get(key);
    return row?.expires > Date.now() ? row.value : null;
  },
  put(key, value, seconds) {
    store.set(key, { value, expires: Date.now() + seconds * 1000 });
  },
  remove(key) {
    store.delete(key);
  },
};
function save_(s, f) {
  check_(
    !s.certs.some(
      (c) => c.owner === practiceSession && files.get(c.file.id) === f.data,
    ),
    "같은 이수증 파일이 이미 등록되어 있습니다.",
  );
  check_(
    f?.data && f.name && atob(f.data).length <= 10000000,
    "예시 파일을 확인하세요.",
  );
  const id = id_();
  files.set(id, f.data);
  return { id, name: f.name };
}
function read_(f) {
  return files.get(f.id);
}
const school = school_("가상가온초");
let practiceDB = { schools: [school] };
account_(school, "가상관리자", "교원", "", "1234", "root");
account_(school, "가상교사", "교원", "1-1", "1234", "staff");
account_(school, "가상담당자", "일반직", "", "1234", "staff");
school.users[2].files = true;
const current = String(new Date().getFullYear());
school.kids = [1, 2, 3].map((no) => ({
  id: id_(),
  name: "예시학생" + no,
  no,
  year: current,
  room: "1-1",
}));
const manager = school.users[2];
for (const [type, title] of [
  ["파일 제출", "1학년 평가계획"],
  ["연수 조사", "응급처치 이수 확인"],
]) {
  run_(
    practiceDB,
    "new",
    {
      type,
      title,
      year: current,
      due: current + "-12-31",
      start: current + "-01-01",
      end: current + "-12-31",
      keys: ["응급처치"],
      options: [],
      targets: [school.users[1].id],
      original: false,
    },
    { school: school.name, id: manager.id, version: manager.password },
  );
}
let practiceSession;
function practice(action, params, session) {
  practiceSession = action==="cert" && JSON.parse(cache.get("session" + session) || "null")?.id;
  const copy = structuredClone(practiceDB);
  return structuredClone(
    dispatch_(
      copy,
      cache,
      () => {
        practiceDB = copy;
      },
      action,
      params,
      session,
    ),
  );
}
