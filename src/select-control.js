export const escapeHtml = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (character) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        character
      ],
  );

export function selectOptions(choices, value = 0) {
  return choices
    .map((choice, index) => {
      const [key, label] = Array.isArray(choice) ? choice : [index, choice];
      const selected = String(key) === String(value) ? " selected" : "";
      return `<option value="${escapeHtml(key)}"${selected}>${escapeHtml(label)}</option>`;
    })
    .join("");
}

export function selectControl(choices, { value, id, name, dataId, label } = {}) {
  const attributes = { id, name, "data-id": dataId, "aria-label": label };
  const attributesHtml = Object.entries(attributes)
    .filter(([, content]) => content != null)
    .map(([attribute, content]) => ` ${attribute}="${escapeHtml(content)}"`)
    .join("");
  return `<span class="select-control"><select${attributesHtml}>${selectOptions(choices, value)}</select></span>`;
}
