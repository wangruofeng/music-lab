// Route by stable experiment names rather than by their display order.
const views = import.meta.glob("./views/*.js", { eager: true });
const handlers = Object.assign(
  {},
  ...Object.values(views).map((module) => module.views),
);
export function mount(s, item) {
  const view = handlers[item.type];
  if (!view) throw new Error("未找到该实验，请刷新后重试。");
  view(s, item);
}
