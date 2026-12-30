// 每条版本只声明已经核对的用途。导入工程不接受自带的来源、许可或地址。
const profiles = {
  personal: ["本机个人素材", "本机录音", ["edit", "project", "export"]],
  sound: ["OpenAI Sound", "试听参考", ["preview", "prompt"]],
  cc0: [
    "CC0 1.0",
    "可创作",
    ["preview", "prompt", "edit", "project", "export", "download"],
  ],
  by: [
    "CC BY 3.0",
    "创作需署名",
    ["preview", "prompt", "edit", "project", "export", "download"],
  ],
  program: [
    "Music Lab 合成",
    "可创作",
    ["preview", "prompt", "edit", "project", "export", "download", "original"],
  ],
};
export function policy(source) {
  const [label, usage, actions] = Object.hasOwn(profiles, source)
    ? profiles[source]
    : ["来源待核实", "暂不可用", []];
  return { label, usage, allows: (action) => actions.includes(action) };
}
export const sources = Object.fromEntries(
  Object.keys(profiles).map((key) => [key, policy(key)]),
);
