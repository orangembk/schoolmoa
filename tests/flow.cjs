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
    certs: [{ owner: "2", number: "123", file: { id: "pdf" } }],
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
