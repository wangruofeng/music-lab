import { newInstruments } from "./studio/instruments.js";
import { additions, chapters } from "./studio/catalog.js";
import { expansion } from "./genre-expansion.js";
export const groups = [
  "音乐入门",
  "声音的秘密",
  "乐器图鉴",
  "基础乐理",
  "节奏实验室",
  "曲风百科",
  "音乐工具箱",
  ...chapters,
];
const raw = [
  `音乐的层次|Layers|分别开关鼓、低音、和弦与高音。先找到规律的脉搏，再听哪一层最容易跟着哼。|mix
旋律|Melody|不同时刻的音高连成一条线。先跟着主奏哼一遍，再听它怎样穿过伴奏。|mix
节奏|Rhythm|长短和停顿也能组成图案。把第二个鼓点推迟半拍，比较两次重音的距离。|grid
和声|Harmony|几个不同音高同时发声，听起来会融成一片。切换大小三和弦，留意中间那个音。|chord
音色|Timbre|音高相同，声音也能有不同质感。切换波形，比较圆润与明亮。|wave
速度|Tempo|BPM 表示每分钟的拍数。把 60 调到 120，拍子间隔会缩短一半。|beat
力度|Dynamics|同一句音乐也能有轻重起伏。试着由轻到重敲同一个键。|keys
织体|Texture|声部怎样叠在一起？先听一条旋律，再加入低音和和弦，比较疏密。|mix
动机|Motif|一个容易辨认的小片段可以反复出现。用三个鼓点做一个循环。|grid
配器|Instrumentation|作曲时可以把不同任务交给不同乐器。让钢琴和木吉他轮流演奏同一段主旋律。|mix`,
  `频率|Frequency|每秒振动的次数以 Hz 表示。频率翻倍时，音高升一个八度。|wave
振幅|Amplitude|波峰离中线越远，振幅越大。固定频率，比较音量变化。|wave
正弦波|Sine|只有一个频率成分，声音圆润。听听它和方波有什么差别。|wave
方波|Square|理想方波含有一系列奇数次谐波，声音像早期电子游戏。|wave
三角波|Triangle|也包含奇数次谐波，但高次成分比方波弱，听起来更柔和。|wave
锯齿波|Sawtooth|丰富的整数次谐波让声音很亮。把高频滤掉一些再听。|wave
滤波|Low-pass|低通滤波器削弱截止频率以上的成分。用锯齿波从高往低扫。|wave
起音|Attack|从静音到峰值需要时间。延长起音，让声音慢慢浮现。|wave
释放|Release|停止激励后，声音还可以慢慢淡出。延长释放，听松键之后的余音。|wave
声像|Pan|戴耳机，移动声像，听同一个音在左右耳之间移动。|wave`,
  `三角钢琴|Grand Piano|琴槌敲击水平排列的琴弦。按键后先听清脆的开头，再听尾音。|piano
立式钢琴|Upright Piano|琴弦竖立，节省空间。留意琴键上方高大的共鸣箱。|upright
电钢琴|Electric Piano|经典机电琴用拾音器捕捉金属振动，常有铃铛般的起音。|keys
管风琴|Pipe Organ|按键让气流进入音管。成排的管子长短不同，能持续发声。|organ
手风琴|Accordion|推拉风箱让气流通过簧片。中间的褶皱就是风箱。|accordion
小提琴|Violin|高音弓弦乐器，演奏时夹在肩和下巴之间。听持续的亮音。|bow
中提琴|Viola|比小提琴略大，最低弦低一个五度，常填充内声部。|bow
大提琴|Cello|坐着演奏，尾针撑地。低音浑厚，也擅长歌唱般的旋律。|cello
低音提琴|Double Bass|提琴家族中的低音支柱，爵士乐里常用手指拨弦。|cello
木吉他|Acoustic Guitar|拨弦后琴体放大振动，面板中央通常有圆形音孔。|guitar
电吉他|Electric Guitar|拾音器把琴弦振动变成电信号，音箱和效果器会改变音色。|electric
电贝斯|Bass Guitar|常见四弦，琴颈较长。试着跟随它听和声根音。|electric
尤克里里|Ukulele|小巧的四弦弹拨乐器，扫弦短促明亮。|guitar
竖琴|Harp|琴弦在三角形框架内展开，手指依次拨弦可形成琶音。|harp
长笛|Flute|横持，气流掠过吹孔边缘发声。声音轻盈，带气息感。|flute
短笛|Piccolo|比长笛短，实际发声比同一记谱音高八度，容易穿透乐队。|flute
单簧管|Clarinet|一片簧片振动，管身末端略微张开。低音区有圆润的空心感。|reed
双簧管|Oboe|两片簧片相对振动，音色集中，管弦乐团常用它给出调音音高。|reed
萨克斯|Saxophone|金属管身配单簧片，按发声方式属于木管家族。|sax
小号|Trumpet|嘴唇振动激发管内空气柱，常见三个活塞，声音明亮。|horn
长号|Trombone|伸缩滑管改变管长，能在音高间连续滑动。|slide
圆号|French Horn|长管盘成圆形，喇叭口宽大，常衔接木管与铜管的音色。|round
大号|Tuba|宽大的管体和朝上的喇叭口，承担铜管组的低音。|tuba
军鼓|Snare Drum|下鼓皮贴有响弦，敲击时会出现短促的沙沙声。|drum
底鼓|Kick Drum|大鼓皮产生低沉的冲击，常用脚踩踏板驱动鼓槌。|kick
踩镲|Hi-Hat|两片镲用脚踏控制开合，闭合时声音短而细碎。|hat
木琴|Xylophone|敲击长短不一的木条，声音明快，余音很短。|bars
三角铁|Triangle|弯成三角形的金属棒留有开口，悬挂敲击，余音清亮。|tri
合成器|Synthesizer|振荡器生成波形，滤波器和包络塑造音色。|synth
鼓机|Drum Machine|用按键编排节奏，按固定步长循环触发打击音色。|pads`,
  `音名|Note names|白键以 C D E F G A B 循环命名。两个黑键左边的白键是 C。|keys
中央 C|Middle C|C4 靠近钢琴中间，在标准调音下约为 261.63 Hz。|keys
半音|Semitone|算上黑键，相邻两键相差半音。试试 E 和 F。|keys
全音|Whole tone|两个半音构成一个全音。试试 C 和 D，再比较 E 和 F。|keys
八度|Octave|从 C4 到 C5 跨越十二个半音，频率变为两倍。|keys
升降号|Accidentals|升号升高半音，降号降低半音。十二平均律下 C♯ 和 D♭ 共用一个键。|keys
音程|Interval|两个音的音高距离叫音程。C 到 G 是纯五度，隔七个半音。|keys
大调音阶|Major scale|全全半全全全半。听第三级到第四级之间较小的台阶。|scale
自然小调|Natural minor|全半全全半全全。同主音对比大调，注意第三级降低了半音。|scale
五声音阶|Pentatonic|大调五声音阶省去大调的第四和第七级。听更宽的间隔。|scale
半音阶|Chromatic|每次只移动一个半音，在一个八度里走过全部十二个音级。|scale
大三和弦|Major triad|根音上方四个和七个半音，C 大三和弦由 C、E、G 组成。|chord
小三和弦|Minor triad|把大三和弦的三音降低半音。比较 E 与 E♭。|chord
七和弦|Seventh|在三和弦上再叠一个三度，比较 Cmaj7 的 B 与 C7 的 B♭。|chord
转位|Inversion|把最低的 C 搬高八度，最低音变成 E，和弦成员保持不变。|chord`,
  `稳定拍|Pulse|跟着亮点轻拍桌面。关闭播放后保持速度，再重新打开核对。|beat
重音|Accent|循环中第一拍更突出。听高音出现的间隔。|beat
二拍子|2/4|一强一弱，左右脚轮流落地。|beat
三拍子|3/4|数一二三，第一拍下沉，后两拍轻轻带过。|beat
四拍子|4/4|每四拍回到开头。尝试在第二和第四拍拍手。|beat
八分细分|Eighth notes|每拍四格时，隔一格放一个点，每拍就会响两次。|grid
十六分音符|Sixteenth notes|四分音符为一拍，每拍均分四格。填满一行听连续细分。|grid
休止|Rest|取消几个亮格，听停顿怎样改变律动。|grid
切分|Syncopation|把重音移到弱位置，例如把第三拍的底鼓提前一格。|grid
反拍|Offbeat|在每拍正中间加踩镲，听它与正拍底鼓交替出现。|grid`,
  `流行|Pop|人声和容易记住的副歌往往是中心。听鼓怎样给主旋律留空间。|100 08a 4c 02468ace
摇滚|Rock|电吉他与鼓组常一起推动重拍，听第二、第四拍的军鼓。|122 068a 4c 02468ace
放克|Funk|短促的吉他和贝斯互相穿插。留意提前出现的底鼓。|106 037a 4c 0234678abcef
嘻哈|Hip-Hop|说唱与循环节拍相互配合，鼓点之间常留下明显空隙。|88 039 4c 02468ace
陷阱|Trap|低沉的底鼓、半速感军鼓和快速细分的踩镲形成反差。|142 06b 8 0245678acef
浩室|House|每拍一记底鼓，反拍踩镲填在中间，形成稳定舞步。|124 048c 4c 26ae
科技舞曲|Techno|重复的电子脉冲上不断改变音色，注意机械感的细分。|132 048c c 0123456789abcdef
鼓打贝斯|Drum and Bass|快速碎拍搭配厚重低频，第二次底鼓常避开正拍。|172 0a 4c 02468ace
回响贝斯|Dubstep|常有沉重的半速律动，低音的音色变化很突出。|140 0b 8 0268ae
雷鬼|Reggae|吉他常在反拍短促扫弦。这里用鼓组示范第三拍落重音的 one drop。|76 8 8 26ae
迪斯科|Disco|四拍底鼓与活跃的贝斯支撑舞步，听均匀的踩镲。|116 048c 4c 02468ace
合成器流行|Synth-pop|合成器主奏配合规则鼓机，注意重复的电子脉冲。|112 08 4c 02468ace
低保真嘻哈|Lo-Fi Hip-Hop|常有柔和鼓点和颗粒质感，试着放慢速度听空隙。|74 079 4c 0268ace
节奏布鲁斯|R&B|人声装饰与细腻律动交织，留意底鼓的错位。|84 036b 4c 024689ce
朋克摇滚|Punk Rock|快速直接的吉他扫弦与密集鼓点齐头并进。|176 028a 4c 02468ace
乡村|Country|木吉他和拨弦声常见，试着跟随低音与军鼓的交替。|108 08 4c 02468ace
波萨诺瓦|Bossa Nova|轻柔的吉他切分与稳定低音交织。这里用军鼓代替和弦敲击。|128 068e 036ad 02468ace
雷鬼顿|Reggaeton|反复的 dembow 律动中，军鼓与底鼓形成明显错位。|94 048c 36be 02468ace
车库舞曲|UK Garage|两步舞节奏会跳过一些正拍底鼓，让律动更有弹性。|130 079 4c 236abef
氛围音乐|Ambient|延展的音色和空间变化比鼓点更突出。延长起音和释放，听声音边缘。|wave`,
  `虚拟钢琴|Keyboard|点击琴键，或用电脑键盘 A S D F G H J K 弹白键。|keys
节拍器|Metronome|选每小节拍数，第一拍用较高的音提示。|beat
在线鼓机|Drum machine|每四格一拍，点亮格子编排一小节。|grid
和弦查询器|Chords|选择根音与和弦类型，查看组成音并试听。|chord
音阶播放器|Scales|从不同根音出发，听音级之间的距离。|scale
波形发生器|Oscillator|切换波形，调整频率，观察滤波前的波形。|wave
乐器对比器|Compare|交替试听两种乐器的采样。音高和奏法可能不同，注意起音和余音。|compare`,
];
raw[2] += "\n" + newInstruments.map((row) => row.join("|")).join("\n");
raw[5] +=
  "\n" +
  expansion
    .map(({ name, en, tip, type }) => [name, en, tip, type].join("|"))
    .join("\n");
export const items = groups.flatMap((_, g) => {
  const old = raw[g]?.split("\n").map((line) => line.split("|")) ?? [];
  return [...old, ...(additions[g] || [])].map(([name, en, tip, type], i) => ({
    name,
    en,
    tip,
    type,
    g,
    i,
    id: g + "-" + i,
    studio: i >= old.length,
  }));
});
export const byId = new Map(items.map((item) => [item.id, item]));
export const inGroup = (g) => items.filter((item) => item.g === g);
