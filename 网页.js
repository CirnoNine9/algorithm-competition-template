(() => {
  const root = document.documentElement;
  const body = document.body;
  const find = (selector) => document.querySelector(selector);
  const all = (selector) => [...document.querySelectorAll(selector)];
  const save = (key, value) => {
    try { localStorage.setItem(key, value); } catch { /* file:// 禁用存储时仍可在当前页使用 */ }
  };

  const theme = find('.theme-toggle');
  const describeTheme = () => {
    theme.title = `切换到${root.dataset.theme === 'dark' ? '浅色' : '深色'}模式`;
    theme.setAttribute('aria-label', theme.title);
  };
  describeTheme();
  theme.addEventListener('click', () => {
    root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    save('algorithm-template-theme', root.dataset.theme);
    describeTheme();
  });

  const menu = find('.nav-toggle');
  const setMenu = (open) => {
    body.classList.toggle('nav-open', open);
    menu.setAttribute('aria-expanded', String(open));
  };
  menu.addEventListener('click', () => setMenu(!body.classList.contains('nav-open')));
  find('.sidebar-backdrop')?.addEventListener('click', () => setMenu(false));
  all('.site-sidebar a').forEach((link) => link.addEventListener('click', () => setMenu(false)));
  all('.sidebar-group-toggle').forEach((button) => {
    button.addEventListener('click', () => {
      const list = document.getElementById(button.getAttribute('aria-controls'));
      list.hidden = !list.hidden;
      button.setAttribute('aria-expanded', String(!list.hidden));
    });
  });

  const sidebar = find('.sidebar-scroll');
  const activePage = find('.sidebar-document-item .active');
  if (sidebar && activePage) {
    sidebar.scrollTop = activePage.offsetTop - sidebar.clientHeight / 3;
  }
  const topButton = find('.back-top');
  topButton.addEventListener('click', () => window.scrollTo(0, 0));
  const sections = all('.sidebar-document-sections a').map((link) =>
    [link, document.getElementById(link.hash.slice(1)) || document.getElementById(decodeURIComponent(link.hash.slice(1)))]
  );
  let scheduled = false;
  let current;
  const track = () => {
    scheduled = false;
    topButton.hidden = window.scrollY < window.innerHeight * 0.65;
    const visible = sections.filter(([, heading]) => heading && heading.getBoundingClientRect().top <= 128);
    const next = visible.at(-1)?.[0];
    if (next === current) return;
    current?.removeAttribute('aria-current');
    next?.setAttribute('aria-current', 'location');
    current = next;
  };
  window.addEventListener('scroll', () => {
    if (!scheduled) window.requestAnimationFrame(track);
    scheduled = true;
  }, { passive: true });
  window.addEventListener('resize', track);
  track();

  // 复制只读原文，不从着色后的 DOM、行号或选区拼接。
  const copy = async (text) => {
    if (navigator.clipboard?.writeText) {
      try { await navigator.clipboard.writeText(text); return; } catch { /* 兼容离线浏览器 */ }
    }
    const field = document.createElement('textarea');
    const previous = document.activeElement;
    field.value = text;
    field.readOnly = true;
    field.style.cssText = 'position:fixed;left:-9999px;opacity:0';
    body.append(field);
    try {
      field.select();
      field.setSelectionRange(0, field.value.length);
      if (!document.execCommand('copy')) throw new Error('copy');
    } finally {
      field.remove();
      previous?.focus({ preventScroll: true });
    }
  };
  all('.copy-code-button, .copy-poly-button').forEach((button) => {
    const panel = button.closest('.code-block, .poly-bundle-panel');
    const source = panel.querySelector('textarea');
    const status = panel.querySelector('.poly-bundle-status');
    const label = button.textContent;
    button.addEventListener('click', async () => {
      button.disabled = true;
      try {
        await copy(source.value);
        button.classList.add('copied');
        button.textContent = '已复制';
        if (status) status.textContent = `已复制 ${source.value.trimEnd().split('\n').length} 行。`;
      } catch {
        button.textContent = '复制失败';
        if (status) status.textContent = '剪贴板不可用，请检查浏览器权限。';
      }
      setTimeout(() => {
        button.classList.remove('copied');
        button.textContent = label;
        button.disabled = false;
      }, 1400);
    });
  });

  let zoom = 0;
  const setZoom = (delta) => {
    zoom = Math.max(-3, Math.min(7, delta));
    root.style.setProperty('--zoom', `${zoom}px`);
    all('[data-zoom]').forEach((button) => {
      button.disabled = Number(button.dataset.zoom) > 0 ? zoom === 7 : zoom === -3;
    });
  };
  try { setZoom(parseInt(localStorage.getItem('algorithm-code-zoom'), 10) || 0); } catch { setZoom(0); }
  all('[data-zoom]').forEach((button) => button.addEventListener('click', () => {
    setZoom(zoom + Number(button.dataset.zoom));
    save('algorithm-code-zoom', String(zoom));
  }));

  // 当前代码块内的同名标识符，不假设它们属于同一个词法作用域。
  let matches = [], cursor = 0, wordBar;
  const clearWord = () => {
    matches.forEach((node) => node.classList.remove('hit', 'active-hit'));
    if (wordBar) wordBar.hidden = true;
    matches = [];
    wordBar = null;
  };
  const moveWord = (step) => {
    if (!matches.length) return;
    matches[cursor].classList.remove('active-hit');
    cursor = (cursor + step + matches.length) % matches.length;
    const node = matches[cursor];
    node.classList.add('active-hit');
    wordBar.querySelector('.word-status').textContent = `${node.textContent}  ${cursor+1}/${matches.length}`;
    if (step) node.scrollIntoView({ block: 'center', inline: 'nearest' });
  };
  all('.code-block').forEach((block) => {
    block.querySelector('pre').addEventListener('dblclick', (event) => {
      clearWord();
      const target = event.target.closest('.ident');
      if (!target) return;
      // Windows 双击可能把词后的空格一并选中，复制单词时只保留标识符本身。
      getSelection()?.selectAllChildren(target);
      matches = [...block.querySelectorAll('.ident')].filter((node) => node.textContent === target.textContent);
      matches.forEach((node) => node.classList.add('hit'));
      cursor = matches.indexOf(target);
      wordBar = block.querySelector('.word-nav');
      wordBar.hidden = false;
      moveWord(0);
    });
    block.querySelectorAll('[data-word]').forEach((button) => button.addEventListener('click', () => {
      const step = Number(button.dataset.word);
      if (step) moveWord(step);
      else clearWord();
    }));
  });
  document.addEventListener('pointerdown', (event) => {
    if (wordBar && !event.target.closest('.code-toolbar, .theme-toggle')) clearWord();
  });

  const dialog = find('.search-dialog');
  const input = find('#site-search');
  const results = find('.search-results');
  const entries = Array.isArray(window.SEARCH_INDEX) ? window.SEARCH_INDEX : [];
  const normalize = (value) => (value || '').toLowerCase().replace(/[\s:：–—-]/g, '');
  const aliases = { sam: '后缀自动机', hld: '树链剖分', bit: '树状数组', scc: '强连通分量', lct: 'linkcut', mcmf: '最小费用流' };
  const rank = (name, query) => {
    const key = normalize(name);
    return key === query ? 100 : key.startsWith(query) ? 80 : key.includes(query) ? 60 : 0;
  };
  let links = [], selected = 0;
  const selectResult = (index) => {
    if (!links.length) return;
    links[selected]?.removeAttribute('aria-current');
    selected = (index+links.length) % links.length;
    links[selected].setAttribute('aria-current', 'true');
    links[selected].scrollIntoView({ block: 'nearest' });
  };
  const renderResults = () => {
    const query = normalize(input.value);
    const ranked = [];
    results.replaceChildren();
    links = [];
    selected = 0;
    if (!query || !entries.length) {
      const hint = document.createElement('p');
      hint.className = 'search-empty';
      hint.textContent = entries.length ? '试试 NTT、后缀自动机 或 lineEdges' : '未加载搜索索引。';
      results.append(hint);
      return;
    }
    for (const item of entries) {
      let score = Math.max(rank(item.title, query), Object.hasOwn(aliases, query) ? rank(item.title, aliases[query]) : 0);
      let target;
      for (const part of item.targets) {
        const value = rank(part.title, query)-10;
        if (value > score) { score = value; target = part; }
      }
      if (!score && normalize(item.category).includes(query)) score = 30;
      if (!score && normalize(item.purpose).includes(query)) score = 20;
      if (!score && normalize(item.complexity).includes(query)) score = 10;
      if (score) ranked.push({ item, target, score });
    }
    ranked.sort((a, b) => b.score-a.score);
    for (const { item, target } of ranked) {
      const link = document.createElement('a');
      link.href = body.dataset.root + item.path + (target ? '#' + target.id : '');
      link.className = 'search-result';
      const title = document.createElement('strong');
      title.textContent = item.title;
      const category = document.createElement('small');
      category.textContent = item.category;
      const summary = document.createElement(target ? 'code' : 'p');
      summary.textContent = target?.title || item.purpose || item.complexity || '';
      link.append(title, category, summary);
      link.addEventListener('click', () => dialog.close());
      links.push(link);
      results.append(link);
    }
    if (!links.length) {
      const empty = document.createElement('p');
      empty.className = 'search-empty';
      empty.textContent = `没有找到“${input.value.trim()}”`;
      results.append(empty);
    }
    results.scrollTop = 0;
    selectResult(0);
  };

  const openSearch = () => {
    setMenu(false);
    if (!dialog.open) dialog.showModal();
    renderResults();
    input.focus();
    input.select();
  };
  all('.search-open').forEach((button) => button.addEventListener('click', openSearch));
  find('.search-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (event) => { if (event.target === dialog) dialog.close(); });
  input.addEventListener('input', renderResults);
  input.addEventListener('keydown', (event) => {
    if (event.isComposing || !links.length) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      selectResult(selected + (event.key === 'ArrowDown' ? 1 : -1));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      links[selected].click();
    }
  });
  document.addEventListener('keydown', (event) => {
    if (event.isComposing) return;
    if (dialog.open && event.key === 'Escape') {
      event.preventDefault();
      dialog.close();
      return;
    }
    if (dialog.open || event.target.matches('input, textarea, [contenteditable]')) return;
    if (event.key === 'Escape') {
      setMenu(false);
      const selection = getSelection();
      if (wordBar && matches.some((node) => node.contains(selection?.anchorNode))) selection.removeAllRanges();
      clearWord();
    }
    if (event.altKey && matches.length && ['ArrowUp', 'ArrowDown'].includes(event.key)) {
      event.preventDefault();
      moveWord(event.key === 'ArrowDown' ? 1 : -1);
    }
    const shortcut = (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k';
    if (!event.altKey && (shortcut || (event.key === '/' && !event.ctrlKey && !event.metaKey))) {
      event.preventDefault();
      openSearch();
    }
  });
})();
