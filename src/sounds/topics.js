// 专题只编排已有引用，前两条用作听辨练习。与声音主分类和四层场景分别维护。
export const topics = [
  {
    slug: "found-drums",
    name: "日常鼓组",
    task: "用空管的低击代替底鼓，给拍掌留出反拍。再试试把硬币碰响当成踩镲。",
    slugs:
      "palm-on-pipe room-clap coin-pile radiator-spoons metal-floor wood-rap paper-ball hammer-metal snapping-fingers",
    next: ["6-2", "试试鼓机"],
  },
  {
    slug: "synth",
    name: "合成音色",
    task: "同一条通知换两种起音。先比较柔和与明亮，再听余音长短如何改变紧迫感。",
    slugs:
      "soft-notice glass-notice touch-pop dismiss-pop soft-toggle hard-toggle scanner-unlock scanner-denied",
    next: ["11-2", "调制合成器"],
  },
  {
    slug: "noise",
    name: "噪声纹理",
    task: "把注意力从最突出的信号移到后面的底噪。哪些噪声适合整段铺底，哪些更像一阵风？",
    slugs:
      "radio-static tape-hiss analog-scan floor-fan air-conditioner plane-cabin beach-gale rain-by-window",
    next: ["1-6", "试听低通滤波"],
  },
  {
    slug: "space",
    name: "空间声学",
    task: "比较同一次动作的起音与第一道反射。听尾声能否分辨屋子、通道与开阔地？",
    slugs:
      "echo-clap rail-underpass room-clap hallway natural-echo metro-platform cave-cascade close-drips",
    next: ["1-13", "观察声音传播"],
  },
  {
    slug: "foley",
    name: "拟音过程",
    task: "比较玉米粉和真正的积雪。闭眼轮换车内倒水与实录雨声，试着猜出道具。",
    slugs:
      "snow-foley deep-snow car-interior-rain windshield-rain fan-surf rocky-surf foil-rain carpet-swish sparks hanger-swish",
    next: ["11-4", "打开采样器"],
  },
  {
    slug: "effects",
    name: "处理前后",
    task: "给酒杯加一层混响。进入效果器应用后，边播放边点「旁通」，比较原声和带尾音的版本。",
    slugs:
      "wineglass-ring glass-bell wood-rap copper-spoons microwave-ding soft-notice paper-cut front-door-knock",
    effect: { index: 1, values: [2.4, 52] },
  },
  {
    slug: "perception",
    name: "听觉错觉",
    task: "两条相近的频率会让人听到忽强忽弱的拍频。和真正断续的脉冲交替听，能分清两种节奏吗？",
    slugs:
      "tuning-drift data-packets time-freeze time-rush inward-suction outward-surge low-flyby fast-flyby",
    next: ["1-0", "观察频率"],
  },
  {
    slug: "soundwalk",
    name: "声景漫游",
    task: "从巴塞罗那听到孟买，再进入莫斯科的站台。先找出交通信号，再比较街道与地下空间。",
    slugs:
      "barcelona-traffic mumbai-traffic moscow-metro victoria-station zagreb-diesel chile-street whangarei-falls plitvice-falls",
    next: ["scene:parked-in-rain", "拆听城市雨声"],
  },
].map(({ slugs, ...topic }) => ({
  ...topic,
  ids: slugs.split(" ").map((slug) => "sound:" + slug),
}));

export const topicBySlug = new Map(topics.map((topic) => [topic.slug, topic]));
