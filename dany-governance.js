/* Dany Social product governance: user-facing terms, marketplace rules and future owner revenue plan. */
(function () {
  "use strict";
  const terms = {
    title: "شرایط استفاده و معیارهای جامعه",
    sections: [
      ["۱. پذیرش و حساب کاربری", "با استفاده از Dany Social، متعهد می‌شوید اطلاعات حساب را درست نگه دارید، از حساب دیگران استفاده نکنید و امنیت رمز خود را حفظ کنید. ایجاد حساب جعلی برای فریب، جعل هویت یا دور زدن محدودیت‌ها مجاز نیست."],
      ["۲. رفتار و محتوای مجاز", "تهدید، آزار، نفرت‌پراکنی، افشای اطلاعات خصوصی دیگران، کلاهبرداری، هرزه‌نگاری، محتوای جنسی مربوط به افراد زیر سن قانونی، محتوای خشونت‌آمیز افراطی و محتوای ناقض قانون یا حقوق دیگران ممنوع است. کاربران می‌توانند محتوای مشکوک را گزارش کنند."],
      ["۳. مالکیت محتوا", "مالکیت محتوایی که ایجاد می‌کنید برای شما باقی می‌ماند. با نشر محتوا، فقط مجوز لازم برای میزبانی، نمایش و انتقال آن در محدوده تنظیمات انتخابی خود به Dany Social می‌دهید. مسئولیت داشتن حق نشر و اجازه انتشار فایل بر عهده ارسال‌کننده است."],
      ["۴. پیام‌ها و تماس‌ها", "پیام‌ها را فقط برای مخاطب موردنظر ارسال کنید. تماس صوتی و تصویری ممکن است اطلاعات اتصال شبکه را میان شرکت‌کنندگان آشکار کند. در صورت مزاحمت، تماس را پایان دهید و حساب را مسدود یا گزارش کنید."],
      ["۵. بازار و معرفی کالا", "فهرست‌های بازار در نسخه فعلی برای معرفی و کشف محصولات هستند؛ برنامه پرداخت، امانت‌داری، ارسال، بازپرداخت یا تضمین کیفیت معامله را انجام نمی‌دهد. پیش از هر معامله مستقل، هویت و مجوز فروشنده، اصالت کالا، قیمت و شرایط تحویل را بررسی کنید. کالا و خدمات غیرقانونی، خطرناک یا ممنوع قابل انتشار نیست."],
      ["۶. اقدامات اجرایی", "برای حفاظت از کاربران، ممکن است محتوا پنهان، دسترسی محدود یا حساب تعلیق شود. در موارد لازم، درخواست بازبینی از مسیر پشتیبانی رسمی ارائه خواهد شد. روند اعتراض و نشانی پشتیبانی باید پیش از عرضه عمومی تکمیل شود."],
      ["۷. محدودیت خدمت", "ممکن است بخش‌هایی از برنامه برای نگهداری یا رفع اشکال موقتاً در دسترس نباشد. هیچ تضمینی درباره دسترس‌پذیری بدون وقفه، موفقیت همه تماس‌ها یا نتیجه معامله بازار داده نمی‌شود."],
      ["۸. تغییرات و مسئول قانونی", "این متن پیش‌نویس محصول است. نام حقوقی مالک/اپراتور، نشانی و ایمیل پشتیبانی، سن مجاز در هر کشور، قوانین حل اختلاف و نسخه نهایی حقوقی باید پیش از انتشار عمومی تعیین و بازبینی شوند."]
    ]
  };

  function createModal() {
    let modal = document.getElementById("danyTermsModal");
    if (modal) return modal;
    modal = document.createElement("div");
    modal.id = "danyTermsModal";
    modal.hidden = true;
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.setAttribute("aria-labelledby", "danyTermsTitle");
    modal.innerHTML = '<div class="dany-terms-card"><button type="button" class="alt dany-terms-close" aria-label="بستن">بستن ×</button><h2 id="danyTermsTitle"></h2><p class="muted">نسخه پیش‌نویس محصول · ۲۹ دسامبر ۲۰۲۶</p><div id="danyTermsBody"></div><hr><h3>English summary</h3><p>Dany Social is a user-generated social platform. Users must respect privacy, intellectual property, safety and applicable laws. Marketplace listings are informational only; payments, escrow, delivery and transaction guarantees are not enabled. The operator identity, support contact, jurisdiction-specific age rules and final legal review must be completed before public launch.</p></div>';
    document.body.appendChild(modal);
    modal.querySelector(".dany-terms-close").addEventListener("click", close);
    modal.addEventListener("click", event => { if (event.target === modal) close(); });
    document.addEventListener("keydown", event => { if (event.key === "Escape" && !modal.hidden) close(); });
    return modal;
  }

  function open(title, entries) {
    const modal = createModal();
    modal.querySelector("#danyTermsTitle").textContent = title;
    const body = modal.querySelector("#danyTermsBody");
    body.replaceChildren();
    entries.forEach(([heading, paragraph]) => {
      const section = document.createElement("section");
      const h = document.createElement("h3");
      const p = document.createElement("p");
      h.textContent = heading;
      p.textContent = paragraph;
      section.append(h, p);
      body.appendChild(section);
    });
    modal.hidden = false;
    document.body.style.overflow = "hidden";
    modal.querySelector(".dany-terms-close").focus();
  }

  function close() {
    const modal = document.getElementById("danyTermsModal");
    if (modal) modal.hidden = true;
    document.body.style.overflow = "";
  }

  function inject() {
    const settings = document.querySelector("#generalSettings .general-settings-panel");
    if (settings && !document.getElementById("danyGovernanceSettings")) {
      const card = document.createElement("section");
      card.id = "danyGovernanceSettings";
      card.innerHTML = '<h4>قوانین و راهنمای برنامه</h4><p class="muted">قوانین جامعه، شرایط استفاده و معیارهای بازار را مطالعه کنید.</p><button type="button" class="alt" id="danyOpenTerms">شرایط استفاده و معیارهای جامعه</button><button type="button" class="alt" id="danyOpenPrivacy">سیاست حفظ حریم خصوصی</button><p class="muted">اطلاعات مالک حقوقی و راه تماس پشتیبانی هنوز برای انتشار عمومی ثبت نشده است.</p>';
      settings.appendChild(card);
      card.querySelector("#danyOpenTerms").addEventListener("click", () => open(terms.title, terms.sections));
      card.querySelector("#danyOpenPrivacy").addEventListener("click", () => {
        if (typeof window.page === "function") window.page("privacyPolicy");
        else document.getElementById("privacyPolicy")?.scrollIntoView({ behavior: "smooth" });
      });
    }

    if (settings && !document.getElementById("danyTechnicalSettings")) {
      const technical = document.createElement("section");
      technical.id = "danyTechnicalSettings";
      technical.innerHTML = '<h4>تنظیمات فنی و بررسی اتصال</h4><p class="muted">این بررسی فقط وضعیت اینترنت، نشست ورود و دسترسی خواندن پروفایل را می‌سنجد.</p><button type="button" class="alt" id="danyRunDiagnostics">بررسی فنی برنامه</button><p id="danyDiagnosticsResult" class="muted" role="status">هنوز بررسی اجرا نشده است.</p>';
      settings.appendChild(technical);
      technical.querySelector("#danyRunDiagnostics").addEventListener("click", async function () {
        const output = technical.querySelector("#danyDiagnosticsResult");
        const button = this;
        button.disabled = true;
        output.textContent = "در حال بررسی…";
        const results = ["اینترنت: " + (navigator.onLine ? "متصل" : "قطع")];
        try {
          if (typeof db === "undefined") throw new Error("Supabase client unavailable");
          const session = await db.auth.getSession();
          if (session.error) throw session.error;
          results.push("نشست کاربر: " + (session.data && session.data.session ? "فعال" : "وارد نشده"));
          if (session.data && session.data.session) {
            const probe = await db.from("profiles").select("id", { head: true, count: "exact" }).limit(1);
            if (probe.error) throw probe.error;
            results.push("دسترسی پایگاه داده: موفق");
          } else results.push("دسترسی پایگاه داده: پس از ورود قابل بررسی است");
          output.textContent = results.join(" · ");
        } catch (error) {
          results.push("خطای سرویس: " + (error && error.message ? error.message : "نامشخص"));
          output.textContent = results.join(" · ");
        } finally {
          button.disabled = false;
        }
      });
    }

    const market = document.getElementById("marketplace");
    if (market && !document.getElementById("danyMarketplaceRoadmap")) {
      const roadmap = document.createElement("section");
      roadmap.id = "danyMarketplaceRoadmap";
      roadmap.className = "dany-market-roadmap";
      roadmap.innerHTML = '<h3>استاندارد و مسیر توسعه بازار</h3><ul><li>دسته‌بندی، جستجو و فیلترهای روشن برای محصول و مقصد.</li><li>پروفایل فروشنده، راه گزارش آگهی و بررسی تخلف.</li><li>نمایش شفاف قیمت اعلامی، واحد پول، حداقل سفارش و وضعیت موجودی.</li><li>مرحله بعد: نشان تأیید فروشنده و پنل مدیریت آگهی‌ها.</li></ul><h4>درآمدزایی آینده مالک</h4><p>مدل‌های قابل بررسی: آگهی ویژه با برچسب تبلیغ، اشتراک حرفه‌ای فروشنده و خدمات اختیاری برای کسب‌وکارها. هر هزینه باید شفاف، اختیاری و با رسید باشد.</p><p class="muted">فعلاً پرداخت، کمیسیون، کیف پول و برداشت وجه غیرفعال است. هیچ مبلغی از کاربر دریافت نمی‌شود.</p>';
      market.appendChild(roadmap);
    }
  }

  const style = document.createElement("style");
  style.textContent = '#danyTermsModal{position:fixed;inset:0;z-index:20000;display:grid;place-items:center;padding:16px;background:rgba(15,23,42,.72);backdrop-filter:blur(8px)}#danyTermsModal[hidden]{display:none!important}.dany-terms-card{width:min(100%,760px);max-height:88dvh;overflow:auto;padding:22px;border-radius:20px;background:var(--dany-card,#fff);color:var(--dany-text,#111);box-shadow:0 24px 70px #0005}.dany-terms-card h2{margin-top:0}.dany-terms-card h3{font-size:16px}.dany-terms-card p{line-height:1.9;overflow-wrap:anywhere}.dany-terms-close{position:sticky;top:0;float:inline-end}.dany-market-roadmap ul{padding-inline-start:22px;line-height:2}.dany-market-roadmap{margin-top:16px}';
  document.head.appendChild(style);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", inject, { once: true });
  else inject();
  document.addEventListener("click", event => {
    if (event.target.closest('[onclick*="generalSettings"]')) setTimeout(inject, 0);
    if (event.target.closest('[onclick*="marketplace"]')) setTimeout(inject, 0);
  });
  window.openDanyTerms = () => open(terms.title, terms.sections);
  window.closeDanyTerms = close;
})();