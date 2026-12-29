// 历史关系与档案中的“对比听听”分开。以下为有来源可追溯的选例，不把分类当作家谱。
const loc = [
  "美国国会图书馆",
  "https://www.loc.gov/collections/songs-of-america/articles-and-essays/musical-styles/ethnic/african-american-song/",
];
const kingston = [
  "联合国教科文组织",
  "https://ich.unesco.org/en/RL/reggae-music-of-jamaica-01398",
];
const chicago = [
  "Recording Academy",
  "https://www.grammy.com/news/house-music-timeline-important-artists-songs-moments/",
];
const bossa = [
  "布朗大学",
  "https://library.brown.edu/create/fivecenturiesofchange/chapters/chapter-6/bossa-nov/",
];
const bass = [
  "MusicRadar",
  "https://www.musicradar.com/news/tech/a-z-of-drum-n-bass-234360",
];
const dub = [
  "Red Bull Music",
  "https://www.redbull.com/gb-en/history-of-dubstep-music",
];
const blues = [
  "美国国会图书馆",
  "https://www.loc.gov/collections/songs-of-america/articles-and-essays/musical-styles/popular-songs-of-the-day/rhythm-and-blues",
];
const roots = [
  "美国国会图书馆",
  "https://www.loc.gov/collections/dolly-parton-and-the-roots-of-country-music/articles-and-essays/bluegrass-music/",
];
export const historyEdges = [
  [
    15,
    1,
    "融合",
    "早期摇滚乐吸收了乡村音乐和蓝调，听一听两者中吉他的不同角色。",
    loc,
  ],
  [32, 30, "影响", "灵魂乐将福音歌唱的表现方式带到世俗歌曲中。", loc],
  [30, 2, "融合", "灵魂乐与爵士、节奏布鲁斯的交汇，是放克的来源之一。", loc],
  [13, 2, "融合", "节奏布鲁斯的律动是放克的来源之一。", loc],
  [30, 10, "影响", "灵魂乐与放克、拉丁音乐一起推动了迪斯科。", loc],
  [2, 10, "影响", "放克的节奏与舞厅音乐结合，成为迪斯科的养分。", loc],
  [32, 13, "融合", "战后节奏布鲁斯结合了福音、蓝调和爵士等多种元素。", blues],
  [
    35,
    9,
    "演变",
    "斯卡经过 Rocksteady 阶段逐渐发展为雷鬼，比较两者的反拍和速度。",
    kingston,
  ],
  [13, 9, "影响", "北美节奏布鲁斯传入牙买加，与当地节奏传统交织。", kingston],
  [30, 9, "影响", "来自北美的灵魂乐参与了牙买加流行音乐的演变。", kingston],
  [
    10,
    5,
    "演变",
    "芝加哥 DJ 把迪斯科唱片带进俱乐部，继而用新的混音与制作手法塑造浩室。",
    chicago,
  ],
  [
    39,
    16,
    "影响",
    "波萨诺瓦借用了桑巴的律动，将其浓缩到轻巧的吉他伴奏中。",
    bossa,
  ],
  [
    18,
    8,
    "演变",
    "英国车库舞曲的两步节奏与深沉低音结合，催生早期 Dubstep。",
    dub,
  ],
  [
    70,
    7,
    "演变",
    "英国制作人对 Jungle 碎拍与低频的重新组织推动了鼓打贝斯。",
    bass,
  ],
  [
    15,
    44,
    "分支",
    "蓝草在美国乡村音乐中形成，以弦乐器合奏和快速独奏为特色。",
    roots,
  ],
];
