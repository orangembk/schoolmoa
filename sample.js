const demo = (() => {
  const id_ = () => crypto.randomUUID();
  function sampleSchool() {
    const s = { name: "가온초등학교", open: true, certs: [] };
    const u = {
      id: "1",
      name: "김하늘",
      job: "교원",
      room: "4-2",
      role: "root",
      files: true,
    };
    s.users = [u, { id: "2", name: "이서진", job: "일반직", role: "staff" }];
    s.kids = Array.from({ length: 24 }, (_, i) => ({
      year,
      room: "4-2",
      id: id_(),
      no: i + 1,
      name: "학생 " + (i + 1),
    }));
    s.requests = ["파일 제출", "학생 조사", "연수 조사"].map((type, i) => ({
      creator: i === 1 ? "1" : "2",
      targets: ["1"],
      type,
      title: [
        "2학기 학년별 평가계획",
        "체육대회 단체복 사이즈",
        "심폐소생술 실습 연수",
      ][i],
      year,
      due: new Date(Date.now() + i * 3 * 86400000).toISOString().slice(0, 10),
      keys: ["심폐소생술"],
      start: year + "-01-01",
      end: year + "-12-31",
      options: ["130", "140", "150", "160", "170"],
      answers:
        i === 1
          ? {
              1: Object.fromEntries(
                s.kids
                  .slice(0, 20)
                  .map((k, j) => [k.id, String(130 + (j % 4) * 10)]),
              ),
            }
          : {},
      id: id_(),
    }));
    const trip = {
      ...s.requests[1],
      id: id_(),
      title: "현장체험학습 준비 조사",
      targets: ["1", "3", "4"],
      questions: [
        {
          label: "단체복 사이즈",
          choices: ["130", "140", "150", "160", "170"],
        },
        { label: "점심 메뉴", choices: ["돈가스", "비빔밥", "샌드위치"] },
      ],
      answers: {},
    };
    for (const [index, room] of ["4-2", "4-1", "5-1"].entries()) {
      const id = ["1", "3", "4"][index];
      if (index) {
        s.users.push({
          id,
          room,
          name: ["", "한지우", "박서윤"][index],
          job: "교원",
          role: "staff",
        });
        s.kids.push(
          ...s.kids.slice(0, 24).map((k) => ({ ...k, id: id_(), room })),
        );
      }
      const map = (trip.answers[id] = {});
      for (const k of s.kids.filter((k) => k.room === room)) {
        if (k.no < 23 + index)
          map[k.id] = trip.questions[0].choices[(k.no + index) % 5];
        if (k.no < 21 + index)
          map[answerKey_(k.id, 1)] =
            trip.questions[1].choices[(k.no + index) % 3];
      }
    }
    s.requests.push(trip);
    return s;
  }

  let school;
  const files = new Map();
  function attachment({ name, data }) {
    const id = id_();
    files.set(id, data);
    return { id, name };
  }
  function startSample() {
    school = sampleSchool();
    school.certs = ["1", "2", "3"].map((owner, i) => ({
      owner,
      title: (i === 1 ? "일반직" : "교원") + " 법정꾸러미 (예시)",
      date: year + "-03-12",
      hours: "15시간",
      tags: ["학교 안전", "아동학대 예방"],
      bundle: true,
      file: attachment({
        name: "sample.txt",
        data: btoa("SchoolMoa sample only - not a certificate."),
      }),
    }));
  }
  function hits(r, id) {
    return school.certs.filter(
      (c) =>
        c.owner === id &&
        c.date >= r.start &&
        c.date <= r.end &&
        r.keys.some((key) =>
          [c.title, ...c.tags].some((t) =>
            t.replaceAll(" ", "").includes(key.replaceAll(" ", "")),
          ),
        ),
    );
  }
  function results(r) {
    return school.users
      .filter((u) => r.targets.includes(u.id))
      .flatMap((u) => {
        const base = { room: u.room, name: u.name },
          answer = r.answers[u.id];
        if (r.type === "학생 조사")
          return school.kids
            .filter((k) => k.room === u.room && k.year === r.year)
            .map((k) => {
              const values = studentValues_(r, answer, k.id);
              return {
                ...base,
                student: k.name,
                no: k.no,
                values,
                value: values.every(Boolean) ? values.join(" · ") : "",
              };
            });
        if (r.type === "연수 조사") {
          const matched = hits(r, u.id);
          return {
            ...base,
            value: matched.map((c) => c.title).join(", ") || answer || "",
            files: r.original ? matched.map((c) => c.file) : [],
          };
        }
        return {
          ...base,
          value: answer?.name || answer || "",
          files: answer?.id ? [answer] : [],
        };
      });
  }
  function demo(a, p) {
    if (a === "schools") return ["가온초등학교"];
    if (a === "login") {
      startSample();
      return "sample";
    }
    if (a === "logout") {
      files.clear();
      school = null;
      return;
    }
    const s = school;
    switch (a) {
      case "view":
        return {
          school: s.name,
          me: s.users[0],
          users: s.users,
          kids: s.kids,
          admin: true,
          root: false,
          open: s.open,
          own: s.certs.filter((c) => c.owner === "1"),
          board: s.certs.filter((c) => c.bundle),
          requests: s.requests.map((r) => ({
            ...r,
            answer: r.answers["1"],
            rows: r.creator === "1" ? results(r) : null,
            hits: r.type === "연수 조사" ? hits(r, "1") : [],
          })),
        };
      case "visibility":
        s.open = !s.open;
        return;
      case "cert":
        if(s.certs.some(c=>c.owner==="1" && ((c.title.replace(/\s/g,"")===p.title.replace(/\s/g,"") && c.date===p.date)||files.get(c.file.id)===p.file.data)))throw Error("이미 등록된 이수증입니다.");
        s.certs.unshift({ ...p, owner: "1", file: attachment(p.file) });
        return;
      case "download":
        return files.get(p.id);
      case "preview":
        return results({ ...p, answers: {} }).filter((row) => row.value).length;
      case "new":
        if (!p.targets.length) throw Error("대상자를 선택하세요.");
        if (
          p.type === "학생 조사" &&
          p.targets.some((id) => !s.users.find((u) => u.id === id)?.room)
        )
          throw Error("담당 학급이 있는 교직원을 선택하세요.");
        s.requests.unshift({ ...p, creator: "1", id: id_(), answers: {} });
        return;
      case "answer": {
        const answers = s.requests.find((r) => r.id === p.id).answers;
        if (p.kid) {
          answers["1"] ??= {};
          answers["1"][answerKey_(p.kid, p.index)] = p.value;
        } else answers["1"] = p.file ? attachment(p.file) : p.value;
        return;
      }
      default:
        throw Error("체험판에서는 사용할 수 없는 기능입니다.");
    }
  }
  return demo;
})();
