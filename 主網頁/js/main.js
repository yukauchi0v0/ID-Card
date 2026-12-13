/**
 * IDCARD 首頁互動
 * 1. nav 捲動狀態  2. hero 無限輪播  3. 作品集磁磚  4. 合作夥伴跑馬燈
 * 5. 進場動畫  6. 數字計數  7. FAQ 手風琴
 */
/* ---------------- 1. NAV ---------------- */
function initNav(){
  const nav = document.getElementById('nav');
  if(!nav) return;
  const onScroll = () => nav.classList.toggle('is-scrolled', window.scrollY > 10);
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });
}

/* ---------------- 2. HERO 輪播 ---------------- */
const HERO_SLIDES = [
  { img: 'images/placeholder.jpg', title: "MUSINSA Store NFC Check-in", sub: "MUSINSA" },
  { img: 'images/placeholder.jpg', float: 'images/placeholder.jpg', title: "Snackie Gemini Campus NFC Digital Student ID", sub: "Google Gemini × Jeongwaja" },
  { img: 'images/placeholder.jpg', title: "Save the Children Red Bell NFC Acrylic Keyring", sub: "Save the Children" },
  { img: 'images/placeholder.jpg', float: 'images/placeholder.jpg', title: "YEBISU NFC Acrylic Keyring", sub: "YEBISU" },
  { img: 'images/placeholder.jpg', float: 'images/placeholder.jpg', title: "Yuanta Friends Ollatiger NFC Plush Collection", sub: "Yuanta Securities" },
  { img: 'images/placeholder.jpg', float: 'images/placeholder.jpg', title: "CHZZK LCK Victory Charm NFC Acrylic Keyring", sub: "CHZZK" },
  { img: 'images/placeholder.jpg', float: 'images/placeholder.jpg', title: "MUSINSA Beauty Festa NFC Beauty Persona", sub: "MUSINSA" },
  { img: 'images/placeholder.jpg', title: "Student Startup Team 300+ Puzzle NFC Acrylic Keyring", sub: "Student Startup Team 300+" },
  { img: 'images/placeholder.jpg', title: "HOLLOW JAN 2026 France Tour NFC Acrylic Keyring", sub: "HOLLOW JAN" },
  { img: 'images/placeholder.jpg', float: 'images/placeholder.jpg', title: "Olive Young NFC Check-in Rally in Seongsu", sub: "Olive Young" },
  { img: 'images/placeholder.jpg', float: 'images/placeholder.jpg', title: "Maeil Dairies Maeil Soy Milk NFC PVC Keyring", sub: "Maeil Dairies" },
  { img: 'images/placeholder.jpg', float: 'images/placeholder.jpg', title: "Galaxy Store NFC On-Site Visit Event", sub: "Galaxy Store" },
  { img: 'images/placeholder.jpg', float: 'images/placeholder.jpg', title: "Good Neighbors Turni NFC Plush Doll", sub: "Good Neighbors" },
  { img: 'images/placeholder.jpg', title: "Secretly, Greatly NFC PVC Card", sub: "Juda Culture" },
  { img: 'images/placeholder.jpg', title: "Samsung KODEX NFC Plush Doll", sub: "Kodex" },
  { img: 'images/placeholder.jpg', float: 'images/placeholder.jpg', title: "Chris Brown Concert NFC CD Keyring", sub: "BREEZY BOWL XX" },
  { img: 'images/placeholder.jpg', title: "Dongducheon City Hall DDC NFC Plush Doll", sub: "Dongducheon City" },
  { img: 'images/placeholder.jpg', title: "COEX 40th Anniversary NFC Acrylic Keyring", sub: "COEX" },
  { img: 'images/placeholder.jpg', float: 'images/placeholder.jpg', title: "DONDONZ Diary NFC Plush Doll", sub: "DONDONZ" },
  { img: 'images/placeholder.jpg', float: 'images/placeholder.jpg', title: "Google PLAYTIME 2025 Korea (NFC)", sub: "Google" },
  { img: 'images/placeholder.jpg', title: "The Salvation Army Leather NFC Keyring", sub: "The Salvation Army" },
  { img: 'images/placeholder.jpg', float: 'images/placeholder.jpg', title: "DONDONZ The Hyundai NFC Pop-Up", sub: "DONDONZ" },
  { img: 'images/placeholder.jpg', float: 'images/placeholder.jpg', title: "Indie Music Festival NFC Reward Booth", sub: "All That IMC" },
  { img: 'images/placeholder.jpg', float: 'images/placeholder.jpg', title: "Monkey Shoulder Yonghadang Lucky NFC Keyring", sub: "Monkey Shoulder" },
  { img: 'images/placeholder.jpg', title: "Kanye West [YE] VIP NFC Keyring", sub: "CHANNEL CANDY" },
  { img: 'images/placeholder.jpg', float: 'images/placeholder.jpg', title: "Bae Jaecheol NFC CD", sub: "HProject" },
  { img: 'images/placeholder.jpg', float: 'images/placeholder.jpg', title: "BbangBbang's Tarot House NFC Keyring", sub: "Bbangbbang's diary" },
  { img: 'images/placeholder.jpg', float: 'images/placeholder.jpg', title: "Tarot Cat NFC Keyring", sub: "Mignon Mansion" },
  { img: 'images/placeholder.jpg', float: 'images/placeholder.jpg', title: "Lucky NFC Keyring", sub: "No Plastic Sunday" },
  { img: 'images/placeholder.jpg', float: 'images/placeholder.jpg', title: "AI Bible NFC Keyring", sub: "ETRNL VAULT" },
  { img: 'images/placeholder.jpg', float: 'images/placeholder.jpg', title: "OIMU Bok NFC Keyring", sub: "OIMU X No Plastic Sunday" },
  { img: 'images/placeholder.jpg', float: 'images/placeholder.jpg', title: "Bbang Bbang-i Tap Tap NFC Keyring", sub: "Bbangbbang's diary" },
  { img: 'images/placeholder.jpg', title: "CASIO 50th Anniversary NFC Cassette Keyring", sub: "CASIO" },
  { img: 'images/placeholder.jpg', float: 'images/placeholder.jpg', title: "THE ORIGINAL WEEKEND(NFC)", sub: "ADIDAS" },
  { img: 'images/placeholder.jpg', title: "Coca-Cola Marketing Campaign NFC CD", sub: "Coca Cola" },
  { img: 'images/placeholder.jpg', float: 'images/placeholder.jpg', title: "DADAZ NFT NFC Keyring", sub: "PRINT BAKERY & DADAZ" },
  { img: 'images/placeholder.jpg', float: 'images/placeholder.jpg', title: "DONDONZ Lucky NFC Doll", sub: "DONDONZ" },
  { img: 'images/placeholder.jpg', float: 'images/placeholder.jpg', title: "DONDONZ Simeong-i NFC Doll", sub: "DONDONZ" },
  { img: 'images/placeholder.jpg', float: 'images/placeholder.jpg', title: "Heart-Fluttering Bravo Cone Love Fortune NFC Keyring", sub: "Haitai" },
  { img: 'images/placeholder.jpg', float: 'images/placeholder.jpg', title: "Onion Koongya Lunch Recommendation NFC Doll", sub: "Koongya Restaurants" },
  { img: 'images/placeholder.jpg', float: 'images/placeholder.jpg', title: "Lucky Oltoki NFC Keyring", sub: "Olivet" },
  { img: 'images/placeholder.jpg', float: 'images/placeholder.jpg', title: "Choigosim Worry Counseling Center NFC Keyring", sub: "Choigosim X No Plastic Sunday" }
];

function slideMarkup(item){
  return `
    <div class="slide">
      <div class="slide__card">
        <img class="slide__img slide__img--base" src="${item.img}" alt="${item.title}" loading="lazy">
        <img class="slide__img slide__img--hover" src="${item.img}" alt="" aria-hidden="true" loading="lazy">
        ${item.float ? `<div class="slide__float"><img src="${item.img}" alt="" aria-hidden="true"></div>` : ''}
        <div class="slide__overlay">
          <h6 class="slide__title">${item.title}</h6>
          <p class="slide__sub">${item.sub}</p>
        </div>
      </div>
    </div>`;
}

function initHero(){
  const track = document.querySelector('.hero__track');
  if(!track) return;
  track.innerHTML = HERO_SLIDES.map(s => '<div class="slide"><div class="slide__card">'
    + '<img class="slide__img slide__img--base" src="' + s.img + '" alt="' + s.title + '" loading="eager">'
    + (s.float ? '<div class="slide__float"><img src="' + s.float + '" alt="" aria-hidden="true" loading="lazy"></div>' : '')
    + '<div class="slide__overlay"><h6 class="slide__title">' + s.title + '</h6><p class="slide__sub">' + s.sub + '</p></div>'
    + '</div></div>').join('');

  const COUNT = HERO_SLIDES.length;
  const SPEED = 2000;
  const START_INDEX = 1;
  const slideW = () => track.firstElementChild ? track.firstElementChild.getBoundingClientRect().width : 380;
  const STEP = () => slideW() + 16;
  let index = START_INDEX;
  const BASE_SHIFT = 1188;
  const FIRST_X = 4; // 首屏第 3 張的左緣對齊原站 x=4
  const originX = () => {
    const sl = track.parentElement;
    if(!sl) return 0;
    const r = sl.getBoundingClientRect();
    return r.left + sl.clientLeft;
  };

  // 原站 Swiper：loop 模式、「不複製 DOM」，位置以 translate3d 位移（可為負 x 以顯示前一張）、
  // 每 SPEED+3000ms 前進一張；回頂時 index 回到 1。
  // 讓 index 這張的左緣落在 hero 容器內 x = FIRST_X
  const offset = (i) => FIRST_X - (i - START_INDEX) * STEP();

  let raf = null;
  const apply = (animate) => {
    if(raf){ cancelAnimationFrame(raf); raf = null; }
    track.style.transition = animate ? 'transform ' + SPEED + 'ms cubic-bezier(.25,.1,.25,1)' : 'none';
    track.style.transform = 'translate3d(' + offset(index) + 'px,0,0)';
    if(animate){ setTimeout(syncBase, SPEED + 50); }
    if(!animate){ void track.offsetWidth; }
  };

  // 讓視窗回到頂端時，第一屏的位移固定等於原站量到的 -2396px
  const syncBase = () => { track.style.setProperty('--sw-base', STEP() + 'px'); track.style.setProperty('--sw-origin', originX() + 'px'); };

  let timer = null;
  const start = () => { stop(); timer = setInterval(() => { index += 1; apply(true); }, SPEED + 3000); };
  const stop = () => { if(timer){ clearInterval(timer); timer = null; } };

  syncBase();
  apply(false);
  // 等字型/圖片載入造成寬度變化後再校正一次
  window.addEventListener('load', () => { syncBase(); index = START_INDEX; apply(false); });
  window.addEventListener('resize', () => { syncBase(); apply(false); });
  start();
  const slider = document.getElementById('heroSlider') || track.parentElement;
  if(slider){ slider.addEventListener('mouseenter', stop); slider.addEventListener('mouseleave', start); }
  window.addEventListener('resize', () => { syncBase(); apply(false); });
  return { get index(){ return index; }, start, stop };
}

/* ---------------- 3. 作品集 ---------------- */
const PORTFOLIO = [
  { img: 'images/placeholder.jpg',  hover: 'images/placeholder.jpg',  title: 'COEX 40 週年壓克力吊飾', sub: 'NFC 感應一次，品牌故事就在手機裡展開。' },
  { img: 'images/placeholder.jpg',  hover: 'images/placeholder.jpg',  title: 'The Salvation Army 皮革鑰匙圈', sub: '把捐款與志工關懷，收進一枚輕巧的皮革鑰匙圈。' },
  { img: 'images/placeholder.jpg',  hover: 'images/placeholder.jpg',  title: 'BbangBbang 塔羅屋鑰匙圈', sub: '感應即開啟專屬頁面，讓線下活動被完整記錄。' },
  { img: 'images/placeholder.jpg', hover: 'images/placeholder.jpg', title: 'MUSINSA Beauty Festa', sub: '活動現場即時感應，名單與互動一次到位。' },
  { img: 'images/placeholder.jpg', hover: 'images/placeholder.jpg', title: 'Lucky 蛇年鑰匙圈', sub: '節慶限定禮，用 NFC 把祝福送到每個人手上。' },
  { img: 'images/placeholder.jpg', hover: 'images/placeholder.jpg', title: 'Bravo 心動 NFC 鑰匙圈', sub: '一碰即連，讓每一次互動都留下足跡。' },
  { img: 'images/placeholder.jpg', hover: 'images/placeholder.jpg', title: 'Olive Young 聖水洞 NFC 打卡', sub: '門市打卡任務，靠 NFC 標籤一次完成。' },
  { img: 'images/placeholder.jpg', hover: 'images/placeholder.jpg', title: '品牌 NFC 禮盒快閃活動', sub: '禮盒即入口，開箱瞬間就開始與品牌對話。' },
  { img: 'images/placeholder.jpg', hover: 'images/placeholder.jpg', title: '品牌 NFC 數位名片', sub: '一張卡片，交換所有聯絡與作品資訊。' },
  { img: 'images/placeholder.jpg',  hover: 'images/placeholder.jpg',  title: 'NFC 互動展示牌', sub: '展場標示結合感應，讓動線與數據連動。' },
  { img: 'images/placeholder.jpg', hover: 'images/placeholder.jpg', title: '客製 NFC 鑰匙圈', sub: '可印刷、可寫入，品牌識別從隨身配件開始。' },
  { img: 'images/placeholder.jpg',  hover: 'images/placeholder.jpg',  title: 'NFC 會員卡', sub: '卡片感應即登入，會員體驗無縫接軌。' }
];
// 提供案例資料給案例頁使用
window.__PORTFOLIO__ = PORTFOLIO;






function initSolutionsReveal(){
  const box = document.querySelector('.solutions');
  if(!box) return;
  const open = () => { box.classList.add('is-open'); window.removeEventListener('scroll', open); };
  window.addEventListener('scroll', open, { passive: true });
}

function initPortfolio(){
  const grid = document.getElementById('portfolioGrid');
  if(!grid) return;
  // 每張作品直接指向自己的案例頁；案例頁尚未建立時，JS 會 fallback 成展開卡片資訊
  grid.innerHTML = PORTFOLIO.map((item, i) => {
    const slug = 'case-' + String(i + 1).padStart(2, '0');
    return '<a class="pf-tile" href="case.html?slug=' + slug + '" data-slug="' + slug + '" aria-label="' + item.title + '：' + item.sub + '">'
      + '<img class="pf-img--cover" src="' + item.img + '" alt="' + item.title + '" loading="lazy">'
      + '<div class="pf-overlay"><h3 class="title">' + item.title + '</h3><p class="subtitle">' + item.sub + '</p>'
      + '<span class="pf-cta">查看案例<svg class="icon icon--24"><use href="#i-arrow-right"/></svg></span></div>'
      + '</a>';
  }).join('');
}


/* ---------------- 4. 橫向輪播：作品集縮圖當積木 ---------------- */
function marqueeCard(item, idx){
  const slug = 'case.html?slug=case-' + String(idx + 1).padStart(2, '0');
  return '<a class="mq-card" href="' + slug + '" aria-label="' + item.title + '">'
    + '<span class="mq-card__img"><img src="images/placeholder.jpg" alt="" loading="lazy">'
    + '<span class="mq-card__overlay"><span class="mq-card__t">' + item.title + '</span><span class="mq-card__s">' + item.sub + '</span></span></span>'
    + '<span class="mq-card__cap"><span class="mq-card__name">' + item.title + '</span>'
    + '<span class="mq-card__go">查看案例<svg class="icon icon--16" aria-hidden="true"><use href="#i-arrow-right"/></svg></span></span>'
    + '</a>';
}
/* ---------------- 4. 合作夥伴（logo 佔位） ---------------- */
const PARTNERS = Array(18).fill('placeholder.jpg');
function marqueeLogo(){
  return '<span class="p-logo"><img src="images/placeholder.jpg" alt="" loading="lazy"></span>';
}
function initMarquee(){
  const tracks = document.querySelectorAll('[data-marquee]');
  if(!tracks.length) return;
  const total = PORTFOLIO.length;
  // 縮圖順序：作品集 01、07、02、08… 交錯，避免一排裡全是同類案例
  const order = PORTFOLIO.map((_, i) => i).sort((a, b) => (a % 2) - (b % 2) || a - b);
  // 速度：慢速穩定捲動（PX_PER_SEC 越小越慢）
  const PX_PER_SEC = 26;
  tracks.forEach((track, ti) => {
    const unit = order.map(i => marqueeCard(PORTFOLIO[i], i)).join('');
    // 內容不夠寬就複製多份，直到寬度 >= 視窗寬度
    track.innerHTML = unit;
    let guard = 0;
    while(track.scrollWidth < Math.max(1200, window.innerWidth) * 1.2 && guard < 6){
      track.innerHTML += unit; guard++;
    }
    const shift = track.scrollWidth / 2; // 末端接回開頭：位移一半剛好等於一份
    track.style.setProperty('--mq-shift', '-' + Math.round(shift) + 'px');
    const dur = Math.max(24, Math.round(shift / PX_PER_SEC));
    track.style.animationDuration = dur + 's';
    track.classList.add(ti === 1 ? 'is-reverse' : 'is-forward');
  });
}

/* ---------------- 4b. FAQ 手風琴（lower.js 注入後才綁定） ---------------- */
function initFaq(){
  const panels = document.querySelectorAll('.accordion');
  if(!panels.length) return;
  panels.forEach(panel => {
    const btn = panel.querySelector('.accordion__summary');
    if(!btn) return;
    btn.addEventListener('click', () => {
      const open = panel.classList.toggle('is-open');
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
  });
}

/* ---------------- 5. 進場動畫 ---------------- */
function initReveal(){
  const items = document.querySelectorAll('[data-reveal]');
  if(!items.length) return;
  if(!('IntersectionObserver' in window)){
    items.forEach(el => el.classList.add('is-in'));
    return;
  }
  const io = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if(entry.isIntersecting){
        entry.target.classList.add('is-in');
        io.unobserve(entry.target);
      }
    });
  }, { threshold: 0, rootMargin: '0px 0px -60px 0px' });
  items.forEach(el => io.observe(el));
}

/* ---------------- 6. 數字計數 ---------------- */
function initCounters(){
  const nodes = document.querySelectorAll('[data-count]');
  if(!nodes.length || !('IntersectionObserver' in window)) return;
  const run = (el) => {
    const target = Number(String(el.dataset.count).replace(/,/g, '')) || 0;
    const dur = 1600;
    const t0 = performance.now();
    const tick = (now) => {
      const p = Math.min(1, (now - t0) / dur);
      const eased = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(target * eased).toLocaleString('en-US');
      if(p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };
  const io = new IntersectionObserver((entries) => {
    entries.forEach(e => { if(e.isIntersecting){ run(e.target); io.unobserve(e.target); } });
  }, { threshold: 0.4 });
  nodes.forEach(el => io.observe(el));
}

/* ---------------- 7. FAQ 手風琴 ---------------- */
function initAccordion(){
  document.querySelectorAll('.accordion').forEach((item) => {
    const btn = item.querySelector('.accordion__summary');
    if(!btn) return;
    btn.addEventListener('click', () => {
      const open = item.classList.toggle('is-open');
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
  });
}

/* ---------------- boot ---------------- */
document.addEventListener('DOMContentLoaded', () => {
  initNav();
  initHero();
  initPortfolio();
  initSolutionsReveal();
  initMarquee();
  initReveal();
  initCounters();
  initAccordion();
  initFaq();
});
