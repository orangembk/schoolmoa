// All clients, including the pinned owner client, read #type in details().
(() => {
  const showDetails = details;
  details = function () {
    const select = document.querySelector("#create select#type");
    if (select) {
      const group = document.createElement("div");
      group.className = "request-types";
      group.setAttribute("role", "radiogroup");
      group.setAttribute("aria-label", "요청 유형");
      const current = document.createElement("input");
      current.type = "hidden";
      current.id = select.id;
      current.value = select.value;
      for (const option of select.options) {
        const label = document.createElement("label");
        const radio = document.createElement("input");
        radio.type = "radio";
        radio.name = select.name;
        radio.value = option.value;
        radio.checked = option.selected;
        label.append(radio, option.text);
        group.append(label);
      }
      group.addEventListener("change", event => {
        current.value = event.target.value;
        showDetails();
      });
      select.replaceWith(current, group);
    }
    showDetails();
  };
})();
