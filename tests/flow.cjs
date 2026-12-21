const assert = require("node:assert/strict"),
  fs = require("node:fs"),
  vm = require("node:vm");
for (const release of ["Owner", "Code"]) {
  const c = {};
  vm.runInNewContext(
    fs.readFileSync("staff/" + release + ".gs.txt", "utf8"),
    c,
  );
  c.id_ = () => "request";
  c.read_ = (f) => f.id;
  const owner = { id: "1", role: "staff", files: true },
    member = { id: "2", role: "staff" },
    admin = { id: "3", role: "admin" };
  const s = {
    ...c.school_("A"),
    users: [owner, member, admin],
    certs: [{ owner: "2", title: "Other", number: "123", file: { id: "pdf" } }],
  };
  const act = (u, a, p = {}) =>
    c.run_(
      { schools: [s] },
      "flow" + a,
      { id: "request", version: 1, ...p },
      { id: u.id, school: "A" },
    );
  const request = {
    title: "Test",
    kind: "연수 이수증",
    year: "2026",
    due: "2099-01-01",
    targets: ["2"],
    note: "",
    uploads: [],
    original: true,
    id: "",
  };
  const criteria = {
    keys: "안전교육, 안전연수",
    start: "2024-01-01",
    end: "2026-12-31",
    hours: 15,
    mode: "단일 과정",
  };
  const auto = { ...request, original: false, criteria };
  assert.throws(() => act(owner, "Write", { ...auto, original: true }));
  assert.throws(() =>
    act(owner, "Write", {
      ...auto,
      criteria: { ...criteria, start: "2027-01-01" },
    }),
  );
  const sample = {
    owner: "2",
    title: "학교 안전 교육",
    date: "2023-12-31",
    hours: "15시간",
    file: { id: "old" },
  };
  s.certs.push(sample);
  act(owner, "Write", auto);
  const rowAuto = () => c.flowView_(s, owner, false).mine[0].rows[0];
  assert.equal(rowAuto().reason, "인정 기간 외");
  assert.throws(() =>
    act(member, "Answer", { rows: [{ id: "2", ids: ["old"] }] }),
  );
  c.save_ = (_, f) => f;
  const register = (id, date, hours) =>
    c.run_(
      { schools: [s] },
      "cert",
      { title: "안전연수" + id, date, hours, tags: [], file: { id } },
      { id: "2", school: "A" },
    );
  register("a", "2024-01-01", "7시간 30분");
  register("b", "2026-12-31", "450분");
  assert.equal(rowAuto().state, "미응답");
  criteria.mode = "합산";
  act(owner, "Write", { ...auto, id: "request" });
  assert.equal(rowAuto().certs.length, 2);
  criteria.mode = "시간 제한 없음";
  act(owner, "Write", { ...auto, id: "request", version: 2 });
  assert.equal(rowAuto().certs.length, 1);
  criteria.mode = "단일 과정";
  act(owner, "Write", { ...auto, id: "request", version: 3 });
  register("pass", "2025-05-05", "15시간");
  assert.equal(rowAuto().state, "이수");
  assert.equal(rowAuto().certs[0].date, "2025-05-05");
  assert.equal(rowAuto().files.length, 0);
  assert.throws(() => act(owner, "Read", { file: "pass" }));
  assert.equal(c.flowView_(s, owner, false).mine[0].matches, undefined);
  act(owner, "Close", { closed: true });
  register("late", "2026-10-01", "20시간");
  assert.equal(rowAuto().certs[0].date, "2025-05-05");
  const target = { id: "pass", previous: "" };
  assert.throws(() => act(admin, "CertDelete", target));
  assert.throws(() => act(owner, "CertNumber", { ...target, number: "bad" }));
  act(member, "CertNumber", { ...target, number: "TEST-1" });
  assert.equal(rowAuto().certs[0].number, "TEST-1");
  assert.throws(() => act(member, "CertDelete", target));
  act(member, "CertDelete", { ...target, previous: "TEST-1" });
  assert.equal(rowAuto().state, "미응답");
  assert.equal(s.retired[0].files[0].id, "pass");
  s.certs.length = 1;
  s.flows = [];
  assert.throws(() => act(member, "Write", request));
  act(owner, "Write", request);
  const answer = { rows: [{ id: "2", ids: ["pdf"] }] };
  assert.throws(() => act(owner, "Answer", answer));
  act(member, "Answer", answer);
  assert.equal(act(owner, "Read", { file: "pdf" }), "pdf");
  owner.files = false;
  assert.throws(() => act(owner, "Read", { file: "pdf" }));
  assert.throws(() => act(admin, "Read", { file: "pdf" }));
  const row = c.flowView_(s, owner, false).mine[0].rows[0];
  assert.equal(row.certs[0].number, "123");
  assert.equal(row.files.length, 0);
  assert.throws(() => act(member, "Trash"));
  act(admin, "Trash");
  assert.throws(() => act(member, "Answer", answer));
  act(owner, "Restore");
  assert.equal(c.flowView_(s, owner, false).mine[0].rows[0].state, "이수");
  act(owner, "Close", { closed: true });
  assert.throws(() => act(member, "Answer", answer));
  act(owner, "Trash");
  s.bin[0].deleted = 1;
  c.flowSweep_({ schools: [s] });
  assert.equal(s.bin.length, 0);
  assert.equal(s.certs.length, 1);
  console.log(release, "permissions and lifecycle passed");
}
