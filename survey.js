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

// Same checks for the import preview and the authoritative server write.
function rosterRows_(school, kind, year, rows, lab = false, editing = "") {
  const kids = kind === "kids";
  const existing = (
    kids ? school.kids.filter((x) => x.year === year) : school.users
  ).filter((x) => x.id !== editing);
  const names = new Set(existing.map((x) => x.name));
  const keys = new Set(existing.map((x) => x.room + "/" + Number(x.no)));
  return rows.map((input, i) => {
    const row = Array.isArray(input)
      ? input.map((x) =>
          typeof x === "string" || typeof x === "number"
            ? String(x).trim()
            : "",
        )
      : [];
    const [room, no, name] = kids ? row : [row[2], null, row[0]];
    const problem = (error) => ({ row, error });
    if (row.length !== (kids ? 3 : editing ? 3 : 4))
      return problem("열 개수를 확인하세요");
    if (!name || name.length > 40) return problem("이름을 확인하세요");
    if (room && !/^[1-6]-([1-9]|[1-9][0-9])$/.test(room))
      return problem("학급은 1-1 형식으로 입력하세요");
    if (lab && existing.length + i >= (kids ? 60 : 12))
      return problem("연습 공간의 학교별 한도를 초과했습니다");
    if (kids) {
      if (!room || !/^[0-9]{1,3}$/.test(no) || !Number(no))
        return problem("학급과 번호를 확인하세요");
      if (lab && !/^예시학생([1-9]|[1-5][0-9]|60)$/.test(name))
        return problem("예시학생1~60만 사용하세요");
      row[1] = String(Number(no));
      const key = room + "/" + row[1];
      if (keys.has(key)) return problem("학급과 번호가 중복됩니다");
      keys.add(key);
    } else {
      if (
        lab &&
        !/^가상교사([1-9]|10)$/.test(name) &&
        !(editing && name === "가상담당자")
      )
        return problem("가상교사1~10만 사용하세요");
      if (
        !row[1] ||
        row[1].length > 30 ||
        (lab && !["교원", "일반직", "교육공무직"].includes(row[1]))
      )
        return problem("직종을 확인하세요");
      if (!editing && (!/^\d{4}$/.test(row[3]) || (lab && row[3] !== "1234")))
        return problem(
          lab ? "초기 번호는 1234입니다" : "전화번호 끝 4자리를 확인하세요",
        );
      if (names.has(name)) return problem("로그인 이름이 중복됩니다");
      names.add(name);
    }
    return { row, error: "" };
  });
}
