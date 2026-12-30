// 每行对应一个可独立引用的配方，英文短名也是永久地址。步骤用十六进制表示一小节的 16 格。
export const families = [
  ["beat", "节奏型", "节拍", 3],
  ["chords", "和弦进行", "和声", 1],
  ["motif", "旋律动机", "旋律", 0],
  ["bass", "贝斯线", "低音", 2],
  ["comp", "伴奏织体", "和声", 1],
  ["fill", "鼓组过门", "节拍", 3],
  ["arrange", "编曲手法", "组合", null],
  ["turn", "转场手法", "组合", null],
].map(([key, name, role, track]) => ({ key, name, role, track }));
// 名称 | 英文 | BPM | 适用场景 | 乐谱或变换 | 动手听辨
const rows = {
  beat: `四踩反拍|Four on the floor|124|House|048c/4c/26ae|底鼓每拍落下，踩镲只填拍子中间，适合舞曲开场。
半速后拍|Half time|144|Trap|06b/8/02468ace|军鼓只落第三拍，试把速度减半再数一次。
双倍推进|Double time|88|摇滚|048c/26ae/0123456789abcdef|密集踩镲配四次军鼓，给慢歌副歌加速感。
街角碎拍|Broken pavement|110|碎拍|039b/4c/0268ae|第二次底鼓抢在军鼓前一格，适合追逐镜头。
单落点|One drop|78|雷鬼|8/8/26ae|第一拍故意留空，底鼓和军鼓在第三拍相遇。
轻摆八分|Swung eighths|118|爵士|08/4c/02468ace/s|把偶数八分音符稍微推后，听一长一短。
慢车后座|Back seat|76|Lo-Fi|079/4c/0268ae/l|军鼓晚一点落下，给电钢琴留出松弛感。
两步交错|Two step|130|车库舞曲|0a/4c/2367abe|拿走第三拍底鼓，听切分踩镲怎样维持舞步。
丛林快步|Jungle step|166|鼓打贝斯|0a/49c/02468ace|第三拍附近的两次鼓声把速度推起来。
正拍摇滚|Straight rock|122|摇滚|068a/4c/02468ace|跟随第二和第四拍的军鼓，再听低鼓补在哪。
跳跃朋克|Punk sprint|174|朋克|028a/4c/048c|踩镲只数整拍，底鼓在每半小节连击两次。
切分放克|Funk pockets|106|Funk|037a/4c/0234678abcef|第三格后的底鼓与军鼓紧挨，适合短吉他。
拉丁摆步|Dembow step|94|雷鬼顿|048c/36be/26ae|沿均匀底鼓拍手，听军鼓怎样错开。
轻扫海岸|Coastal brush|126|波萨诺瓦|068e/3b/02468ace|两次军鼓都提前一格，轻声配合尼龙弦。
空拍嘻哈|Open pocket|86|嘻哈|039/4c/028a|让踩镲空出两拍，适合给人声让位。
三三二|Tresillo accents|100|拉丁|06c/48/02468ace|数底鼓之间的八分音符，依次是三、三、二。
机械脉冲|Machine pulse|136|Techno|048c/4c/0123456789abcdef|连续十六分踩镲适合作为机械质感的底层。
午夜迪斯科|Disco lift|116|迪斯科|048c/4c/0268ace|听最后一拍两下踩镲，给下一轮一个抬头。
稀疏心跳|Sparse pulse|66|氛围|02a/8/6e|前两下靠近，后面拉开，适合不安的场景。
双底鼓问答|Kick dialogue|96|流行|028b/4c/26aef|比较前半和后半，第二组底鼓晚一格。
反拍军鼓|Offbeat snare|102|实验|048c/26ae/048c|让军鼓避开正拍，听重心如何摇晃。
收紧尾拍|Tight ending|108|流行|08e/4c/02468acde|末拍让踩镲连打，适合短视频衔接。
低频空窗|Bass gap|90|R&B|05d/4c/026ae|第三拍完全撤去低鼓，留出低音滑行的位置。
马蹄步|Galloping kick|132|金属|0238ab/4c/048c|低鼓先长后短短，跟着哼出马蹄的节奏。
错位循环|Shifting threes|112|前卫|0369cf/4c/02468ace|每三格一次底鼓，与四格一拍不断错开。
微光节拍|Distant hats|72|梦幻流行|08/4c/2a|两次反拍踩镲之间有整拍空白，保留呼吸。
尾部滚镲|Trap tail|138|Trap|059/8/02468abcdef|后半小节逐渐加密踩镲，衬托稀疏军鼓。
后半起步|Delayed entrance|96|配乐|68c/4e/02468ace|第一拍只有踩镲，等低鼓进入再判断重心。
列车节拍|Railway shuffle|120|乡村|08/24ac/02468ace/s|摇摆的短拍和军鼓构成车轮声，适合公路段落。
断奏留白|Stop time|105|Funk|036/4a/023468a|第四拍完全休止，让下一轮第一拍显得更重。`,
  chords: `明亮循环|Bright cycle|108|流行|C G Am F|第三小节转入小和弦，末尾 F 接回 C。
晚风回环|Evening cycle|82|Lo-Fi|Am7 Fmaj7 C G|从小七和弦出发，听第三小节的明亮转折。
主属问答|Tonic reply|100|民谣|C F G C|F 打开空间，G 带回 C，适合作收句。
爵士终止|Jazz cadence|128|爵士|Dm7 G7 Cmaj7 Cmaj7|听属七的紧张怎样落到两小节的大七和弦。
回旋终止|Turnaround|132|爵士|Cmaj7 Am7 Dm7 G7|最后先别停，等 G7 回到开头。
副属引路|Secondary pull|120|爵士|Cmaj7 A7 Dm7 G7|A7 中的升 C 引向 D，比较 Am7 的版本。
小调归途|Minor return|78|电影|Am Dm E7 Am|留意 E7 的升 G 如何推向 A。
下行台阶|Descending steps|92|摇滚|Am G F E7|低音逐级下行，适合带张力的尾奏。
同主音变色|Parallel colour|84|电影|C Cm Fm C|同一个根音从大调转暗，再听末尾恢复。
借用小四级|Borrowed minor|88|抒情|C F Fm C|F 变 Fm 时 A 降半音，适合告别镜头。
挂留再落下|Suspended release|96|流行|C Gsus4 G C|听中间两个和弦，挂留的 C 回落到 B。
双七柔光|Major seventh haze|74|氛围|Cmaj7 Fmaj7 Cmaj7 Fmaj7|只在两种大七和弦间摆动，弱化方向感。
小调双和弦|Minor pendulum|90|电子|Am Em Am Em|两次原样重复，适合铺在叙述下方。
副歌抬升|Chorus lift|116|流行|F G Em Am|前两步上行，第三步忽然转暗。
回到主歌|Verse restart|104|流行|C Em F G|Em 与 C 共享两个音，过渡听起来很平顺。
蓝调起步|Blues door|100|蓝调|C7 F7 C7 G7|同一类属七和弦换根音，听降七音的粗粝感。
逆向五度|Fifths chain|124|爵士|Em7 A7 Dm7 G7|每一步都沿五度关系前进，适合反复延伸。
柔和下行|Soft descent|76|R&B|Fmaj7 Em7 Dm7 Cmaj7|低音逐级下行，听相邻小七和弦的平移。
小调侧门|Minor detour|80|影视|Am F Dm E7|第四小节蓄力，适合循环悬疑画面。
开阔尾声|Open ending|96|民谣|C G F F|停留在 F，让下一句还有空间。
并行大三|Parallel majors|118|摇滚|C B♭ F C|降 B 带来调外色彩，适合吉他重拍。
明暗切换|Light and shade|84|配乐|Cm A♭ B♭ C|末端把降 E 抬回 E，听结尾突然明亮。
减和弦经过|Diminished bridge|94|古典|Am Bdim E7 Am|用减三和弦的不稳定引向属七。
延长属和弦|Long dominant|96|古典|Dm Gsus4 G7 C|悬挂一小节再解决，适合段落结尾。
从二级出发|Starting on two|110|Funk|Dm7 Em7 Fmaj7 Em7|让低音上行再回一步，适合固定短句。
蓝色双拍|Two chord blues|98|蓝调|G7 G7 C7 C7|每个和弦停留两小节，留给主奏回答。
双重牵引|Double dominant|126|爵士|D7 G7 Cmaj7 Am7|听升 F 如何靠近 G，再听 G7 回到 C。
晨光渐开|Daybreak|88|民谣|Am C F G|先小后大，最后留在属和弦等待下一段。
绕开终止|Deceptive close|92|古典|C Dm G7 Am|期待 C 的地方换成 Am，适合延长一句。
悬浮终点|Floating close|68|氛围|Fmaj7 Am7 Em7 Gsus4|最后不解决挂留音，让画面停在半空。`,
  motif: `三级上行|Three steps|96|流行|123.....|逐级上行后休止，留给人声回答。
落叶下行|Falling leaves|80|抒情|876.53..|从高处滑向低音区，适合收句。
拱形短句|Arch shape|104|民谣|1358531.|先跳上去再沿原路落回。
浅谷|Valley shape|90|钢琴|8531358.|从高处绕到低点，再回到起点。
重复再跳|Repeat and leap|110|流行|11.15.3.|连续同音后跳五度，让副歌有记忆点。
八度招呼|Octave call|126|电子|1.8.18..|比较两个 C 的距离，适合呼喊式开头。
邻音装饰|Upper neighbor|88|古典|343.5...|E 短暂走到 F，再回到原音。
下邻音|Lower neighbor|88|古典|323.1...|先向下绕一圈，让回到 E 的动作突出。
五声山线|Five tone ridge|84|中国风|123.56.8|跳过 F 和 B，听宽窄不同的台阶。
同音断句|Repeated syllables|102|说唱|5.55.5.5|保持音高，只用停顿划分句子。
错开起点|Late start|100|Funk|.35.6.53|第一拍先等半拍，观察与底鼓的错位。
滑行三度|Thirds in motion|98|民谣|13243546|用三度跳进组成逐渐上升的线。
反向三度|Falling thirds|92|室内乐|86756453|每组从高音回落两级，给弦乐试奏。
四音回环|Four note orbit|112|电子|13521352|前半小节与后半完全相同，适合循环。
末音变奏|Last note twist|106|流行|13521356|第二遍只改最后一个音，比较期待感。
隔拍回应|Spaced reply|82|R&B|3.5..32.|在两句之间留出一拍半。
小调剪影|Minor outline|76|电影|6.8.3.6.|先听 A 和 C 的小三度，再看跳向 E。
高处停留|High plateau|100|流行|35888.76|爬到高音后连唱三次，再逐步退下。
锯齿音型|Saw contour|132|电子|15162637|低高音不断交替，适合短促合成器。
切分抬头|Syncopated lift|114|Funk|.1.3.58.|每句从反拍进入，留出正拍。
迟到的尾音|Delayed answer|72|Lo-Fi|352....1|把最后一个音推到小节末尾。
三音模进|Sequence of three|120|古典|12323434|把三个音的轮廓向上搬一级。
对称折返|Mirror turn|96|配乐|24566542|以中间两个 A 为轴，听两边的对称。
宽跳收拢|Wide then close|102|游戏|18273645|最高音下降、最低音上升，最后相遇。
前密后疏|Thin out|92|抒情|34565.3.|前四个音连走，后两音拉开距离。
前疏后密|Gather speed|104|摇滚|1..3.568|音符逐渐靠近，速度保持不变。
叹息短句|Sighing pairs|68|氛围|43..32..|两次向下的二度，中间留出余韵。
爵士问句|Jazz question|126|爵士|3.567.5.|比较正拍长音和后面的连续小步。
高音回声|High echoes|84|梦幻流行|8.5.8..5|两组同样音高，第二次回答稍晚。
留白开场|Space first|78|影视|....1358|把旋律推迟到第三拍，先听两拍伴奏。`,
  bass: `长根音|Held root|74|氛围|1...............|让每个和弦只有一次低频起音。
两拍支点|Two anchors|96|流行|1.......1.......|只在第一、三拍落下，给鼓留位置。
四分脉搏|Quarter walk|114|摇滚|1...1...1...1...|每拍拨一次，和四踩节奏对齐。
八分驱动|Eighth drive|128|朋克|1.1.1.1.1.1.1.1.|保持同音，靠密集起音推动副歌。
根五交替|Root and fifth|104|乡村|1...5...1...5...|根音与五音交替，听重心上下移动。
根八弹跳|Octave bounce|122|迪斯科|1.8.1.8.1.8.1.8.|同音跨八度，给舞步弹性。
反拍低音|Offbeat bass|126|House|..1...1...1...1.|正拍让给底鼓，每半拍后补低音。
三音行走|Triad walk|120|爵士|1...3...5...8...|沿和弦音攀升，听最后的八度。
逆向行走|Reverse walk|112|爵士|8...5...3...1...|从高八度回落到根音，适合收束。
提前换气|Early breath|92|R&B|1.....5.1..8....|第四拍提前一格进入，随后停顿。
切分八度|Sync bass|108|Funk|1..8..5.1..8..5.|两次相同的三三二轮廓。
重拍穿插|Interlock|102|Funk|1..5...81.5..3..|让低音在底鼓之间钻出来。
低音答句|Bass answer|82|Lo-Fi|1.........3.5.3.|第一音拉长，后三音快速回答。
低频断层|Bass break|114|电子|1.1.8.5.........|后两拍留白，给其他声部接手。
三拍错位|Three grid bass|118|电子|1..5..8..5..1..5|每三格移动，错过多数正拍。
末拍拾音|Pickup bass|98|流行|1.......5.....31|最后两格加速回根音。
根三摆动|Third sway|90|灵魂乐|1...3.1...3.5...|每次触碰三音时听和弦明暗。
持续五音|Fifth pedal|84|配乐|5.......5...8...|先强调五度，到第四拍才出现根音。
尾部八度|Octave tag|112|摇滚|1.1...5.1.1...8.|最后一下跳高，让下一轮更重。
折线低音|Zigzag bass|100|放克|1..8.3..5..3.8..|比较宽跳与小步，适合短促拨奏。`,
  comp: `整小节和弦|Whole chord|76|配乐|x...............|一次按下所有音，让旋律浮在上面。
双拍和弦|Half chords|92|民谣|x.......x.......|每两拍换一次气，适合慢速扫弦。
四拍柱式|Block quarters|116|流行|x...x...x...x...|每一拍同时按下，让节奏轮廓清楚。
反拍切弦|Upbeat chops|82|雷鬼|..x...x...x...x.|短和弦只落在后半拍。
向上琶音|Rising arpeggio|86|古典|1.3.5.8.1.3.5.8.|依次弹开和弦，听最高音的落点。
向下琶音|Falling arpeggio|86|钢琴|8.5.3.1.8.5.3.1.|把高音放到正拍，旋律感更明显。
阿尔贝蒂音型|Alberti pattern|110|古典|1.5.3.5.1.5.3.5.|低高中的顺序之间穿插高音。
波浪分解|Wave picking|88|民谣|1.3.5.8.5.3.5.3.|到顶后折返，适合木吉他指弹。
低音加和弦|Root and block|106|乡村|1...x...5...x...|单音与齐奏交替，形成轻重对比。
摇篮织体|Cradle|70|抒情|1...3.5.8...5.3.|从两端向中间靠近，留出长音。
八分扫弦|Eighth strum|124|摇滚|x.x.x.x.x.x.x.x.|连续短和弦让副歌变厚。
推前一格|Pushed chords|108|Funk|x..x...xx..x...x|在正拍前补一格，听切分的紧凑感。
拉丁切弦|Latin stabs|120|拉丁|x..x..x...x..x..|五个短和弦在一小节内交错。
持续上音|Top pedal|90|钢琴|1.8.3.8.5.8.3.8.|每隔一音回到最高声部。
持续下音|Low pedal|90|钢琴|1.3.1.5.1.8.1.5.|低音固定，上方逐渐打开。
快速十六分|Rapid picking|132|电子|1358535313585353|用短音重复分解，适合做推进层。
留空第一拍|Skip the downbeat|100|爵士|....x..x..x..x..|等低音先走一步，和弦再进去。
上行后齐奏|Resolve together|94|配乐|1.3.5.8.x.......|前两拍逐音加入，后两拍一起保持。
双音呼应|Paired notes|104|灵魂乐|d...u...d...u...|低音组和高音组轮流弹，听音区差异。
点状和弦|Sparse stabs|76|Lo-Fi|x........x....x.|长空白后用两下短和弦回应。`,
  fill: `尾拍四连|Last four|112|流行|............ssss|第四拍用四次军鼓提示换段。
半拍双击|Final pair|98|民谣|..............ss|只占最后半拍，避免盖住旋律。
两拍滚奏|Two beat roll|120|摇滚|........ssssssss|第三拍开始连续滚奏，下一拍回到强拍。
八分递进|Eighth build|104|流行|s.s.s.s.s.s.s.s.|整小节均匀敲击，适合接渐强。
底军交替|Kick snare relay|128|摇滚|........ksksksks|两种音色高速交替，分辨高低。
军鼓回弹|Snare rebound|94|嘻哈|........s..ss.ss|后两次连续敲击像弹起再落下。
低鼓收尾|Low landing|122|金属|........sssskkk.|最后用低鼓压住，再留一格。
踩镲打开|Hat burst|136|Trap|............hhhh|末拍用轻薄的高频填满空隙。
军镲穿插|Hat answer|110|Funk|........shhsshh.|短军鼓之后让踩镲快速回答。
三三二过门|Grouped fill|102|拉丁|........s..s..s.|按三格、三格、两格分组。
先慢后快|Accelerating roll|118|电子|s...s...s.s.ssss|从四分到八分再到十六分。
先快后慢|Decelerating roll|90|配乐|sssssssss.s.s...|密集起步，结尾逐渐放宽间隔。
半拍留白|Short stop|116|朋克|........ssssss..|滚奏提前半拍收住，突出下一轮。
反拍挑起|Upbeat pickup|106|放克|..........s...sk|反拍的军鼓后接短底鼓。
低鼓三击|Kick triple|130|摇滚|............kkk.|三次紧挨的底鼓后留一格。
镲后军鼓|Hats to snare|132|舞曲|........hhhhssss|音区从高到中，增加落地感。
问答过门|Fill dialogue|96|嘻哈|....ss..kk..ss..|两下军鼓、两下底鼓，再回到军鼓。
末拍错位|Offset ending|114|R&B|.........s.s..ks|先避开第三拍，最后两格追上。
断续长滚|Broken roll|120|电子|s.ss..sss.ss..ss|滚奏中间抽掉两格，制造呼吸。
整拍刹车|Full stop|108|摇滚|........ksss....|第三拍给出信号，第四拍彻底停住。`,
  arrange: `逐层进入|Layer by layer|100|流行|0009-0099-0999-9999|从鼓开始，每小节增加一个声部，第四小节才给出旋律。
反向抽离|Peel away|88|配乐|9999-9990-9900-9000|听节拍、低音与和声依次消失，最后只留主奏。
前景与背景|Foreground swap|94|民谣|9395-9395-3935-3935|旋律退后、和声靠前，比较前后两小节。
先唱后奏|Lead first|96|流行|9000-9900-9990-9999|由一条裸旋律逐步长成合奏。
隔句应答|Alternating roles|108|Funk|9099-0999-9099-0999|旋律与和声轮流说话，低音和鼓始终在场。
低音开场|Bass introduction|112|放克|0090-0099-9099-9999|先听低音，第二小节再判断重拍。
鼓组休整|Drum break|124|摇滚|9999-9999-9990-9999|抽掉第三小节的鼓，再听回归的力度。
中间镂空|Hollow middle|104|电子|9999-9000-9000-9999|只保留中间两小节的主奏，比较边缘密度。
低频问答|Alternating bass|106|R&B|9909-9999-9909-9999|低音隔小节出现，体会重量变化。
和声揭晓|Delayed harmony|84|电影|9090-9090-9990-9999|先猜和弦，再听第三小节的补充。
鼓独奏|Drum spotlight|118|舞曲|9999-0009-9999-9999|把第二小节完全交给鼓手。
两级副歌|Two stage lift|114|流行|5454-5656-8787-9999|不用增加乐器，逐段加强声部力度。
呼吸起伏|Breathing ensemble|72|氛围|3532-7876-9998-4643|从远到近再拉开距离，适合风景画面。
旋律接力|Melody relay|90|爵士|0999-9999-0999-9999|偶数小节才出现主旋律，尝试在空白处哼唱。
节奏骨架|Rhythm skeleton|108|嘻哈|0099-0099-9099-0099|只在第三小节闪现主题，突出底层律动。
高低分组|High low contrast|100|室内乐|9900-0099-9900-0099|前两轨与后两轨交替，听音区变化。
渐隐终章|Fade in steps|80|电影|9999-7777-4444-2222|用四级力度逐步远去，注意轮廓仍然存在。
节拍渐近|Approaching drums|126|电子|7771-7773-7776-7779|其他三轨不变，只提高鼓的力度。
主奏渐远|Distant lead|82|Lo-Fi|9777-6777-3777-1777|在固定伴奏上让旋律逐渐退到背景。
两段对照|Acoustic to full|98|民谣|9900-9900-9999-9999|先听旋律和和声，再让低音和节拍同时加入。`,
  turn: `半拍断口|Half beat cut|116|流行|cut:2|循环听第四小节末尾，最后半拍全停。
一拍悬停|Beat of silence|126|电子|cut:4|拿走第四拍，突出下一轮第一拍。
两拍真空|Two beat void|96|电影|cut:8|末尾两拍静下来，给对白留位置。
鼓先离场|Drums out|104|摇滚|drop:3|最后一小节拿走鼓，下一轮才回来。
低音悬空|Bass out|122|House|drop:2|第四小节撤走低音，听低频回归。
旋律让路|Lead out|84|民谣|drop:0|末尾让伴奏单独接入下一句。
和声退场|Chords out|112|Funk|drop:1|撤去和弦，只留线条和律动。
半拍回声|Short echo|94|Lo-Fi|echo:2|末句每个旋律音在半拍后轻声重复。
附点回声|Dotted echo|108|电子|echo:3|最后一小节的回声迟三格，与正拍交叉。
隔拍回声|Long echo|78|氛围|echo:4|把末句旋律延后一拍重复，跨入下一轮前收住。
升八度接句|Octave rise|114|流行|lift:12|最后一小节主奏移高八度，听下一轮回落。
降八度收束|Octave fall|90|配乐|lift:-12|末句向下挪一个八度，让高频退场。
高音接力|High pickup|102|游戏|run:1358|末拍加入四个上行音，接回开头。
下行落点|Downward pickup|100|游戏|run:8531|用四个下行短音引出下一个重拍。
邻音转折|Neighbor pickup|98|爵士|run:3232|在末拍快速绕行两个相邻音。
爬升四步|Step climb|118|舞曲|run:5678|末拍逐级走高，切回下一轮。
忽近忽远|Pulse gate|128|电子|gate:2|最后一小节每半拍只留下短促起音。
正拍收门|Quarter gate|110|Funk|gate:4|只保留第四小节正拍上的起音，削去细分。
双拍渐弱|Short fade|88|配乐|fade:8|最后两拍的新音越来越轻，接回开头。
整节渐弱|Bar fade|76|氛围|fade:16|用整个末小节减弱新音，比较短渐弱的区别。`,
};
export const elements = families.flatMap((family) =>
  rows[family.key].split("\n").map((line) => {
    const [name, en, tempo, genre, pattern, tip] = line.split("|");
    const slug = family.key + "-" + en.toLowerCase().replaceAll(" ", "-");
    return {
      family: family.key,
      id: "element:" + slug,
      slug,
      name,
      en,
      bpm: Number(tempo),
      genre,
      pattern,
      tip,
      track: family.track,
      category: family.name,
    };
  }),
);
export const elementById = new Map(elements.map((e) => [e.id, e]));
