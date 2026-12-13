/* solutions / features / numbers：重建（新 class 命名，避免舊 CSS 干擾） */
(function(){
  const host=document.querySelector("#solutions");
  if(!host) return;
  host.innerHTML=`
  <div class="solutions">
    <div class="sol-pad">
    <div class="sol-inner">
      <div class="sol-head">
        <p class="sol-label">為你的品牌量身打造的 NFC 解決方案</p>
        <p class="sol-h2" style="text-align:center"><span>IDCARD 讓 NFC 成為</span><br>能累積的<span>品牌體驗</span><br>而不只是一次性的互動</p>
      </div>
      <div class="sol-box" id="products">
        <div class="sol-col"><p class="sol-num">01</p><p class="sol-h3">連結你的品牌，<br>設計體驗</p><div class="sol-rule"></div><p class="sol-body">只要輕觸一下，就能把實體商品連結到品牌內容，讓每一件商品都成為進入品牌的入口。</p></div>
        <div class="sol-col"><p class="sol-num">02</p><p class="sol-h3">依照品牌訊息打造<br>完整的差異化體驗</p><div class="sol-rule"></div><p class="sol-body">從設計、製作到內容串接，依品牌需求量身打造，做出別人無法複製的體驗。</p></div>
        <div class="sol-col"><p class="sol-num">03</p><p class="sol-h3">用數據驅動，<br>讓品牌持續進化</p><div class="sol-rule"></div><p class="sol-body">蒐集每一次互動的數據，找出使用者真正在意的事，讓下一次的體驗更靠近他們。</p></div>
      </div>
    </div>
    </div>
  </div>
  <div class="feat" id="features">
    <div class="feat-inner">
      <div class="feat-head">
        <p class="feat-label">選擇 IDCARD 之後，品牌會出現的四個改變</p>
        <p class="feat-h2" style="text-align:center"><span>當你與 IDCARD 合作，</span><br><span>你的品牌會更貼近使用者，</span><br><span>也會被更深刻地記住</span></p>
      </div>
      <div class="feat-cards">
        <div class="feat-card"><div class="fc"><div class="fc-art fc-art--a"><img class="fc-art__img" src="images/placeholder.jpg" alt="" loading="lazy"><span class="fc-idx">01</span><span class="fc-ping"><span></span></span></div><div class="fc-title"><p class="fc-h4">低門檻、高互動，<br>讓消費者願意停下來</p><p class="fc-hover">NFC 標籤，是全新的顧客接觸起點</p><p class="fc-hover fc-hover--sub">免安裝 App、免登入，手機輕觸商品就能立即打開品牌內容，讓顧客自然走進品牌世界。</p></div></div></div>
        <div class="feat-card"><div class="fc"><div class="fc-art fc-art--b"><img class="fc-art__img" src="images/placeholder.jpg" alt="" loading="lazy"><span class="fc-idx">02</span><span class="fc-ping"><span></span></span></div><div class="fc-title"><p class="fc-h4">最適合快閃店、新品發表，<br>展覽與行銷活動</p><p class="fc-hover">互動體驗，讓現場活動更有記憶點</p><p class="fc-hover fc-hover--sub">一次輕觸就能開啟專屬內容，讓快閃、發表會與展場的每一位來賓都留下深刻印象。</p></div></div></div>
        <div class="feat-card"><div class="fc"><div class="fc-art fc-art--c"><img class="fc-art__img" src="images/placeholder.jpg" alt="" loading="lazy"><span class="fc-idx">03</span><span class="fc-ping"><span></span></span></div><div class="fc-title"><p class="fc-h4">以安全機制為基礎，<br>只屬於擁有者的體驗</p><p class="fc-hover">獨一無二的擁有者體驗</p><p class="fc-hover fc-hover--sub">以安全機制為基礎，只有擁有者才能解鎖的專屬內容，讓每一件商品都值得被收藏。</p></div></div></div>
        <div class="feat-card"><div class="fc"><div class="fc-art fc-art--d"><img class="fc-art__img" src="images/placeholder.jpg" alt="" loading="lazy"><span class="fc-idx">04</span><span class="fc-ping"><span></span></span></div><div class="fc-title"><p class="fc-h4">串接 CRM 與行銷自動化，<br>持續累積使用者洞察</p><p class="fc-hover">從資料蒐集到洞察，持續累積顧客關係</p><p class="fc-hover fc-hover--sub">串接 CRM 與行銷自動化，把每一次互動都變成可追蹤、可運用的使用者洞察。</p></div></div></div>
      </div>
    </div>
  </div>
  <div class="nums" id="numbers">
    <div class="nums__bg"></div>
    <div class="nums__head"><p class="nums__k">IDCARD 的成長數字</p><p class="nums__t">用數字描繪<br>IDCARD 帶來的全新體驗</p></div>
    <div class="nums__stats">
      <div class="st"><div class="st__h"><span class="st__d"></span><p class="st__l">累計 NFC 觸碰次數</p></div><p class="st__n" data-count="1,220,811">1,220,811</p><p class="st__ds">使用者在 IDCARD 商品上的 NFC 觸碰總次數</p></div>
      <div class="st st--pair">
        <div><div class="st__h"><span class="st__d"></span><p class="st__l">累計商品數</p></div><p class="st__n" data-count="144,423">144,423</p><p class="st__ds">已生產並交付的<br>NFC 商品數</p></div>
        <div><div class="st__h"><span class="st__d"></span><p class="st__l">累計瀏覽時長</p></div><p class="st__n" data-count="16,277">16,277</p><p class="st__ds">使用者在內容頁<br>停留的總時數</p></div>
      </div>
    </div>
  </div>
`;
})();
