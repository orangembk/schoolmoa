// Reuse native file selection and the existing certificate/roster change handlers.
(() => {
  const root = document.getElementById("app");
  const selector = '#cert input#upload[type=file], #ro-editor input#ro-file[type=file]';

  function install(input) {
    if (input.closest(".file-drop")) return;
    const roster = input.id === "ro-file";
    const zone = document.createElement("div");
    zone.className = "file-drop";
    const hint = document.createElement("label");
    hint.htmlFor = input.id;
    hint.textContent = roster
      ? "엑셀 명단을 여기에 끌어다 놓거나 선택하세요"
      : "이수증을 여기에 끌어다 놓거나 선택하세요";
    const detail = document.createElement("small");
    detail.textContent = roster ? "XLSX · 5MB 이하 · 한 번에 1개" : "PDF 또는 이미지 · 10MB 이하 · 한 번에 1개";
    hint.append(detail);
    const message = document.createElement("div");
    message.setAttribute("role", "status");
    input.before(zone);
    zone.append(hint, input, message);

    // The roster importer clears input.value so that the same file can be reselected.
    input.addEventListener("change", () => {
      message.textContent = roster && input.files.length ? "선택한 파일 · " + input.files[0].name : "";
      message.classList.remove("drop-error");
    });
    const reject = text => {
      message.classList.add("drop-error");
      message.textContent = text + " 기존 선택은 유지됩니다.";
    };
    const available = () => !input.matches(":disabled") && !zone.closest("[inert]");
    for (const type of ["dragenter", "dragover", "drop"]) {
      zone.addEventListener(type, event => {
        const transfer = event.dataTransfer;
        if (!transfer?.types.includes("Files")) return;
        event.preventDefault();
        if (type !== "drop") {
          zone.classList.toggle("dragging", available());
          transfer.dropEffect = available() ? "copy" : "none";
          return;
        }
        zone.classList.remove("dragging");
        if (!available()) return;
        const files = transfer.files;
        if (files.length !== 1) return reject("파일을 한 개씩 놓아 주세요.");
        const file = files[0];
        if (roster ? !/\.xlsx$/i.test(file.name)
          : !(/\.pdf$/i.test(file.name) || file.type === "application/pdf" || file.type.startsWith("image/")))
          return reject(roster ? "XLSX 파일을 선택하세요." : "PDF 또는 이미지를 선택하세요.");
        const limit = roster ? 5 : 10;
        if (!file.size || file.size > limit * 1000000)
          return reject("내용이 있는 " + limit + "MB 이하의 파일을 선택하세요.");
        input.files = files;
        input.dispatchEvent(new Event("change", { bubbles: true }));
      });
    }
    zone.addEventListener("dragleave", event => {
      if (!zone.contains(event.relatedTarget)) zone.classList.remove("dragging");
    });
  }

  // These forms are created on demand, including by the pinned administrator client.
  function update() {
    root.querySelectorAll(selector).forEach(install);
  }
  new MutationObserver(update).observe(root, {childList:true, subtree:true});
  update();
  for (const type of ["dragover","drop"]) {
    document.addEventListener(type, event => {
      if (event.dataTransfer?.types.includes("Files") && root.querySelector(".file-drop"))
        event.preventDefault(); // A missed drop should not navigate away from the form.
    });
  }
})();
