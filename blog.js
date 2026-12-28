/* 文章数据与页面渲染：首页列表 / 文章详情 / 文章管理 */
(function (global) {
  "use strict";

  var CUSTOM_KEY = "shiguang-custom-posts";
  var HIDDEN_KEY = "shiguang-hidden-posts";

  /* ---------- 存储 ---------- */

  function readList(key) {
    try {
      var raw = global.localStorage.getItem(key);
      if (!raw) return [];
      var value = JSON.parse(raw);
      return Array.isArray(value) ? value : [];
    } catch (e) {
      return [];
    }
  }

  function writeList(key, list) {
    try {
      global.localStorage.setItem(key, JSON.stringify(list));
      return true;
    } catch (e) {
      return false;
    }
  }

  function clone(source) {
    var copy = {};
    for (var key in source) {
      if (Object.prototype.hasOwnProperty.call(source, key)) copy[key] = source[key];
    }
    return copy;
  }

  /* ---------- 工具 ---------- */

  function escapeHtml(value) {
    return String(value === undefined || value === null ? "" : value).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }

  function readingMinutes(text) {
    var plain = String(text || "").replace(/\s/g, "");
    return Math.max(1, Math.round(plain.length / 320));
  }

  function today() {
    var now = new Date();
    var month = String(now.getMonth() + 1).padStart(2, "0");
    var day = String(now.getDate()).padStart(2, "0");
    return now.getFullYear() + "-" + month + "-" + day;
  }

  /* 极简正文排版：空行分段，支持 ## 小标题、> 引用、- 列表 */
  function renderBody(text) {
    var blocks = String(text || "").split(/\n{2,}/);
    var html = [];

    blocks.forEach(function (block) {
      block = block.trim();
      if (!block) return;

      if (block.indexOf("## ") === 0) {
        html.push("<h2>" + escapeHtml(block.slice(3).trim()) + "</h2>");
        return;
      }

      if (block.indexOf("> ") === 0) {
        var quote = block
          .split("\n")
          .map(function (line) {
            return escapeHtml(line.replace(/^>\s?/, ""));
          })
          .join("<br>");
        html.push("<blockquote><p>" + quote + "</p></blockquote>");
        return;
      }

      if (/^-\s/.test(block)) {
        var items = block
          .split("\n")
          .filter(function (line) {
            return /^-\s/.test(line);
          })
          .map(function (line) {
            return "<li>" + escapeHtml(line.replace(/^-\s+/, "")) + "</li>";
          })
          .join("");
        html.push("<ul>" + items + "</ul>");
        return;
      }

      var paragraphs = block.split("\n").map(function (line) {
        return escapeHtml(line);
      });
      html.push("<p>" + paragraphs.join("<br>") + "</p>");
    });

    return html.join("");
  }

  /* ---------- 数据接口 ---------- */

  function getCustom() {
    return readList(CUSTOM_KEY);
  }

  function getHidden() {
    return readList(HIDDEN_KEY);
  }

  function getAllPosts() {
    var hidden = getHidden();

    var builtin = (global.BUILTIN_POSTS || []).map(function (post) {
      var copy = clone(post);
      copy.source = "builtin";
      copy.url = post.url;
      return copy;
    });

    var custom = getCustom().map(function (post) {
      var copy = clone(post);
      copy.source = "custom";
      copy.url = "post.html?id=" + encodeURIComponent(post.id);
      return copy;
    });

    return builtin
      .concat(custom)
      .filter(function (post) {
        return hidden.indexOf(post.id) === -1;
      })
      .sort(function (a, b) {
        if (a.date === b.date) return 0;
        return a.date < b.date ? 1 : -1;
      });
  }

  function findPost(id) {
    var found = null;
    getAllPosts().forEach(function (post) {
      if (post.id === id) found = post;
    });
    return found;
  }

  function addPost(input) {
    var title = String(input.title || "").trim();
    var body = String(input.body || "").trim();

    if (!title) return { ok: false, error: "请填写文章标题" };
    if (!body) return { ok: false, error: "请填写文章正文" };

    var post = {
      id: "p-" + Date.now(),
      title: title,
      tag: String(input.tag || "其他").trim() || "其他",
      date: String(input.date || today()).trim() || today(),
      minutes: readingMinutes(body),
      excerpt: String(input.excerpt || "").trim() || body.replace(/[#>\-]/g, " ").replace(/\s+/g, " ").slice(0, 62),
      body: body
    };

    var list = getCustom();
    list.push(post);
    if (!writeList(CUSTOM_KEY, list)) {
      return { ok: false, error: "浏览器存储不可用，无法保存文章" };
    }
    return { ok: true, post: post };
  }

  /* 删除即永久移除：自建文章从存储中删掉，内置文章记录为已删除 */
  function removePost(id) {
    var custom = getCustom();
    var next = custom.filter(function (post) {
      return post.id !== id;
    });

    if (next.length !== custom.length) {
      writeList(CUSTOM_KEY, next);
      return true;
    }

    var hidden = getHidden();
    if (hidden.indexOf(id) === -1) {
      hidden.push(id);
      writeList(HIDDEN_KEY, hidden);
    }
    return true;
  }

  /* ---------- 首页渲染 ---------- */

  function featuredCardHtml(post) {
    return (
      '<a class="featured-card" href="' + post.url + '">' +
      '<div class="featured-meta"><span class="tag">' + escapeHtml(post.tag) + "</span>" +
      '<time datetime="' + escapeHtml(post.date) + '">' + escapeHtml(post.date) + "</time>" +
      "<span>约 " + escapeHtml(post.minutes) + " 分钟</span></div>" +
      "<h2>" + escapeHtml(post.title) + "</h2>" +
      "<p>" + escapeHtml(post.excerpt) + "</p>" +
      '<span class="read-more">阅读全文 →</span>' +
      "</a>"
    );
  }

  function renderHome() {
    var listEl = document.getElementById("postList");
    if (!listEl) return;

    var posts = getAllPosts();
    var featuredEl = document.getElementById("featured");
    var filtersEl = document.getElementById("filters");

    var featured = null;
    posts.forEach(function (post) {
      if (post.featured && !featured) featured = post;
    });
    if (!featured) featured = posts[0];
    if (featuredEl) featuredEl.innerHTML = featured ? featuredCardHtml(featured) : "";

    var tags = [];
    posts.forEach(function (post) {
      if (post.tag && tags.indexOf(post.tag) === -1) tags.push(post.tag);
    });

    if (filtersEl) {
      filtersEl.innerHTML = ["全部"]
        .concat(tags)
        .map(function (tag, index) {
          return (
            '<button class="chip' + (index === 0 ? " active" : "") + '" data-tag="' +
            escapeHtml(tag) + '" type="button">' + escapeHtml(tag) + "</button>"
          );
        })
        .join("");
    }

    if (!posts.length) {
      listEl.innerHTML = '<div class="empty-state">还没有文章，去<a href="admin.html">文章管理</a>添加第一篇。</div>';
      return;
    }

    listEl.innerHTML = posts
      .map(function (post) {
        return (
          '<a class="post-item" href="' + post.url + '" data-tags="' + escapeHtml(post.tag || "") + '">' +
          '<div class="post-item-main"><h3>' + escapeHtml(post.title) + "</h3>" +
          "<p>" + escapeHtml(post.excerpt) + "</p></div>" +
          '<div class="post-item-side"><time datetime="' + escapeHtml(post.date) + '">' +
          escapeHtml(post.date) + "</time><span>" + escapeHtml(post.minutes) + " 分钟</span></div></a>"
        );
      })
      .join("");
  }

  /* ---------- 文章详情页 ---------- */

  function renderPostPage() {
    var host = document.getElementById("postView");
    if (!host) return;

    var match = /[?&]id=([^&]+)/.exec(global.location.search);
    var id = match ? decodeURIComponent(match[1]) : "";
    var post = id ? findPost(id) : null;

    if (post && post.source === "builtin" && post.url) {
      global.location.replace(post.url);
      return;
    }

    if (!post) {
      host.innerHTML =
        '<a class="back-link" href="index.html">← 返回首页</a>' +
        '<div class="empty-state">这篇文章不存在，可能已经被删除。<br><a href="index.html">回到文章列表</a></div>';
      return;
    }

    host.innerHTML =
      '<a class="back-link" href="index.html">← 返回首页</a>' +
      '<header class="article-header"><span class="tag">' + escapeHtml(post.tag) + "</span>" +
      "<h1>" + escapeHtml(post.title) + "</h1>" +
      '<div class="article-meta"><time datetime="' + escapeHtml(post.date) + '">' + escapeHtml(post.date) +
      '</time><span>·</span><span>约 ' + escapeHtml(post.minutes) + " 分钟阅读</span></div></header>" +
      '<div class="article-body">' + renderBody(post.body) + "</div>" +
      '<footer class="article-foot"><div class="post-nav"><a href="index.html" class="prev">' +
      "<span>返回</span><strong>全部文章</strong></a>" +
      '<a href="admin.html" class="next"><span>内容管理</span><strong>新增或删除文章</strong></a></div></footer>';
  }

  /* ---------- 管理页 ---------- */

  function adminItemHtml(post) {
    return (
      '<div class="admin-item" data-id="' + escapeHtml(post.id) + '">' +
      '<div class="admin-item-main">' +
      '<div class="admin-item-title">' + escapeHtml(post.title) + "</div>" +
      '<div class="admin-item-meta"><span class="badge">' + escapeHtml(post.tag) + "</span>" +
      "<span>" + escapeHtml(post.date) + "</span>" +
      "<span>" + escapeHtml(post.minutes) + " 分钟</span>" +
      '<span class="badge ' + (post.source === "builtin" ? "badge-muted" : "badge-accent") + '">' +
      (post.source === "builtin" ? "内置" : "已发布") + "</span>" +
      "</div></div>" +
      '<div class="admin-item-actions">' +
      '<button class="mini-btn" type="button" data-action="delete">删除</button>' +
      "</div></div>"
    );
  }

  function renderAdmin() {
    var host = document.getElementById("adminList");
    if (!host) return;

    var posts = getAllPosts();
    var customCount = posts.filter(function (post) {
      return post.source === "custom";
    }).length;

    var statEl = document.getElementById("postStat");
    if (statEl) {
      statEl.textContent = "共 " + posts.length + " 篇文章 · 其中自行发布 " + customCount + " 篇";
    }

    host.innerHTML = posts.length
      ? posts.map(function (post) {
          return adminItemHtml(post);
        }).join("")
      : '<div class="empty-state">还没有文章，在上方发布第一篇。</div>';
  }

  function bindAdmin() {
    var form = document.getElementById("postForm");
    var host = document.getElementById("adminList");
    if (!form || !host) return;

    var dateInput = document.getElementById("pDate");
    if (dateInput && !dateInput.value) dateInput.value = today();

    form.addEventListener("submit", function (event) {
      event.preventDefault();

      var message = document.getElementById("formMsg");
      var result = addPost({
        title: document.getElementById("pTitle").value,
        tag: document.getElementById("pTag").value,
        date: dateInput ? dateInput.value : "",
        excerpt: document.getElementById("pExcerpt").value,
        body: document.getElementById("pBody").value
      });

      if (!result.ok) {
        if (message) message.textContent = result.error;
        return;
      }

      form.reset();
      if (dateInput) dateInput.value = today();
      if (message) message.textContent = "已发布《" + result.post.title + "》";
      renderAdmin();
    });

    host.addEventListener("click", function (event) {
      var button = event.target.closest("button[data-action]");
      if (!button) return;

      var item = button.closest(".admin-item");
      var id = item ? item.getAttribute("data-id") : "";
      if (!id) return;

      if (button.getAttribute("data-confirm") === "1") {
        var title = "";
        getAllPosts().forEach(function (post) {
          if (post.id === id) title = post.title;
        });
        removePost(id);
        renderAdmin();
        var message = document.getElementById("formMsg");
        if (message) message.textContent = title ? "已永久删除《" + title + "》" : "已删除该文章";
        return;
      }

      button.setAttribute("data-confirm", "1");
      button.textContent = "确认删除";
      button.classList.add("danger");
    });
  }

  /* ---------- 启动 ---------- */

  function start() {
    renderHome();
    renderPostPage();
    renderAdmin();
    bindAdmin();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }

  global.BlogStore = {
    getAllPosts: getAllPosts,
    getHidden: getHidden,
    addPost: addPost,
    removePost: removePost,
    findPost: findPost
  };
})(window);
