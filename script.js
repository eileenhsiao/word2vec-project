document.addEventListener("DOMContentLoaded", () => {
  const navLinks = document.querySelectorAll('a[href^="#"]');
  const topNavbar = document.querySelector(".top-navbar");

  navLinks.forEach((link) => {
    link.addEventListener("click", (event) => {
      const targetId = link.getAttribute("href");

      // 忽略空錨點
      if (!targetId || targetId === "#") return;

      const targetElement = document.querySelector(targetId);
      if (!targetElement) return;

      event.preventDefault();

      // 動態取得目前斷點下的導覽列高度，避免遮擋目標標題
      const navbarHeight = topNavbar ? topNavbar.offsetHeight : 0;
      const targetPosition =
        targetElement.getBoundingClientRect().top + window.scrollY - navbarHeight;

      window.scrollTo({
        top: targetPosition,
        behavior: "smooth",
      });

      // 同步更新網址列 Hash（不觸發瀏覽器預設生硬跳轉）
      history.pushState(null, "", targetId);
    });
  });
});