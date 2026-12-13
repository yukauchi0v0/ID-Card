/* lower.js — blog / faq / cta 區塊內容（純 HTML 注入，樣式集中於 styles.css 的 LOWER 段） */
(function () {
  let BLOG = `<section class="blog">
      <div class="container container--xd">
        <div class="blog__wrap">
        <div class="blog__head">
          <p class="blog__label">文章洞察</p>
          <h2 class="blog__h2">NFC 商品與品牌體驗的洞察</h2>
          <p class="blog__sub">關於生產成本、內容營運、安全 NFC 與快閃活動案例的實用指南。</p>
        </div>
        <div class="blog__grid">
          <article class="post" data-reveal>
              <a href="#blog" class="post__link">
                <div class="post__media"><img src="images/placeholder.jpg" alt="從 45 個品牌攤位到個人的美妝探索：MUSINSA Beauty Festa"></div>
                <div class="post__content">
                  <div class="chip">活動行銷</div>
                  <h3 class="post__title">從 45 個品牌攤位到個人的美妝探索：MUSINSA Beauty Festa</h3>
                  <p class="post__desc">MUSINSA Beauty Festa 以 NFC 與 QR 串連 45 個品牌攤位，讓每位訪客都能走出自己的美妝探索路線。</p>
                  <div class="post__meta"><time>2026/10/01 · 5 分鐘閱讀</time></div>
                </div>
              </a>
            </article>
          <article class="post" data-reveal>
              <a href="#blog" class="post__link">
                <div class="post__media"><img src="images/placeholder.jpg" alt="用 NFC 簽到串連新開幕與周邊門市：Olive Young 的簽到集章活動"></div>
                <div class="post__content">
                  <div class="chip">活動行銷</div>
                  <h3 class="post__title">用 NFC 簽到串連新開幕與周邊門市：Olive Young 的簽到集章活動</h3>
                  <p class="post__desc">Olive Young 以 NFC 簽到串連新開幕門市與周邊門市，讓一次開幕變成整條街的動線。</p>
                  <div class="post__meta"><time>2026/9/18 · 5 分鐘閱讀</time></div>
                </div>
              </a>
            </article>
          <article class="post" data-reveal>
              <a href="#blog" class="post__link">
                <div class="post__media"><img src="images/placeholder.jpg" alt="從 NFC 連結修改到成效分析：用 IDCARD HUB 維運實體商品"></div>
                <div class="post__content">
                  <div class="chip">NFC 營運</div>
                  <h3 class="post__title">從 NFC 連結修改到成效分析：用 IDCARD HUB 維運實體商品</h3>
                  <p class="post__desc">從 NFC 連結修改到成效分析，用 IDCARD HUB 讓每一件實體商品都能持續被維運與優化。</p>
                  <div class="post__meta"><time>2026/9/3 · 6 分鐘閱讀</time></div>
                </div>
              </a>
            </article>
        </div>
        <div class="blog__more">
          <a href="#blog" class="btn btn--outlined">查看更多文章<svg class="icon icon--24"><use href="#i-arrow-right"/></svg></a>
        </div>
        </div><!-- /blog__wrap -->
      </div>
    </section>`;
  var FAQ = `<div class="faq__container"><div class="faq__head">
  <h2 class="title faq__title">Frequently Asked Questions</h2>
  </div>
  <div class="faq__list">
    <div class="accordion"><button class="accordion__summary" type="button" aria-expanded="false"><p>什麼是 NFC 商品？</p><span class="accordion__icon"><svg class="icon icon--24"><use href="#i-expand"/></svg></span></button>
<div class="accordion__detail accordion__hidden"><p class="accordion__body">NFC 商品是在實體物件裡放入 NFC 晶片，例如鑰匙圈、吊飾、卡片或貼紙。使用者只要用支援 NFC 的手機靠近，就能開啟品牌準備好的網頁，不必下載 App，也不用掃 QR Code。</p></div></div>
    <div class="accordion"><button class="accordion__summary" type="button" aria-expanded="false"><p>IDCARD 的 NFC 商品有什麼不同？</p><span class="accordion__icon"><svg class="icon icon--24"><use href="#i-expand"/></svg></span></button>
<div class="accordion__detail accordion__hidden"><p class="accordion__body">我們從互動設計、內容製作到後台數據都自己做，卡片外觀可依品牌識別客製，內容也能隨時更新，並提供觸碰次數與裝置分析，讓商品從交付第一天就能被追蹤。</p></div></div>
    <div class="accordion"><button class="accordion__summary" type="button" aria-expanded="false"><p>專案的流程大概是怎麼進行？</p><span class="accordion__icon"><svg class="icon icon--24"><use href="#i-expand"/></svg></span></button>
<div class="accordion__detail accordion__hidden"><p class="accordion__body">依序是需求訪談、提案與報價、外觀與內容設計、打樣確認、量產與寫入，最後是上線後的數據追蹤。一般專案約四到六週，若時間較趕也可討論加速方案。</p></div></div>
    <div class="accordion"><button class="accordion__summary" type="button" aria-expanded="false"><p>諮詢 NFC 商品前需要準備什麼？</p><span class="accordion__icon"><svg class="icon icon--24"><use href="#i-expand"/></svg></span></button>
<div class="accordion__detail accordion__hidden"><p class="accordion__body">只要先想清楚使用情境與預算範圍就好，例如想放在什麼場合、給誰使用、希望導到哪個頁面。其餘的規格、材質與流程，我們會在訪談時一起確認。</p></div></div>
    <div class="accordion"><button class="accordion__summary" type="button" aria-expanded="false"><p>可以客製外觀與包裝嗎？</p><span class="accordion__icon"><svg class="icon icon--24"><use href="#i-expand"/></svg></span></button>
<div class="accordion__detail accordion__hidden"><p class="accordion__body">可以。卡片、鑰匙圈與吊飾都能依品牌色與識別客製，包裝可選公版或重新設計，量大時也能安排專屬的印刷與後加工。</p></div></div>
    <div class="accordion"><button class="accordion__summary" type="button" aria-expanded="false"><p>上線後可以修改 NFC 的連結嗎？</p><span class="accordion__icon"><svg class="icon icon--24"><use href="#i-expand"/></svg></span></button>
<div class="accordion__detail accordion__hidden"><p class="accordion__body">可以。所有商品都綁定在 IDCARD HUB，只要在後台修改連結，已發出的商品就不需要回收，活動頁面也能依檔期隨時更新。</p></div></div>
    <div class="accordion"><button class="accordion__summary" type="button" aria-expanded="false"><p>最小訂購量與交期是多少？</p><span class="accordion__icon"><svg class="icon icon--24"><use href="#i-expand"/></svg></span></button>
<div class="accordion__detail accordion__hidden"><p class="accordion__body">小量打樣可從 10 件起，正式量產依材質與工法不同，通常建議 100 件以上。標準交期約三到四週，急件可另行評估。</p></div></div>
  </div>
  <button type="button" class="btn btn--outlined btn--faq">查看更多問題</button>

</div>`;
  document.getElementById('blog').innerHTML = BLOG;
  document.getElementById('faq').innerHTML = FAQ;
  document.getElementById('contact').innerHTML = "<div class=\"cta\">\n    <div class=\"cta__deco cta__deco--1\"></div>\n    <div class=\"cta__deco cta__deco--2\"></div>\n    <div class=\"cta__deco cta__deco--3\"></div>\n    <div class=\"cta__deco cta__deco--4\"></div>\n        <div class=\"cta__inner\">\n      <div class=\"cta__icon-wrap\" data-reveal>\n        <div class=\"cta__icon\"><svg class=\"icon icon--55\"><use href=\"#i-rocket\"/></svg></div>\n      </div>\n      <div data-reveal>\n        <h3 class=\"cta__title\">準備好開始你的專案了嗎？</h3>\n        <p class=\"cta__desc\">和 IDCARD 一起，為你的品牌打造一個全新的體驗。</p>\n        <a href=\"#contact\" class=\"btn btn--light\">立即聯絡我們</a>\n      </div>\n    </div>\n  </div>";
})();
