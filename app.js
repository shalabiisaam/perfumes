(() => {
  'use strict';

  const PAGE_SIZE = 24;
  const WHATSAPP_NUMBER = '201121051424';
  const CURRENCY = 'ج.م';
  const CART_KEY = 'nafhat_cart';
  const FEATURED_FALLBACK_IDS = [85, 86, 87, 219, 527, 560, 36, 866];
  const CATEGORY_LABELS = {
    perfume: 'برفانات',
    splash: 'اسبلاش ومعطرات',
    mokhamria: 'مخمرية',
    musk: 'مسك',
    diffuser: 'فواحات وبخور',
    care: 'العناية والمنزل',
  };

  let products = Array.isArray(window.STORE_PRODUCTS) ? window.STORE_PRODUCTS.map((p) => ({ ...p })) : [];
  let filtered = [];
  let visibleCount = PAGE_SIZE;
  let activeType = 'all';
  let cart = loadCart();
  let currentModalProduct = null;
  let toastTimer = null;
  let searchIndex = new Map();
  const typeCache = new Map();

  const $ = (id) => document.getElementById(id);

  // ---------- Helpers ----------

  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, (ch) => (
      { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]
    ));
  }

  function normalizeArabic(value) {
    return String(value || '')
      .toLowerCase()
      .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
      .replace(/[أإآٱ]/g, 'ا')
      .replace(/ى/g, 'ي')
      .replace(/ة/g, 'ه')
      .replace(/ؤ/g, 'و')
      .replace(/ئ/g, 'ي')
      .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
      .replace(/\s+/g, ' ')
      .trim();
  }

  function classifyType(name = '') {
    const n = String(name).toLowerCase();
    if (/صن بلوك|مرطب|غسول|سكراب|معطر فم|هير ميست|فريدا|معطر جو|داوني/.test(n)) return 'care';
    if (/مخمري|محمري/.test(n)) return 'mokhamria';
    if (/اسبلا|سبلاش|كلونيا/.test(n)) return 'splash';
    if (/مسك/.test(n)) return 'musk';
    if (/فواح|فواحة|فواحه|بخور/.test(n)) return 'diffuser';
    return 'perfume';
  }

  function typeOf(p) {
    if (!typeCache.has(p.id)) typeCache.set(p.id, classifyType(p.name));
    return typeCache.get(p.id);
  }

  function hasPrice(value) {
    return value !== null && value !== undefined && value !== '' && Number.isFinite(Number(value));
  }

  function formatNumber(value, locale = 'ar-EG') {
    return Number(value).toLocaleString(locale, { maximumFractionDigits: 2 });
  }

  function formatPrice(price) {
    return hasPrice(price) ? `${formatNumber(price)} ${CURRENCY}` : 'السعر عند الطلب';
  }

  function formatPriceWa(price) {
    return hasPrice(price) ? `${formatNumber(price, 'en-US')} ${CURRENCY}` : 'السعر عند الطلب';
  }

  function getThumb(p) {
    return (p.thumbs && p.thumbs[0]) || (p.images && p.images[0]) || '';
  }

  function getProduct(id) {
    return products.find((x) => x.id === id);
  }

  function getBrands() {
    return [...new Set(products.map((p) => (p.brand || '').trim()).filter(Boolean))]
      .sort((a, b) => a.localeCompare(b, 'ar'));
  }

  function getTokens() {
    const normalized = normalizeArabic($('searchInput').value);
    return normalized ? normalized.split(' ').filter(Boolean) : [];
  }

  function rebuildSearchIndex() {
    searchIndex = new Map();
    products.forEach((p) => {
      const hay = [p.name, p.brand, p.description, p.id, CATEGORY_LABELS[typeOf(p)]].filter(Boolean).join(' ');
      searchIndex.set(p.id, normalizeArabic(hay));
    });
  }

  function matchesQuery(p, tokens) {
    if (!tokens.length) return true;
    const hay = searchIndex.get(p.id) || '';
    return tokens.every((t) => hay.includes(t));
  }

  function showToast(msg) {
    const t = $('toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
  }

  // ---------- Overlays ----------

  function openOverlay(id) {
    const el = $(id);
    if (!el) return;
    el.classList.add('open');
    el.setAttribute('aria-hidden', 'false');
    document.body.classList.add('no-scroll');
  }

  function closeOverlay(id) {
    const el = $(id);
    if (!el) return;
    el.classList.remove('open');
    el.setAttribute('aria-hidden', 'true');
    if (!document.querySelector('.modal-backdrop.open, .drawer-backdrop.open')) {
      document.body.classList.remove('no-scroll');
    }
  }

  // ---------- Featured ----------

  function getFeaturedProducts() {
    let list = products.filter((p) => p.featured === true);
    if (!list.length) list = FEATURED_FALLBACK_IDS.map(getProduct).filter(Boolean);
    return list.slice(0, 8);
  }

  function cardTemplate(p, options = {}) {
    const img = getThumb(p);
    const name = esc(p.name);
    const brand = (p.brand || '').trim();
    const priceHtml = hasPrice(p.price)
      ? `<span class="card-price">${formatPrice(p.price)}</span>`
      : '<span class="card-price muted">السعر عند الطلب</span>';
    let badge = '';
    if (brand) {
      badge = `<span class="card-badge">${esc(brand)}</span>`;
    } else if (options.featured) {
      badge = '<span class="card-badge card-badge-featured">✦ مختار</span>';
    }
    return `
      <article class="product-card${options.featured ? ' featured-card' : ''}" data-id="${p.id}">
        <div class="card-img-wrap" data-view="${p.id}">
          <img src="${esc(img)}" alt="${name}" loading="lazy" decoding="async" onerror="this.style.opacity=0.25" />
          ${badge}
        </div>
        <div class="card-body">
          <h3 class="card-title" data-view="${p.id}">${name}</h3>
          <div class="card-footer">
            ${priceHtml}
            <button class="add-mini-btn" type="button" data-add="${p.id}" aria-label="أضف ${name} إلى السلة">+ للسلة</button>
          </div>
        </div>
      </article>
    `;
  }

  function renderFeatured() {
    const grid = $('featuredGrid');
    const section = $('featured');
    if (!grid || !section) return;
    const list = getFeaturedProducts();
    section.hidden = list.length === 0;
    grid.innerHTML = list.map((p) => cardTemplate(p, { featured: true })).join('');
  }

  // ---------- Catalog, filters & counts ----------

  function getFilterState() {
    const tokens = getTokens();
    const brand = $('brandFilter').value;
    const sort = $('sortSelect').value;
    return {
      tokens,
      brand,
      sort,
      isFiltering: tokens.length > 0 || brand !== 'all' || activeType !== 'all' || sort !== 'default',
    };
  }

  function updateFacets(tokens, brand) {
    const counts = { all: 0, perfume: 0, splash: 0, mokhamria: 0, musk: 0, diffuser: 0, care: 0 };
    const brandCounts = {};
    let allBrandsCount = 0;

    products.forEach((p) => {
      if (!matchesQuery(p, tokens)) return;
      const pBrand = (p.brand || '').trim();
      const pType = typeOf(p);

      if (brand === 'all' || pBrand === brand) {
        counts.all += 1;
        counts[pType] += 1;
      }
      if (activeType === 'all' || pType === activeType) {
        allBrandsCount += 1;
        if (pBrand) brandCounts[pBrand] = (brandCounts[pBrand] || 0) + 1;
      }
    });

    Object.keys(counts).forEach((key) => {
      const el = document.querySelector(`.chip-count[data-count="${key}"]`);
      if (el) el.textContent = formatNumber(counts[key]);
    });

    document.querySelectorAll('#typeChips .chip').forEach((chip) => {
      const type = chip.dataset.type;
      chip.classList.toggle('is-empty', counts[type] === 0 && type !== activeType);
    });

    const select = $('brandFilter');
    const brands = getBrands();
    select.innerHTML = `<option value="all">كل الماركات (${formatNumber(allBrandsCount)})</option>` + brands
      .map((b) => `<option value="${esc(b)}">${esc(b)} (${formatNumber(brandCounts[b] || 0)})</option>`)
      .join('');
    select.value = brand;
    if (select.value !== brand) select.value = 'all';
  }

  function updateSearchClear() {
    const clearBtn = $('searchClearBtn');
    if (clearBtn) clearBtn.hidden = !$('searchInput').value;
  }

  function applyFilters() {
    const state = getFilterState();
    const { tokens, brand, sort } = state;

    filtered = products.filter((p) => {
      if (activeType !== 'all' && typeOf(p) !== activeType) return false;
      if (brand !== 'all' && (p.brand || '').trim() !== brand) return false;
      return matchesQuery(p, tokens);
    });

    if (sort === 'price-asc') {
      filtered.sort((a, b) => (hasPrice(a.price) ? Number(a.price) : Infinity) - (hasPrice(b.price) ? Number(b.price) : Infinity));
    } else if (sort === 'price-desc') {
      filtered.sort((a, b) => (hasPrice(b.price) ? Number(b.price) : -Infinity) - (hasPrice(a.price) ? Number(a.price) : -Infinity));
    } else if (sort === 'name-asc') {
      filtered.sort((a, b) => (a.name || '').localeCompare(b.name || '', 'ar'));
    }

    visibleCount = PAGE_SIZE;
    renderGrid();
    updateFacets(tokens, brand);
    const clearBtn = $('clearFiltersBtn');
    if (clearBtn) clearBtn.hidden = !state.isFiltering;
  }

  function renderGrid() {
    const grid = $('productsGrid');
    const slice = filtered.slice(0, visibleCount);
    const state = getFilterState();
    const total = products.length;

    if ($('totalProductsStat')) $('totalProductsStat').textContent = formatNumber(total);

    if ($('resultsCount')) {
      $('resultsCount').textContent = state.isFiltering
        ? `عرض ${formatNumber(slice.length)} من ${formatNumber(filtered.length)} نتيجة مطابقة — إجمالي المتجر ${formatNumber(total)} منتج`
        : `عرض ${formatNumber(slice.length)} من إجمالي ${formatNumber(total)} منتج`;
    }

    if (!slice.length) {
      grid.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon" aria-hidden="true">🔍</div>
          <h3>لا توجد منتجات مطابقة</h3>
          <p>جرّب كلمة بحث أخرى، أو غيّر التصنيف أو الماركة.</p>
          <button type="button" class="btn-secondary" data-reset-filters>مسح البحث والفلاتر</button>
        </div>
      `;
      $('loadMoreWrap').style.display = 'none';
      return;
    }

    grid.innerHTML = slice.map((p) => cardTemplate(p)).join('');

    const remaining = filtered.length - slice.length;
    $('loadMoreWrap').style.display = remaining > 0 ? 'block' : 'none';
    $('loadMoreBtn').textContent = `عرض المزيد (${formatNumber(remaining)} منتج متبقي)`;
  }

  function resetFilters() {
    $('searchInput').value = '';
    $('sortSelect').value = 'default';
    const brandSelect = $('brandFilter');
    if (brandSelect) brandSelect.value = 'all';
    activeType = 'all';
    document.querySelectorAll('#typeChips .chip').forEach((chip) => {
      const isAll = chip.dataset.type === 'all';
      chip.classList.toggle('active', isAll);
      chip.setAttribute('aria-selected', isAll ? 'true' : 'false');
    });
    updateSearchClear();
    applyFilters();
  }

  // ---------- Product modal ----------

  function openProductModal(id) {
    const p = getProduct(id);
    if (!p) return;
    currentModalProduct = p;
    const imgs = (p.images && p.images.length ? p.images : [getThumb(p)]).filter(Boolean);
    $('modalMainImg').src = imgs[0] || '';
    $('modalMainImg').alt = p.name || '';
    $('modalBrand').textContent = p.brand || CATEGORY_LABELS[typeOf(p)] || 'نَفَحات للعطور';
    $('modalTitle').textContent = p.name;
    $('modalPrice').textContent = formatPrice(p.price);

    const retailEl = $('modalRetailPrice');
    if (retailEl) {
      const showRetail = hasPrice(p.price) && hasPrice(p.retailPrice) && Number(p.retailPrice) > Number(p.price);
      retailEl.hidden = !showRetail;
      retailEl.textContent = showRetail ? `بدلاً من ${formatPrice(p.retailPrice)}` : '';
    }

    $('modalDesc').textContent = p.description || 'عطر فاخر بتركيبة مميزة وثبات يدوم طويلاً.';

    const thumbsEl = $('modalThumbs');
    thumbsEl.innerHTML = imgs.length > 1
      ? imgs.map((src, i) => `<img src="${esc(src)}" class="${i === 0 ? 'active' : ''}" data-src="${esc(src)}" alt="" loading="lazy" />`).join('')
      : '';

    openOverlay('productModal');
  }

  // ---------- Cart ----------

  function loadCart() {
    try {
      const raw = JSON.parse(localStorage.getItem(CART_KEY) || '[]');
      if (!Array.isArray(raw)) return [];
      return raw
        .map((item) => {
          const id = Number(item && item.id);
          const qty = Math.min(99, Math.max(1, parseInt(item && item.qty, 10) || 1));
          return Number.isFinite(id) ? { id, qty } : null;
        })
        .filter(Boolean);
    } catch (err) {
      return [];
    }
  }

  function cartEntries() {
    return cart
      .map((item) => ({ product: getProduct(item.id), qty: item.qty }))
      .filter((entry) => Boolean(entry.product));
  }

  function saveCart() {
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(cart));
    } catch (err) {
      /* storage may be unavailable in private mode; cart still works for this visit */
    }
    renderCart();
  }

  function addToCart(id) {
    const p = getProduct(id);
    if (!p) return;
    const existing = cart.find((c) => c.id === id);
    if (existing) existing.qty = Math.min(99, existing.qty + 1);
    else cart.push({ id: p.id, qty: 1 });
    saveCart();
    showToast(`تمت إضافة "${p.name}" إلى السلة`);
  }

  function renderCart() {
    const entries = cartEntries();
    const count = entries.reduce((sum, e) => sum + e.qty, 0);
    const pricedEntries = entries.filter((e) => hasPrice(e.product.price));
    const hasUnpriced = pricedEntries.length < entries.length;
    const total = pricedEntries.reduce((sum, e) => sum + Number(e.product.price) * e.qty, 0);

    $('cartCount').textContent = formatNumber(count);
    if ($('drawerCount')) $('drawerCount').textContent = count ? `(${formatNumber(count)})` : '';

    if (!entries.length) {
      $('cartTotal').textContent = `0 ${CURRENCY}`;
    } else if (pricedEntries.length) {
      $('cartTotal').textContent = formatPrice(total);
    } else {
      $('cartTotal').textContent = 'السعر عند الطلب';
    }

    const note = $('cartNote');
    if (note) {
      note.hidden = !(entries.length && hasUnpriced);
      note.textContent = hasUnpriced ? 'بعض المنتجات سعرها «عند الطلب»؛ سيتم تأكيد سعرها معك عبر واتساب.' : '';
    }

    const waBtn = $('whatsappOrderBtn');
    if (waBtn) {
      waBtn.classList.toggle('is-disabled', !entries.length);
      waBtn.setAttribute('aria-disabled', entries.length ? 'false' : 'true');
    }
    const copyBtn = $('copyOrderBtn');
    if (copyBtn) copyBtn.classList.toggle('is-disabled', !entries.length);
    const clearBtn = $('clearCartBtn');
    if (clearBtn) clearBtn.hidden = !entries.length;

    const container = $('cartItems');
    if (!entries.length) {
      container.innerHTML = `
        <div class="cart-empty">
          <div class="cart-empty-icon" aria-hidden="true">🛍</div>
          <p>سلة التسوق فارغة حالياً</p>
          <button type="button" class="btn-secondary" data-browse>تصفح العطور</button>
        </div>
      `;
      return;
    }

    container.innerHTML = entries
      .map(({ product: p, qty }) => {
        const priceLine = hasPrice(p.price)
          ? `${formatPrice(p.price)} × ${formatNumber(qty)}${qty > 1 ? ` = ${formatPrice(Number(p.price) * qty)}` : ''}`
          : `السعر عند الطلب (الكمية: ${formatNumber(qty)})`;
        return `
          <div class="cart-item">
            <img src="${esc(getThumb(p))}" alt="${esc(p.name)}" loading="lazy" />
            <div class="cart-item-info">
              <div class="cart-item-title">${esc(p.name)}</div>
              <div class="cart-item-price">${priceLine}</div>
            </div>
            <div class="qty-controls">
              <button type="button" data-qty="-1" data-id="${p.id}" aria-label="تقليل الكمية من ${esc(p.name)}">−</button>
              <span aria-label="الكمية">${formatNumber(qty)}</span>
              <button type="button" data-qty="1" data-id="${p.id}" aria-label="زيادة الكمية من ${esc(p.name)}">+</button>
            </div>
          </div>
        `;
      })
      .join('');
  }

  // ---------- WhatsApp order & copy ----------

  function buildOrderMessage() {
    const entries = cartEntries();
    const lines = entries.map(({ product: p, qty }, i) => {
      const unit = hasPrice(p.price) ? formatPriceWa(p.price) : 'السعر عند الطلب';
      const lineTotal = hasPrice(p.price) ? formatPriceWa(Number(p.price) * qty) : 'السعر عند الطلب';
      return `${i + 1}) ${p.name}\n    الكمية: ${qty} × ${unit} = ${lineTotal}`;
    });
    const pricedEntries = entries.filter((e) => hasPrice(e.product.price));
    const total = pricedEntries.reduce((sum, e) => sum + Number(e.product.price) * e.qty, 0);
    const hasUnpriced = pricedEntries.length < entries.length;

    const parts = [
      'السلام عليكم ورحمة الله 🌸',
      'أريد تأكيد الطلب التالي من موقع نَفَحات للعطور:',
      '',
      ...lines,
      '',
    ];
    if (pricedEntries.length) parts.push(`إجمالي المنتجات ذات السعر: ${formatPriceWa(total)}`);
    if (hasUnpriced) parts.push('ملاحظة: توجد منتجات سعرها «عند الطلب»، برجاء تأكيد سعرها معي.');
    parts.push('', 'برجاء تأكيد الطلب وتحديد تفاصيل التوصيل. شكراً لكم 🌷');
    return parts.join('\n');
  }

  function buildProductMessage(p) {
    const parts = [
      'السلام عليكم ورحمة الله 🌸',
      'أرغب في طلب هذا المنتج من نَفَحات للعطور:',
      '',
      `• ${p.name}`,
    ];
    if (p.brand) parts.push(`الماركة: ${p.brand}`);
    parts.push(`السعر: ${formatPriceWa(p.price)}`, 'الكمية: 1');
    parts.push('', 'برجاء تأكيد الطلب وتحديد تفاصيل التوصيل. شكراً لكم 🌷');
    return parts.join('\n');
  }

  function openWhatsApp(text) {
    const url = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`;
    const a = document.createElement('a');
    a.href = url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  function legacyCopy(text) {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-1000px';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch (err) {
      return false;
    }
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).then(() => true).catch(() => legacyCopy(text));
    }
    return Promise.resolve(legacyCopy(text));
  }

  // ---------- Admin / Product & Image Manager ----------

  function renderAdminList(q = '') {
    const list = $('adminList');
    if (!list) return;
    const query = q.trim().toLowerCase();
    const normalizedQuery = normalizeArabic(q);
    const items = products.filter((p) => {
      if (!query) return true;
      if (String(p.id) === query) return true;
      const hay = normalizeArabic(`${p.name || ''} ${p.brand || ''}`);
      return hay.includes(normalizedQuery);
    });
    list.innerHTML = items.length
      ? items
          .slice(0, 80)
          .map(
            (p) => `
          <div class="admin-list-item" data-edit="${p.id}">
            <img src="${esc(getThumb(p))}" alt="" loading="lazy" />
            <div>
              <div style="font-weight:700;font-size:0.88rem;">${esc(p.name)}</div>
              <div style="font-size:0.78rem;color:var(--ink-muted);">#${p.id} — ${formatPrice(p.price)}</div>
            </div>
          </div>
        `
          )
          .join('')
      : '<p style="padding:18px;text-align:center;color:var(--ink-muted);margin:0;">لا توجد منتجات مطابقة</p>';
  }

  function loadIntoAdminForm(p) {
    $('editId').value = p ? p.id : '';
    $('editName').value = p ? p.name : '';
    $('editPrice').value = p && hasPrice(p.price) ? p.price : '';
    $('editBrand').value = p ? p.brand || '' : '';
    $('editImage').value = p ? (p.images && p.images[0]) || '' : '';
    $('editDesc').value = p ? p.description || '' : '';
    if ($('editImageFile')) $('editImageFile').value = '';
  }

  function openAdmin() {
    renderAdminList($('adminSearch') ? $('adminSearch').value : '');
    openOverlay('adminModal');
  }

  // ---------- Event listeners ----------

  $('searchInput').addEventListener('input', () => {
    updateSearchClear();
    applyFilters();
  });

  $('searchClearBtn').addEventListener('click', () => {
    $('searchInput').value = '';
    updateSearchClear();
    applyFilters();
    $('searchInput').focus();
  });

  $('clearFiltersBtn').addEventListener('click', resetFilters);

  $('brandFilter').addEventListener('change', applyFilters);
  $('sortSelect').addEventListener('change', applyFilters);

  $('typeChips').addEventListener('click', (e) => {
    const btn = e.target.closest('.chip');
    if (!btn) return;
    activeType = btn.dataset.type;
    document.querySelectorAll('#typeChips .chip').forEach((chip) => {
      const isActive = chip === btn;
      chip.classList.toggle('active', isActive);
      chip.setAttribute('aria-selected', isActive ? 'true' : 'false');
    });
    applyFilters();
  });

  $('loadMoreBtn').addEventListener('click', () => {
    visibleCount += PAGE_SIZE;
    renderGrid();
  });

  function handleProductAreaClick(e) {
    const addBtn = e.target.closest('[data-add]');
    if (addBtn) {
      e.preventDefault();
      addToCart(Number(addBtn.dataset.add));
      return;
    }
    const resetBtn = e.target.closest('[data-reset-filters]');
    if (resetBtn) {
      resetFilters();
      return;
    }
    const viewEl = e.target.closest('[data-view]');
    if (viewEl) openProductModal(Number(viewEl.dataset.view));
  }

  $('productsGrid').addEventListener('click', handleProductAreaClick);
  $('featuredGrid').addEventListener('click', handleProductAreaClick);

  $('modalThumbs').addEventListener('click', (e) => {
    const img = e.target.closest('img');
    if (!img) return;
    $('modalMainImg').src = img.dataset.src;
    $('modalThumbs').querySelectorAll('img').forEach((i) => i.classList.remove('active'));
    img.classList.add('active');
  });

  $('modalAddToCartBtn').addEventListener('click', () => {
    if (currentModalProduct) addToCart(currentModalProduct.id);
  });

  $('modalWhatsAppBtn').addEventListener('click', () => {
    if (currentModalProduct) openWhatsApp(buildProductMessage(currentModalProduct));
  });

  $('openCartBtn').addEventListener('click', () => {
    renderCart();
    openOverlay('cartDrawer');
  });

  $('cartItems').addEventListener('click', (e) => {
    const browseBtn = e.target.closest('[data-browse]');
    if (browseBtn) {
      closeOverlay('cartDrawer');
      $('catalog').scrollIntoView({ behavior: 'smooth' });
      return;
    }
    const btn = e.target.closest('[data-qty]');
    if (!btn) return;
    const id = Number(btn.dataset.id);
    const delta = Number(btn.dataset.qty);
    const item = cart.find((c) => c.id === id);
    if (!item) return;
    item.qty = Math.min(99, item.qty + delta);
    if (item.qty <= 0) cart = cart.filter((c) => c.id !== id);
    saveCart();
  });

  $('clearCartBtn').addEventListener('click', () => {
    if (!cart.length) return;
    cart = [];
    saveCart();
    showToast('تم إفراغ السلة');
  });

  $('whatsappOrderBtn').addEventListener('click', () => {
    if (!cartEntries().length) {
      showToast('السلة فارغة — أضف بعض العطور أولاً');
      return;
    }
    openWhatsApp(buildOrderMessage());
  });

  $('copyOrderBtn').addEventListener('click', () => {
    if (!cartEntries().length) {
      showToast('السلة فارغة — أضف بعض العطور أولاً');
      return;
    }
    copyText(buildOrderMessage()).then((ok) => {
      showToast(ok ? 'تم نسخ تفاصيل الطلب ✓' : 'تعذر النسخ — حاول مرة أخرى');
    });
  });

  // Admin handlers
  $('openAdminBtn').addEventListener('click', openAdmin);
  $('footerAdminBtn').addEventListener('click', openAdmin);
  $('adminSearch').addEventListener('input', (e) => renderAdminList(e.target.value));
  $('adminNewBtn').addEventListener('click', () => {
    loadIntoAdminForm(null);
    $('editName').focus();
    showToast('املأ بيانات المنتج الجديد ثم اضغط حفظ التعديلات');
  });

  $('adminList').addEventListener('click', (e) => {
    const row = e.target.closest('[data-edit]');
    if (!row) return;
    const p = getProduct(Number(row.dataset.edit));
    if (p) loadIntoAdminForm(p);
  });

  $('editImageFile').addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      $('editImage').value = reader.result;
      showToast('تم تحميل الصورة للمعاينة — اضغط حفظ التعديلات');
    };
    reader.readAsDataURL(file);
  });

  $('adminForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const idVal = $('editId').value;
    const nameVal = $('editName').value.trim();
    if (!nameVal) {
      showToast('اكتب اسم المنتج أولاً');
      return;
    }
    const priceVal = $('editPrice').value.trim();
    const imgVal = $('editImage').value.trim();
    const payload = {
      name: nameVal,
      price: priceVal === '' || !Number.isFinite(Number(priceVal)) ? null : Number(priceVal),
      brand: $('editBrand').value.trim(),
      description: $('editDesc').value.trim(),
      images: imgVal ? [imgVal] : [],
      thumbs: imgVal ? [imgVal] : [],
      category: 'perfumes',
      unit: 'القطعة',
      variants: [],
      retailPrice: null,
      aiGenerated: false,
    };

    if (idVal) {
      const idx = products.findIndex((p) => p.id === Number(idVal));
      if (idx !== -1) {
        products[idx] = { ...products[idx], ...payload, retailPrice: products[idx].retailPrice };
        typeCache.delete(Number(idVal));
        showToast('تم تحديث المنتج بنجاح ✓');
      }
    } else {
      const nextId = products.reduce((m, p) => Math.max(m, Number(p.id) || 0), 0) + 1;
      products.unshift({ id: nextId, ...payload, featured: false });
      showToast('تمت إضافة العطر الجديد ✓');
    }

    rebuildSearchIndex();
    applyFilters();
    renderFeatured();
    renderAdminList($('adminSearch').value);
    if (!$('adminSearch').value.trim()) {
      const newest = idVal ? getProduct(Number(idVal)) : products[0];
      if (newest) loadIntoAdminForm(newest);
    }
  });

  $('adminExportBtn').addEventListener('click', () => {
    const content = `window.STORE_PRODUCTS = ${JSON.stringify(products)};`;
    const blob = new Blob([content], { type: 'application/javascript;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'products.js';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    showToast('تم تصدير ملف products.js — استبدل به الملف داخل مجلد data');
  });

  // Close modals/drawers
  document.querySelectorAll('[data-close]').forEach((btn) => {
    btn.addEventListener('click', () => closeOverlay(btn.dataset.close));
  });
  document.querySelectorAll('.modal-backdrop, .drawer-backdrop').forEach((bd) => {
    bd.addEventListener('click', (e) => {
      if (e.target === bd) closeOverlay(bd.id);
    });
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    ['adminModal', 'productModal', 'cartDrawer'].forEach((id) => {
      const el = $(id);
      if (el && el.classList.contains('open')) closeOverlay(id);
    });
  });

  // Init
  cart = cart.filter((item) => Boolean(getProduct(item.id)));
  if ($('footerYear')) $('footerYear').textContent = new Date().getFullYear();
  rebuildSearchIndex();
  renderFeatured();
  applyFilters();
  renderCart();
})();
