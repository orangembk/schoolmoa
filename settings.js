// Use the same controls on the owner site and both practice sites.
// Keep the existing independent school-list screen and roster editor.
(() => {
  const previousManage = manage;
  const labels = {
    visibility: ["법정꾸러미 현황", "숨김", "교내 공개"],
    suspend: ["계정", "사용 중지", "사용 중"],
    permission: ["이수증 원본 요청", "권한 없음", "허용"],
  };

  function control(key, active, user, lock = "") {
    const [title, off, on] = labels[key];
    const name = user ? user.name + " " : "";
    const current = active ? on : off;
    return `<div class="setting-line">
      <span>${title}</span>
      <button class="setting-switch" type="button" role="switch"
        data-k="${key}" data-v="${E(user?.id)}"
        aria-label="${E(name + title)}" aria-checked="${!!active}"
        ${lock ? 'disabled title="'+E(lock)+'"' : ""}>
        <span>${current}</span><i aria-hidden="true"></i>
      </button>
    </div>`;
  }

  function account(u) {
    const role = { root: "총괄 관리자", admin: "학교 관리자", staff: "교직원" }[u.role];
    const reset = !document.body.hasAttribute("data-fixed-pin") && u.id !== D.me.id && u.role !== "root"
      ? action(u.resetReady === false ? "초기번호 등록" : "비밀번호 초기화",
          typeof u.resetReady === "boolean" ? "resetSaved" : "reset", u.id) : "";
    const managed = u.role !== "staff";
    return `<div class="setting-account">
      <div class="setting-person"><strong>${E(u.name)}</strong>
      <small>${E([role, u.job, u.room].filter(Boolean).join(" · "))}</small></div>
      ${control("suspend", !u.suspended, u, managed ? "관리자 계정은 중지할 수 없습니다." : "")}
      ${control("permission", !u.suspended && u.files, u, u.suspended ? "계정 사용을 먼저 켜세요." : "")}
      <div class="setting-reset">${reset}</div>
    </div>`;
  }

  manage = function () {
    if (page !== "학교 관리" || !D.admin) return previousManage();
    return card('<div class="setting-visibility">' + control("visibility", D.open) +
      '<p>교내 공개 시 같은 학교 교직원이 현황을 볼 수 있습니다. 이수증 원본은 공개되지 않습니다.</p></div>') +
      roster() +
      card('<h3>계정 및 이수증 원본 권한</h3>' +
        '<p>스위치 옆 문구는 현재 상태입니다. 관리자 계정은 중지할 수 없습니다.</p>' +
        D.users.map(account).join(""));
  };

  function question(key, u, active) {
    if (key === "visibility") return active
      ? "법정꾸러미 현황을 교내에서 숨길까요? 개인 기록과 요청 결과는 유지됩니다."
      : "법정꾸러미 현황을 같은 학교 교직원에게 공개할까요?";
    if (key === "suspend") return active
      ? u.name+"님의 계정을 중지할까요? 로그인과 원본 요청 권한이 해제되며 기존 기록은 유지됩니다."
      : u.name+"님의 계정 사용을 재개할까요? 원본 요청 권한은 별도로 켜야 합니다.";
    return u.name+"님의 이수증 원본 요청 권한을 "+(active ? "해제할까요?" : "허용할까요?");
  }

  // These APIs toggle on the server. Never flip the display before reading it back.
  let pending = false;
  app.addEventListener("click", async (event) => {
    const reset = event.target.closest('[data-k="resetSaved"]');
    if (reset) {
      event.stopImmediatePropagation();
      if (pending || busy) return;
      const user = D.users.find(u => u.id === reset.dataset.v);
      if (!user) return;
      const params = { id: user.id };
      if (!user.resetReady) {
        const last = prompt(user.name + "님의 기존 초기번호가 남아 있지 않습니다. 전화번호 끝 4자리를 한 번 등록하세요. 현재 비밀번호는 유지됩니다.");
        if (last === null) return;
        if (!/^\d{4}$/.test(last)) return alert("숫자 4자리를 입력하세요.");
        params.last = last;
      } else if (!confirm(user.name + "님의 비밀번호를 등록된 전화번호 끝 4자리로 초기화할까요? 기존 로그인은 종료됩니다.")) return;
      pending = true;
      try {
        await api(user.resetReady ? "reset" : "registerResetPin", params);
        alert(user.resetReady ? "초기화했습니다. 다음 로그인에서 새 비밀번호를 설정하세요." : "초기번호를 등록했습니다. 이제 비밀번호 초기화 버튼을 사용할 수 있습니다.");
        await refresh();
      } catch (error) { err(error); }
      finally { pending = false; }
      return;
    }
    const button = event.target.closest(".setting-switch");
    if (!button) return;
    event.stopImmediatePropagation();
    if (pending || busy || button.disabled) return;
    const { k, v } = button.dataset;
    const active = button.getAttribute("aria-checked") === "true";
    const user = D.users.find(u => u.id === v);
    if (!confirm(question(k, user, active))) return;
    pending = true;
    button.setAttribute("aria-busy", "true");
    const oldTop = button.getBoundingClientRect().top;
    try {
      await api(k, { id: v, name: v });
      await refresh();
      const next = Array.from(app.querySelectorAll(".setting-switch"))
        .find(b => b.dataset.k === k && b.dataset.v === v);
      if (next) {
        next.focus({ preventScroll: true });
        window.scrollBy(0, next.getBoundingClientRect().top - oldTop);
      }
    } catch (error) {
      // A lost response can mean the write succeeded. Re-read without retrying the toggle.
      try { await refresh(); } catch {
        app.querySelectorAll(".setting-switch").forEach(b => b.disabled = true);
        alert("상태를 확인할 수 없습니다. 학교 관리 메뉴를 다시 열어 주세요.");
      }
      err(error);
    } finally {
      pending = false;
      button.removeAttribute("aria-busy");
    }
  }, true);
})();
