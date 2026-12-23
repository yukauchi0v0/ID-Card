// 開業模擬：開局設定與四個階段。

export const DIRECTIONS = [
  {
    id: "tech",
    name: "科技研發",
    description: "用技術解決問題，讓還沒有人做過的東西真的能動起來。",
    eventId: "e2-tech"
  },
  {
    id: "ent",
    name: "娛樂創意",
    description: "做出讓人想分享、想玩、想再回來的內容與體驗。",
    eventId: "e2-ent"
  },
  {
    id: "life",
    name: "生活服務",
    description: "從日常的小麻煩出發，把生活變得更順一點。",
    eventId: "e2-life"
  },
  {
    id: "env",
    name: "環境永續",
    description: "讓公司成長的同時，也讓環境和資源能繼續下去。",
    eventId: "e2-env"
  },
  {
    id: "biz",
    name: "商業貿易",
    description: "看懂市場、找到需求，把東西賣到對的人手上。",
    eventId: "e2-biz"
  },
  {
    id: "mystery",
    name: "神秘產業",
    description: "有些事情無法向一般公司說明，但你們剛好擅長。",
    eventId: "e2-mystery"
  }
];

export const PHILOSOPHIES = [
  { id: "innovation", name: "創新至上", text: "沒有做不到的事，只有還沒想到的方法。" },
  { id: "stable", name: "穩定第一", text: "公司可以不成功，但絕對不能倒閉。" },
  { id: "people", name: "人才為本", text: "員工開心，公司才會成功。" },
  { id: "profit", name: "利益優先", text: "沒有利潤的理想，只是興趣。" },
  { id: "society", name: "社會共好", text: "公司存在的目的，是讓世界變得更好。" },
  { id: "freedom", name: "自由至上", text: "規則就是拿來打破的。" }
];

export const IDENTITIES = [
  {
    id: "genius",
    name: "天才創辦人",
    description: "你曾經在一場科學競賽中意外獲得冠軍。雖然沒有人知道你究竟發明了什麼，但大家一致認為你是個天才。",
    eventId: "special-genius"
  },
  {
    id: "investor",
    name: "神秘投資人",
    description: "一位從未露面的神秘人士突然投資了你的公司。對方只有一個要求：每個月都必須完成一件奇怪的任務。",
    eventId: "special-investor"
  },
  {
    id: "debt",
    name: "負債開局",
    description: "公司還沒正式開業，就收到一封催款通知。你甚至不知道這筆債務是怎麼來的。",
    eventId: "special-debt"
  },
  {
    id: "viral",
    name: "網路爆紅",
    description: "你的公司因為一支完全沒有意義的影片突然爆紅。全世界都在討論你們，但沒有人知道你們究竟是做什麼的。",
    eventId: "special-viral"
  },
  {
    id: "heritage",
    name: "祖傳資產",
    description: "你繼承了一間祖傳企業。裡面有一棟老辦公室、一批不知道用途的設備，以及一本不能打開的帳本。",
    eventId: "special-heritage"
  },
  {
    id: "interns",
    name: "員工全是實習生",
    description: "公司一成立就收到大量履歷，結果所有錄取的人都是第一次工作。大家都很有熱情，但沒有人知道怎麼做。",
    eventId: "special-interns"
  },
  {
    id: "subsidy",
    name: "政府特殊補助",
    description: "你的公司意外獲得一筆政府補助，但申請文件有 800 頁，而且每個月都要提交一份奇怪的成果報告。",
    eventId: "special-subsidy"
  }
];

export const STAGES = [
  {
    id: 1,
    name: "第一階段",
    title: "創業初期",
    settlement: {
      kicker: "第一階段結算",
      headline: "你的公司似乎不太正常",
      body: [
        "你的公司已經成功開業，甚至開始有了一些奇怪的名聲。",
        "不過，真正的麻煩似乎才正要開始。"
      ]
    }
  },
  {
    id: 2,
    name: "第二階段",
    title: "公司開始營運",
    settlement: {
      kicker: "第二階段結算",
      headline: "你的公司似乎開始有點名氣了",
      body: [
        "你的公司已經開始接觸外部客戶，也逐漸受到外界關注。",
        "不過，公司的名聲似乎比實際業務發展得還快。現在甚至有人開始對你們提出各種奇怪的合作邀約。",
        "看來，公司接下來要面對的麻煩，可能不只是辦公室裡的那些事了。"
      ]
    }
  },
  {
    id: 3,
    name: "第三階段",
    title: "成長的代價",
    settlement: {
      kicker: "第三階段結算",
      headline: "你的公司似乎開始失控了",
      body: [
        "公司規模逐漸擴大，開始有自己的工作制度、品牌形象，以及一群對未來充滿想法的員工。",
        "只是，公司似乎也累積了不少以前留下來的問題。有些問題甚至已經不是靠開會就能解決的了。",
        "你開始意識到，經營公司最困難的事情，可能不是找到商機，而是找到能一起把公司撐下去的人。"
      ]
    }
  },
  {
    id: 4,
    name: "第四階段",
    title: "公司的最終考驗",
    settlement: null
  }
];
