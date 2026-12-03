/* 網站導覽小幫手
 * 純前端：關鍵字＋同義詞比對，再用二字片段（bigram）相似度補模糊比對。
 * 不連任何外部服務，訪客打的字不會離開瀏覽器。
 * 用法：<script src="assets/guide-bot.js" data-base=""></script>，data-base 是這頁到網站根目錄的相對路徑。
 */
(function () {
  'use strict';

  var me = document.currentScript;
  var BASE = (me && me.getAttribute('data-base')) || '';
  var ON_HOME = BASE === '' && /(^|\/)(index\.htm)?$/.test(location.pathname);
  var REPO = 'https://github.com/damaria0971731211-sudo/StatSoft_FinalReport_Volleyball';

  /* ---------- 同義詞：把訪客的說法換成知識庫用的詞 ---------- */
  var SYN = {
    '報名': ['報名', '登記', '報到', '參加', '加入', '預約', '怎麼打球', '去打', '想打', '打球', 'signup', 'sign up', 'register', '註冊'],
    '門檻': ['門檻', '限制', '資格', '擋', '放行', '試打', '誤放', '誤擋', '不能報', '被拒', '程度限制', 'threshold'],
    '程度': ['程度', '等級', '級別', '幾級', '實力', '水準', '分級', 'level', '評分', 'rating', '強不強'],
    '自報': ['自報', '自評', '自己報', '自己選', '報高', '報低', '高估', '低估', '虛報', '謊報', '不準', '偏誤', 'bias'],
    '分隊': ['分隊', '分組', '組隊', '排隊伍', '隊伍', '平衡', '均衡', 'team', 'split'],
    '結果': ['結果', '結論', '答案', '發現', '成果', '有效', '有用嗎', '成立', '通過', '過了沒', 'result'],
    '資料': ['資料', '數據', '來源', 'data', 'dataset', '德甲', 'volleystat', 'datavolley', '真實資料'],
    '模擬': ['模擬', '假資料', '虛構', 'simulation', 'simulate', '模擬器'],
    '重跑': ['重跑', '重現', '再現', '重做', '跑一次', '執行', '安裝', 'rerun', 'reproduce', '怎麼跑', 'install', '種子', 'seed'],
    '程式': ['程式', '原始碼', '程式碼', 'code', 'github', 'repo', '倉庫', 'r語言', 'python', '套件'],
    'AI': ['ai', '人工智慧', 'claude', 'gemini', 'chatgpt', 'gpt', '協作', 'vibe', 'skill', 'agent', '提示詞', 'prompt'],
    '模型': ['模型', '方法', '怎麼算', '怎麼估', '公式', '貝氏', 'bayes', '邏輯斯', 'logistic', 'bradley', '階層'],
    '跨館': ['跨館', '不同球館', '別的球館', '其他球館', '各館', '同一把尺', '球館差異', '紀錄不互通', '互通'],
    '新人': ['新人', '新手', '剛加入', '第一次', '沒打過', '冷啟動', '幾局', '多少局', '定級'],
    '球員': ['球員', '個人', '我的檔案', '個人檔案', '可信度', '我的程度', '查人', 'profile'],
    '搭檔': ['搭檔', '默契', '隊友', '合作', '位置', '主攻', '接應', '舉球', '攔中', '自由球員', 'partner'],
    '限制': ['限制', '缺點', '不足', '弱點', '問題在哪', '侷限', 'limitation'],
    '名詞': ['名詞', '是什麼意思', '什麼意思', '看不懂', '解釋', '定義', 'spearman', '後驗', '區間', 'log loss', '收縮', '蛇形', '辭典'],
    '比較': ['elo', 'glicko', '比較方法', '基準', '現成', 'baseline', '其他方法'],
    '檢查': ['檢查', '驗證', '校準', 'hmc', 'mcmc', 'ppc', '後驗預測', '交叉驗證', '準不準', '可靠'],
    '測試': ['測試', 'pytest', 'test', '單元測試', 'bug', '錯誤'],
    '報告': ['報告', '簡報', '影片', '字幕', 'pdf', 'word', 'ppt', 'slides', '書面'],
    '引用': ['引用', '授權', 'license', '文獻', '參考', 'citation', '版權'],
    '個資': ['個資', '隱私', '真實球員', '真人', '公開', 'privacy', '安全'],
    '作者': ['作者', '誰做的', '成員', '分工', '組員', '幾個人', '你們', 'iris'],
    '進度': ['進度', '時程', '還沒完成', '待辦', '什麼時候', '截止', '交件', '定稿', '日期', 'deadline'],
    '野場': ['野場', '政大', '體育館', '晚餐場', '宵夜場', '消夜場', '時段', '幾點', '時間', '場次'],
    '檢定力': ['檢定力', '幾晚', '多少晚', '實驗', 'power', '樣本數', '要試多久'],
    '打不開': ['打不開', '開不了', '載入', '很慢', '跑不動', '當掉', '空白', '離線', '沒反應', 'pyodide'],
    '主問題': ['主問題', '研究問題', '題目', '在做什麼', '做什麼', '主題', '動機', '目的', '摘要'],
    '示範': ['示範', 'demo', '試玩', '玩玩看', '互動', '原型', '操作'],
    '流程圖': ['流程圖', '流程', 'mermaid', 'drawio', '圖']
  };

  /* ---------- 知識庫 ----------
   * kw：比對用的詞（可以是上面 SYN 的代表詞，也可以是原文片段），同一題命中越多分數越高
   * ex：範例問法，給模糊比對用
   * links：[文字, 路徑]，路徑相對於網站根目錄
   */
  var KB = [
    { id: 'signup', label: '怎麼報名', kw: ['報名'], ex: '怎麼報名 我想報名 要去哪裡報名',
      a: ['報名畫面有兩個版本，都在作品展示。Gemini Canvas 版比較像一般球友會看到的畫面；平台示範版可以切換模擬球員，看系統放行、給試打名額還是擋下。',
          '先說明：這是期末專題的示範，資料都是模擬的，不能真的報名政大野場或任何球館。'],
      links: [['報名平台（Gemini Canvas 版）', 'platform/gemini/index.html'], ['平台示範：報名專區', 'platform/index.html#signup']], rel: ['threshold', 'gym', 'profile'] },
    { id: 'threshold', label: '報名門檻怎麼判', kw: ['門檻', '報名門檻', '放行', '試打', '擋下', '誤放'], ex: '報名門檻怎麼決定 為什麼被擋 試打名額',
      a: ['有程度限制的球館，系統會算「這個人實力達到門檻的機率」。機率 0.8 以上直接放行，0.2 以下擋下，中間的給試打名額。',
          '只看自報放行的話，放進來的人大約三分之一其實沒達標；改用比賽紀錄更新後的機率，誤放率從約 24% 降到約 17%。'],
      links: [['統計分析 7：報名門檻要設多嚴', 'index.htm#q-threshold'], ['第 5、6 題完整說明', 'python-team-split/docs/Q5_Q6_結果說明.md']], rel: ['signup', 'selfreport'] },
    { id: 'profile', label: '看一位球員的程度', kw: ['球員', '我的程度', '可信度', '個人檔案', '程度'], ex: '我的程度 怎麼看個人檔案 可信度是什麼',
      a: ['平台示範的「我的分析報告」可以選一位模擬球員，看平台估的程度、可信度，還有跟他自報差幾級。首頁作品展示下面另外有單館版的球員查詢，可以看他最常同隊的搭檔。'],
      links: [['平台示範：我的分析報告', 'platform/index.html#report'], ['作品展示：查一位球員', 'index.htm#d-player']], rel: ['newcomer', 'model'] },
    { id: 'split', label: '怎麼分隊', kw: ['分隊', '怎麼分', '分隊工具'], ex: '怎麼分隊 分隊工具 自動分隊 蛇形',
      a: ['分隊有三種比較：隨機、照自報程度蛇形分、用評分最佳化。可以直接用瀏覽器分隊工具貼名單試，或在平台示範的報名專區看當晚分隊。'],
      links: [['瀏覽器分隊工具', 'python-team-split/web/split.html'], ['平台示範：當晚分隊', 'platform/index.html#split'], ['統計分析 4：三種分隊方法的比較', 'index.htm#s-main']], rel: ['result', 'offline'] },
    { id: 'offline', label: '分隊工具打不開', kw: ['打不開', '分隊工具', '工具'], ex: '分隊工具打不開 一直在載入 很慢',
      a: ['分隊工具要先從網路載入 Pyodide（在瀏覽器裡跑 Python），第一次大約要 20 到 40 秒，等上方狀態顯示載入完成再按。真的不行的話，作品展示有一段離線指令，可以在自己電腦跑同一份程式。'],
      links: [['作品展示：打不開時', 'index.htm#d-offline']], rel: ['split', 'rerun'] },
    { id: 'result', label: '主要結論是什麼', kw: ['結果', '主結果', '結論', '比較準', '更準', '變準', '準嗎'], ex: '結論是什麼 有沒有比較準 結果如何 主結果',
      a: ['分級：會變準。用比分算出來的評分，和真實實力的排序相關比自報高 0.19，超過我事先訂的 0.05。',
          '分隊：有幫助但不多。每局平均分差少約 0.22 分，區間是 0.14 到 0.30，還沒有整段超過 0.2 分的門檻，所以寫「方向一致但未達門檻」。12/18 會用新種子重跑再定案。'],
      links: [['專題摘要', 'index.htm#summary'], ['統計分析 4：主結果', 'index.htm#s-main']], rel: ['question', 'limits', 'baseline'] },
    { id: 'question', label: '這個專題在做什麼', kw: ['主問題', '在做什麼', '動機'], ex: '這個網站在做什麼 研究問題是什麼 為什麼要做',
      a: ['我在政大野場和校外球館打球，常遇到分隊一面倒，因為程度都是自己報，各館紀錄又不互通。這個專題做跨球館評分平台的統計核心：每人一份檔案，在哪一館打的比分都會更新評分，再拿評分來設報名門檻和分隊。',
          '主問題：跨館累積的評分，會不會比自報更準、分隊更均衡。'],
      links: [['專題摘要', 'index.htm#summary'], ['統計分析 1：每個功能背後的統計問題', 'index.htm#s-map']], rel: ['result', 'demo'] },
    { id: 'demo', label: '有什麼可以玩', kw: ['示範', '作品', '試玩'], ex: '有什麼可以玩 作品展示 demo',
      a: ['作品展示有三個可以操作的原型：平台示範（個人檔案、報名、分隊）、瀏覽器分隊工具，以及 Gemini Canvas 做的報名平台。想快速看懂，建議從平台示範開始，選 U0051 這位球員試試看。'],
      links: [['作品展示', 'index.htm#demo'], ['平台示範', 'platform/index.html']], rel: ['signup', 'split'] },
    { id: 'selfreport', label: '自報程度準不準', kw: ['自報', '報高', '高估'], ex: '自報準不準 大家會報高嗎 自報偏誤結果',
      a: ['4 館模擬的 150 人裡，自報平均比比賽估出的級別高 0.55 級（95% 區間 0.35 到 0.76）。53% 的人報高、25% 報低；比賽估出 3 級的人，有 54% 自稱 4 級以上。'],
      links: [['統計分析 7：自報程度準不準', 'index.htm#q-selfreport'], ['自報偏誤檢定說明', 'self-report-bias/README.md']], rel: ['levelwidth', 'threshold'] },
    { id: 'levelwidth', label: '一級有多寬', kw: ['一級', '級距', '切點', '多寬'], ex: '一級要多寬 級距怎麼定 切點依據',
      a: ['比分只看得出誰比誰強，要說「報高」得先定一把尺。我參考德甲同一聯賽內的實力分散，讓相鄰兩級差 2 個標準差，大約是前段班對後段班。換成比賽來說，差一級的隊伍打 25 分局約 81% 會贏。換成最窄到最寬的級寬，結論幾乎不變。'],
      links: [['統計分析 7：級距的依據', 'index.htm#q-levelwidth']], rel: ['selfreport', 'data'] },
    { id: 'crossvenue', label: '跨館能比嗎', kw: ['跨館'], ex: '不同球館的程度能比嗎 各館的中級一樣嗎',
      a: ['可以，前提是有人在不同館打過球，模型靠這些人把各館對齊。模擬裡每館只要約 2 個人去別館打，就能放上同一把尺；完全沒人跨館時，模型會把區間放寬，老實表示比不出來。'],
      links: [['統計分析 7：跨館能不能用同一把尺', 'index.htm#q-crossvenue']], rel: ['model', 'newcomer'] },
    { id: 'newcomer', label: '新人要打幾局', kw: ['新人', '幾局'], ex: '新人要打幾局才準 剛加入的人怎麼辦',
      a: ['剛加入的人先相信自報，打越多越由比分決定。隨機排隊時，自報準確的新人約要 53 局（約 11 晚），區間才縮到一個級距。另外有試「4 人小隊配穩定老手」的定級場排法，可以更快。'],
      links: [['統計分析 7：新人要打幾局', 'index.htm#q-newcomer']], rel: ['profile', 'model'] },
    { id: 'power', label: '真實球館要試幾晚', kw: ['檢定力', '幾晚'], ex: '真的要驗證要試幾晚 檢定力分析',
      a: ['評分分隊對隨機分隊，每組約 64 晚，一個球館約 16 週。對自報蛇形效果小，每組約 512 晚，單館要兩年多，串 20 館大約 6 到 7 週。分派一定要以「晚」為單位，不然誤報率會從 5% 變成 7% 到 8%。'],
      links: [['統計分析 7：要試幾晚', 'index.htm#q-power']], rel: ['result', 'split'] },
    { id: 'model', label: '評分模型怎麼算', kw: ['模型', '怎麼算', '貝氏'], ex: '評分怎麼算 用什麼模型 公式',
      a: ['每一球當成一次「誰得分」的試驗，兩隊實力差越大，強隊越容易得分。自報程度當起點（先驗），比賽打越多就越相信比分。每家球館可以有不同的平均水準，用經驗貝氏估計，只用 base R 和 Matrix。'],
      links: [['統計分析 3：評分模型', 'index.htm#s-model'], ['R 模型 README', 'r-rating-model/README.md'], ['R 平台版報告', 'r-rating-model/platform_report.html']], rel: ['baseline', 'checks'] },
    { id: 'baseline', label: '和 Elo 比', kw: ['比較', 'elo', 'glicko'], ex: '為什麼不用 Elo 和 Glicko 比起來如何',
      a: ['30 份模擬資料上，本專題的模型排序最準；最接近的是「每球版 Elo 加自報當起點」，平均還差 0.06。德甲真實比分上 log loss 也比 Elo、Glicko 低。沒有用自報當起點的 Elo、Glicko 甚至比只看自報還差，因為 8 週的比賽量不夠讓它們從零學起。'],
      links: [['統計分析 5：和現成方法比', 'index.htm#s-baseline']], rel: ['model', 'checks'] },
    { id: 'checks', label: '模型可靠嗎', kw: ['檢查', '校準', 'hmc'], ex: '模型可不可靠 有沒有驗證 機率準不準',
      a: ['我做了四種檢查：拆掉模型各部分看預測力、檢查機率準不準（校準）、用自己寫的 HMC 跑完整貝氏對照近似算法、用後驗預測檢查看「每球獨立」的假設。其中有兩個不利結果，像是真實比分比模型以為的更接近，都照實寫在 6.4 節。'],
      links: [['統計分析 6：模型檢查', 'index.htm#s-checks']], rel: ['limits', 'model'] },
    { id: 'partner', label: '搭檔默契', kw: ['搭檔', '默契', '位置'], ex: '誰跟誰最有默契 位置分析 主攻接應',
      a: ['搭檔次數算得出來，默契估不出來。6 週裡最多的一對也只同隊 19 局，每一對默契的 95% 區間都跨過 0，所以分隊只用個人實力。位置的攻擊得分率差異，主要是各位置剛好分到哪些人，不是位置本身的效果。'],
      links: [['統計分析 8：搭檔與位置', 'index.htm#s-players'], ['作品展示：查一位球員', 'index.htm#d-player']], rel: ['split', 'limits'] },
    { id: 'limits', label: '有什麼限制', kw: ['限制', '缺點'], ex: '這個研究有什麼限制 缺點是什麼',
      a: ['最大的限制是球員和球館都是模擬的，德甲只借分布形狀。另外模型假設每一球獨立，只有 4 家球館，自報換成實力尺度時用了模擬真值的斜率，模擬器裡也沒有「進步」。上線前要用真實試打資料重新校準。'],
      links: [['統計分析 9：限制', 'index.htm#s-limits']], rel: ['data', 'checks'] },
    { id: 'terms', label: '名詞看不懂', kw: ['名詞', 'spearman', '後驗', '蛇形', '收縮', 'log loss'], ex: 'spearman 是什麼 後驗機率是什麼意思 看不懂',
      a: ['統計分析最後一節有名詞小辭典，Spearman 相關、95% 區間、後驗機率、蛇形分隊、log loss、誤放誤擋、收縮都有白話解釋。'],
      links: [['統計分析 10：名詞小辭典', 'index.htm#s-terms']], rel: ['model', 'result'] },
    { id: 'data', label: '資料從哪來', kw: ['資料', '來源', '德甲'], ex: '資料從哪裡來 有用真實資料嗎 資料來源',
      a: ['沒有蒐集任何野場的個人資料。用了兩份公開資料：DataVolley 範例比賽（MIT）校準模擬器，德甲 6,330 局比分（volleystat，CC0）驗證模型。主問題用 4 家模擬球館、150 位模擬球員回答。'],
      links: [['程式與資料：資料來源與授權', 'index.htm#c-data'], ['統計分析 2：資料', 'index.htm#s-data'], ['資料字典（欄位說明）', 'volley-sim/README.md']], rel: ['privacy', 'rerun'] },
    { id: 'sim', label: '模擬資料怎麼做的', kw: ['模擬'], ex: '模擬資料怎麼產生 模擬器 假資料',
      a: ['自報程度 = 真實實力 ＋ 主場的自評文化 ＋ 整體高估 ＋ 個人誤差，再切成 1 到 5 級。比賽逐球模擬，發球、攻擊、失誤機率用 DataVolley 範例校準。真實實力只放在 truth/，模型讀不到。主資料種子是 20261126。'],
      links: [['統計分析 2：模擬資料怎麼產生', 'index.htm#s-data'], ['模擬器 README', 'volley-sim/README.md']], rel: ['data', 'rerun'] },
    { id: 'rerun', label: '怎麼重跑', kw: ['重跑', '安裝'], ex: '怎麼重跑 怎麼重現結果 要裝什麼',
      a: ['所有隨機過程都有固定種子。先 pip install -r requirements.txt，再依序跑模擬器、Python 模擬與測試、R 分析。完整步驟和每一步大概要多久寫在 README。'],
      links: [['程式與資料：重跑主要結果', 'index.htm#c-rerun'], ['README（完整步驟）', 'README.md']], rel: ['code', 'tests'] },
    { id: 'code', label: '程式在哪', kw: ['程式'], ex: '程式碼在哪 GitHub 用什麼語言',
      a: ['程式全部在 GitHub。volley-sim 是模擬器（Python），r-rating-model 是評分模型（R），python-team-split 是報名、分隊與實驗設計（Python），self-report-bias 是自報偏誤檢定（R）。'],
      links: [['程式與資料：程式', 'index.htm#c-code'], ['GitHub repo', REPO]], rel: ['rerun', 'tests'] },
    { id: 'tests', label: '有沒有測試', kw: ['測試'], ex: '有沒有測試 怎麼確認程式沒錯',
      a: ['Python 部分有 pytest 60 項，全部通過；兩個模擬器用同一個種子重跑，輸出逐位元相同。分隊另外用 AI skill 跑了 5 次，8 人時和暴力解比對，抓到一個人數統計錯誤並修好。'],
      links: [['作品展示：測試摘要', 'index.htm#d-tests'], ['Skill 執行與錯誤修正', 'ai-skill/docs/skill-run-log.md']], rel: ['rerun', 'ai'] },
    { id: 'ai', label: 'AI 怎麼用', kw: ['AI'], ex: '有用 AI 嗎 AI 協作 怎麼跟 AI 合作',
      a: ['我主要用 Claude 討論題目、寫程式草稿、整理紀錄，所有數字都由 R 和 Python 算出來，AI 寫的程式我會看過並跑測試。每個重要決定都有記錄 AI 的建議和我採用或不採用的理由。報名平台的畫面另外用 Gemini Canvas 產生。'],
      links: [['AI 協作', 'index.htm#ai'], ['關鍵決策', 'index.htm#a-decisions'], ['AI 協作階段大綱', 'ai-log/00_階段大綱.md']], rel: ['skill', 'gemini'] },
    { id: 'skill', label: 'AI skill 是什麼', kw: ['skill', 'balance'], ex: 'AI skill 是什麼 balance-teams',
      a: ['balance-teams 是我做的分隊平衡檢核 skill，跑了 5 次，包含髒資料和人數不足兩個邊界案例，過程中修掉一個錯誤。'],
      links: [['SKILL.md', 'ai-skill/skills/balance-teams/SKILL.md'], ['AI 協作：證據檔', 'index.htm#a-evidence']], rel: ['ai', 'tests'] },
    { id: 'gemini', label: 'Gemini Canvas 版', kw: ['gemini', 'canvas'], ex: 'Gemini Canvas 版是什麼',
      a: ['Gemini Canvas 版是把同一套想法做成一般球友會看到的報名畫面，有首頁、我的檔案、報名、分隊結果、球館五個分頁。版面由 Gemini 依我寫的需求產生，數據沿用本專題的模擬結果。'],
      links: [['報名平台（Gemini Canvas 版）', 'platform/gemini/index.html'], ['作品展示：說明', 'index.htm#d-gemini'], ['提示詞與產出過程', 'ai-log/2026-12-03_gemini_canvas.md']], rel: ['signup', 'ai'] },
    { id: 'flow', label: '有哪些流程圖', kw: ['流程圖', '時序圖', '甘特圖', '時程圖'], ex: '有流程圖嗎 AI 工作流程 資料流程 報名流程',
      a: ['網站裡有四張用 Mermaid 畫的圖：作品展示有「報名到分隊」的時序圖，統計分析第 2 節有資料與分析流程圖，AI 協作有六個階段的協作流程圖，分工與歷程有時程甘特圖。點圖可以放大，原始碼也放在 docs/diagrams/。'],
      links: [['報名到分隊的時序圖', 'index.htm#d-flow'], ['資料與分析流程圖', 'index.htm#s-data'], ['AI 協作流程圖', 'index.htm#a-tools'], ['時程甘特圖', 'index.htm#t-history']], rel: ['ai', 'progress'] },
    { id: 'team', label: '誰做的', kw: ['作者'], ex: '誰做的 組員有誰 分工',
      a: ['這是我（Iris）一個人一組的專題，題目、主問題與門檻、方法選擇和全部成果的審查整合都是我負責。交叉檢查會請外部同學在 12/17 前試跑補足。'],
      links: [['分工與歷程', 'index.htm#team']], rel: ['progress', 'ai'] },
    { id: 'progress', label: '進度與時程', kw: ['進度', '交件', '定稿'], ex: '現在進度到哪 什麼時候交 還沒完成什麼',
      a: ['12/17 前完成測試版和外部同學試跑，12/18 做確認性試驗（新種子重跑 1,000 次）並定稿交件。書面報告、簡報和影片也是 12/18 定稿。'],
      links: [['合作歷程', 'index.htm#t-history'], ['還沒完成的事', 'index.htm#t-todo']], rel: ['report', 'result'] },
    { id: 'report', label: '報告和簡報', kw: ['報告'], ex: '報告在哪 簡報 影片',
      a: ['書面報告、簡報、影片和字幕都放在「報告與引用」，12/18 定稿後會更新檔案。R 的平台版和單館版 HTML 報告現在就可以看。'],
      links: [['報告與媒體', 'index.htm#media'], ['R 平台版報告', 'r-rating-model/platform_report.html']], rel: ['cite', 'progress'] },
    { id: 'cite', label: '引用與授權', kw: ['引用', '授權'], ex: '資料授權 引用文獻 參考資料',
      a: ['D1 datavolley 是 MIT，D2 volleystat 是 CC0，瀏覽器跑 Python 用的 Pyodide 是 MPL-2.0。方法文獻有 Berger 1982、Glickman 1999、Hoffman & Gelman 2014、Murphy 1973。'],
      links: [['公開與引用', 'index.htm#m-cite']], rel: ['data', 'privacy'] },
    { id: 'privacy', label: '有真實個資嗎', kw: ['個資'], ex: '有用到真實球員嗎 個資 隱私',
      a: ['沒有。網站、程式和資料全部公開，裡面沒有任何真實球員，模擬球員一律用代號。真平台的個資設計寫在報告：跨館紀錄要本人同意、評分不公開排名、對球館只顯示「是否達門檻」。'],
      links: [['公開範圍與已知問題', 'index.htm#m-scope']], rel: ['data', 'cite'] },
    { id: 'gym', label: '政大野場時段', kw: ['野場'], ex: '政大野場什麼時候 晚餐場幾點 宵夜場',
      a: ['政大體育館野場是晚餐場 18:00 到 19:30、宵夜場 22:00 到 23:30，依隊伍數量打 15 或 20 分，一晚大約 4 到 6 隊。網站裡的 V01 是照這個時段和賽制設計的模擬球館，報名資料也都是模擬的。'],
      links: [['統計分析 2：4 家模擬球館', 'index.htm#s-data']], rel: ['signup', 'question'] }
  ];
  var BY_ID = {};
  KB.forEach(function (e) { BY_ID[e.id] = e; });

  var START = ['result', 'signup', 'selfreport', 'data', 'rerun', 'ai'];

  /* ---------- 文字正規化 ---------- */
  // 常見簡體字轉繁體，讓用簡體輸入的人也找得到
  var S2T = {'报': '報', '队': '隊', '数': '數', '据': '據', '结': '結', '论': '論', '准': '準', '级': '級', '别': '別', '馆': '館', '赛': '賽', '门': '門', '槛': '檻', '试': '試', '验': '驗', '么': '麼', '样': '樣', '这': '這', '个': '個', '们': '們', '资': '資', '来': '來', '码': '碼', '现': '現', '实': '實', '际': '際', '检': '檢', '测': '測', '题': '題', '问': '問', '载': '載', '开': '開', '时': '時', '间': '間', '场': '場', '组': '組', '员': '員', '态': '態', '为': '為', '吗': '嗎', '图': '圖', '简': '簡', '义': '義', '协': '協', '对': '對', '评': '評', '误': '誤', '经': '經', '贝': '貝', '叶': '葉', '递': '遞', '帮': '幫', '谁': '誰', '谢': '謝', '页': '頁', '链': '鏈', '连': '連', '网': '網', '团': '團', '练': '練', '选': '選', '择': '擇', '证': '證', '册': '冊', '读': '讀', '规': '規', '则': '則', '设': '設', '计': '計', '献': '獻', '权': '權', '隐': '隱'};
  function norm(s) {
    s = String(s || '');
    if (s.normalize) s = s.normalize('NFKC');
    s = s.toLowerCase().replace(/[臺]/g, '台').replace(/消夜/g, '宵夜');
    var out = '';
    for (var i = 0; i < s.length; i++) out += S2T[s[i]] || s[i];
    return out.replace(/[\s.,!?;:'"`~@#$%^&*()\[\]{}<>\/\\|+=_\-，。、！？；：「」『』（）《》〈〉…—～·]/g, '');
  }

  // 每個 SYN 代表詞的所有說法（已正規化，長的先比）
  var SYN_N = {};
  Object.keys(SYN).forEach(function (k) {
    SYN_N[norm(k)] = SYN[k].map(norm).sort(function (a, b) { return b.length - a.length; });
  });

  function bigrams(s) {
    var g = {};
    if (s.length < 2) { if (s) g[s] = 1; return g; }
    for (var i = 0; i < s.length - 1; i++) g[s.substr(i, 2)] = 1;
    return g;
  }
  function dice(a, b) {
    var n = 0, na = 0, nb = 0, k;
    for (k in a) { na++; if (b[k]) n++; }
    for (k in b) nb++;
    return na + nb ? 2 * n / (na + nb) : 0;
  }

  KB.forEach(function (e) {
    e.kwN = e.kw.map(norm);
    e.exG = e.ex.split(/\s+/).map(function (x) { return bigrams(norm(x)); });
  });

  function hit(q, term) {
    var vs = SYN_N[term];
    if (vs) { for (var i = 0; i < vs.length; i++) if (q.indexOf(vs[i]) >= 0) return vs[i].length; return 0; }
    return q.indexOf(term) >= 0 ? term.length : 0;
  }

  function rank(raw) {
    var q = norm(raw), gq = bigrams(q);
    if (!q) return [];
    return KB.map(function (e) {
      var s = 0;
      e.kwN.forEach(function (t, i) {
        var L = hit(q, t);
        if (L) s += (i === 0 ? 3 : 2) + Math.min(L, 4) * 0.25;
      });
      var best = 0;
      e.exG.forEach(function (g) { best = Math.max(best, dice(gq, g)); });
      s += best * 4;
      return { e: e, s: s };
    }).sort(function (a, b) { return b.s - a.s; });
  }

  /* ---------- 閒聊與特殊情況 ---------- */
  function small(raw) {
    var q = norm(raw);
    if (/^(你好|嗨|哈囉|hi|hello|hey|安安|午安|早安|晚安)+$/.test(q))
      return { a: ['嗨！我是這個網站的導覽小幫手，可以幫你找到對應的頁面。直接打你想問的，或點下面的常見問題。'], chips: START };
    if (/(謝謝|感謝|thank|thx|3q)/.test(q) && q.length <= 8)
      return { a: ['不客氣，有其他想找的再問我。'], chips: [] };
    if (/(你是誰|你是ai|你是機器人|你會什麼|怎麼用你|你能做什麼)/.test(q))
      return { a: ['我是網站裡的導覽小幫手，只會依關鍵字幫你找到網站裡對應的段落，不會上網查資料，也不是聊天用的 AI。你打的字只在你的瀏覽器裡比對，不會傳到任何地方。'], chips: START };
    if (/(目錄|全部|有哪些|網站地圖|sitemap|選單|menu)/.test(q)) return { dir: true };
    return null;
  }

  var DIR = [
    ['專題摘要：一句話結論、主問題', 'index.htm#summary'],
    ['作品展示：平台示範、分隊工具、報名平台', 'index.htm#demo'],
    ['統計分析：資料、模型、結果、檢查', 'index.htm#analysis'],
    ['程式與資料：來源、程式、怎麼重跑', 'index.htm#code'],
    ['AI 協作：流程、關鍵決策、證據', 'index.htm#ai'],
    ['分工與歷程：時程與待辦', 'index.htm#team'],
    ['報告與引用：報告、簡報、授權', 'index.htm#media']
  ];

  /* ---------- 介面 ---------- */
  function h(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function href(p) {
    if (/^https?:/.test(p)) return p;
    if (ON_HOME && p.indexOf('index.htm#') === 0) return p.slice(9);
    return BASE + p;
  }

  var launch = h('button', 'gb-launch');
  launch.type = 'button';
  launch.setAttribute('aria-expanded', 'false');
  launch.setAttribute('aria-controls', 'gb-panel');
  launch.setAttribute('aria-label', '開啟網站導覽小幫手');
  launch.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8a2.5 2.5 0 0 1-2.5 2.5H10l-4.2 3.6c-.5.4-1.3 0-1.3-.6V16A2.5 2.5 0 0 1 4 13.5z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><circle cx="9" cy="9.6" r="1.2" fill="#ff8a3d"/><circle cx="12" cy="9.6" r="1.2" fill="#ff8a3d"/><circle cx="15" cy="9.6" r="1.2" fill="#ff8a3d"/></svg><span>有問題問我</span>';

  var panel = h('section', 'gb-panel');
  panel.id = 'gb-panel';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', '網站導覽小幫手');
  panel.innerHTML =
    '<div class="gb-head"><div class="gb-title"><b>網站導覽小幫手</b><small>問我在哪裡可以找到什麼</small></div>' +
    '<button type="button" class="gb-x" aria-label="關閉">×</button></div>' +
    '<div class="gb-log" aria-live="polite"></div>' +
    '<form class="gb-form" autocomplete="off"><input type="text" maxlength="120" placeholder="例如：怎麼報名、資料從哪來" aria-label="輸入問題"><button type="submit">送出</button></form>' +
    '<div class="gb-foot">依關鍵字找網站內容，不連外部服務</div>';

  var log = panel.querySelector('.gb-log');
  var input = panel.querySelector('input');
  var greeted = false;

  function scrollEnd() { log.scrollTop = log.scrollHeight; }

  function say(who, paras) {
    var m = h('div', 'gb-msg ' + (who === 'me' ? 'gb-me' : 'gb-bot'));
    (Array.isArray(paras) ? paras : [paras]).forEach(function (t) { m.appendChild(h('p', null, t)); });
    log.appendChild(m);
    return m;
  }
  function addLinks(m, links) {
    if (!links || !links.length) return;
    var box = h('div', 'gb-links');
    links.forEach(function (l) {
      var a = h('a', null, l[0]);
      a.href = href(l[1]);
      if (/^https?:/.test(l[1])) { a.target = '_blank'; a.rel = 'noopener'; }
      box.appendChild(a);
    });
    m.appendChild(box);
  }
  function addChips(ids, title) {
    ids = ids.filter(function (id) { return BY_ID[id]; });
    if (!ids.length) return;
    if (title) log.appendChild(h('div', 'gb-sub', title));
    var row = h('div', 'gb-chips');
    ids.forEach(function (id) {
      var c = h('button', 'gb-chip', BY_ID[id].label);
      c.type = 'button';
      c.addEventListener('click', function () { ask(BY_ID[id].label, id); });
      row.appendChild(c);
    });
    log.appendChild(row);
  }

  function greet() {
    if (greeted) return;
    greeted = true;
    say('bot', ['嗨，我可以幫你找到網站裡對應的地方。直接打問題，或點下面常被問到的。']);
    addChips(START);
  }

  function answer(e) {
    var m = say('bot', e.a);
    addLinks(m, e.links);
    addChips(e.rel || [], '你可能也想看');
  }

  function directory(prefix) {
    var m = say('bot', prefix);
    addLinks(m, DIR);
  }

  function ask(text, forceId) {
    text = String(text || '').trim();
    if (!text) return;
    say('me', text);
    if (forceId) { answer(BY_ID[forceId]); scrollEnd(); return; }

    var sm = small(text);
    if (sm && sm.dir) directory('網站分成這幾個分頁：');
    else if (sm) { say('bot', sm.a); addChips(sm.chips || []); }
    else {
      var r = rank(text);
      var top = r[0];
      if (top && top.s >= 2.4) {
        answer(top.e);
      } else if (top && top.s >= 1.4) {
        say('bot', '我不太確定你想找哪一個，是下面其中一個嗎？');
        addChips(r.slice(0, 3).map(function (x) { return x.e.id; }));
      } else {
        directory(['這題我找不到對應的段落。換個說法試試，或從網站的分頁找：']);
        addChips(START, '常被問到的');
      }
    }
    scrollEnd();
  }

  function open() {
    panel.classList.add('open');
    launch.setAttribute('aria-expanded', 'true');
    greet();
    scrollEnd();
    if (window.matchMedia('(min-width: 561px)').matches) input.focus();
  }
  function close() {
    panel.classList.remove('open');
    launch.setAttribute('aria-expanded', 'false');
    launch.focus();
  }

  launch.addEventListener('click', open);
  panel.querySelector('.gb-x').addEventListener('click', close);
  panel.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') close(); });
  panel.querySelector('form').addEventListener('submit', function (ev) {
    ev.preventDefault();
    var v = input.value;
    input.value = '';
    ask(v);
  });

  // 站內錨點：同一個 hash 再點一次時，app.js 收不到 hashchange，這裡自己捲過去並閃一下
  log.addEventListener('click', function (ev) {
    var a = ev.target.closest && ev.target.closest('a');
    if (!a) return;
    var raw = a.getAttribute('href') || '';
    if (raw.charAt(0) !== '#') return;
    if (window.matchMedia('(max-width: 560px)').matches) close();
    var id = raw.slice(1), t = document.getElementById(id) || document.getElementById('p-' + id);
    if (location.hash === raw) { ev.preventDefault(); if (t) t.scrollIntoView({ block: 'start' }); }
    setTimeout(function () {
      var el = document.getElementById(id);
      if (el && !el.classList.contains('panel')) {
        el.classList.remove('gb-flash'); void el.offsetWidth; el.classList.add('gb-flash');
      }
    }, 60);
  });

  document.body.appendChild(launch);
  document.body.appendChild(panel);

  // 給自動測試用
  window.__guideBot = { rank: function (q) { return rank(q).slice(0, 3).map(function (x) { return [x.e.id, +x.s.toFixed(2)]; }); }, ask: ask, open: open };
})();
