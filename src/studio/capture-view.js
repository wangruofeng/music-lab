import "./capture-view.css";
export function captureView({ hostname, search }) {
  if (!["127.0.0.1", "localhost", "[::1]"].includes(hostname)) return "";
  const view = new URLSearchParams(search).get("capture");
  return ["melody", "drums", "bars", "layers", "timeline", "export"].includes(
    view,
  )
    ? view
    : "";
}
function update() {
  const mode = captureView(location);
  if (mode) document.documentElement.dataset.capture = mode;
  else delete document.documentElement.dataset.capture;
}
update();
window.addEventListener("popstate", update);
window.navigation?.addEventListener("navigatesuccess", update);
