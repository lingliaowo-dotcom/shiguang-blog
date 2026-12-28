(function () {
  var root = document.documentElement;
  var THEME_KEY = "shiguang-theme";

  function setTheme(theme) {
    root.setAttribute("data-theme", theme);
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch (e) {}
  }

  var saved = null;
  try {
    saved = localStorage.getItem(THEME_KEY);
  } catch (e) {}

  if (saved === "dark" || saved === "light") {
    setTheme(saved);
  } else if (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches) {
    setTheme("dark");
  }

  var toggle = document.getElementById("themeToggle");
  if (toggle) {
    toggle.addEventListener("click", function () {
      setTheme(root.getAttribute("data-theme") === "dark" ? "light" : "dark");
    });
  }

  var filters = document.getElementById("filters");
  var list = document.getElementById("postList");
  if (filters && list) {
    filters.addEventListener("click", function (event) {
      var chip = event.target.closest(".chip");
      if (!chip) return;

      var chips = filters.querySelectorAll(".chip");
      for (var i = 0; i < chips.length; i++) chips[i].classList.remove("active");
      chip.classList.add("active");

      var tag = chip.getAttribute("data-tag");
      var items = list.querySelectorAll(".post-item");
      for (var j = 0; j < items.length; j++) {
        var item = items[j];
        var tags = (item.getAttribute("data-tags") || "").split(/\s+/);
        var visible = tag === "all" || tags.indexOf(tag) !== -1;
        item.style.display = visible ? "" : "none";
      }
    });
  }

  var bar = document.getElementById("progress");
  if (bar) {
    var updateBar = function () {
      var doc = document.documentElement;
      var scrollable = doc.scrollHeight - doc.clientHeight;
      var ratio = scrollable > 0 ? (window.pageYOffset || doc.scrollTop) / scrollable : 0;
      bar.style.width = Math.min(100, Math.max(0, ratio * 100)).toFixed(2) + "%";
    };
    window.addEventListener("scroll", updateBar, { passive: true });
    window.addEventListener("resize", updateBar);
    updateBar();
  }

  var year = document.getElementById("year");
  if (year) year.textContent = new Date().getFullYear();
})();
