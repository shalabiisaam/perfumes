(() => {
  const PAGE_SIZE = 24;
  let products = Array.isArray(window.STORE_PRODUCTS) ? [...window.STORE_PRODUCTS] : [];
  let filtered = [];
  let visibleCount = PAGE_SIZE;
  let activeType = 'all';
  let cart = JSON.parse(localStorage.getItem('nafhat_cart') || '[]');
  let currentModalProduct = null;

  const $ = (id) => document.getElementById(id);

  function classifyType(name = '') {
    const n = name.toLowerCase();
    if (n.includes('مخمريه') || n.includes('مخمرية')) return 'mokhamria';
    if (n.includes('اسبلاش') || n.includes('سبلاش') || n.includes('معطر')) return 'splash';
    if (n.includes('مسك')) return 'musk';
    if (n.includes('فواحه') || n.includes('فواحة')) return 'diffuser';
    return 'perfume';
  }

  function formatPrice(price) {
    if (price === null || price === undefined || price === '') return 'السعر عند الطلب';
    return `${Number(price).toLocaleString('ar-EG')} ج.م`;
  }

  function getThumb(p) {
    return (p.thumbs && p.thumbs[0]) || (p.images && p.images[0]) || '';
  }

  function showToast(msg) {
    const t = $('toast');
    t.textContent = msg;
    t.classList.add('show');
    setTimeout(() => t.classList.remove('show'), 2400);
  }

  function populateBrands() {
    const select = $('brandFilter');
    const brands = [...new Set(products.map((p) => (p.brand || '').trim()).filter(Boolean))].sort((a, b) =>
      a.localeCompare(b, 'ar')
    );
    select.innerHTML = '<option value="all">كل الماركات</option>';
    brands.forEach((b) => {
      const opt = document.createElement('option');
      opt.value = b;
      opt.textContent = b;
      select.appendChild(opt);
    });
  }

  function applyFilters() {
    const q = $('searchInput').value.trim().toLowerCase();
    const brand = $('brandFilter').value;
    const sort = $('sortSelect').value;

    filtered = products.filter((p) => {
      if (activeType !== 'all' && classifyType(p.name) !== activeType) return false;
      if (brand !== 'all' && (p.brand || '').trim() !== brand) return false;
      if (q) {
        const hay = `${p.name || ''} ${p.brand || ''} ${p.description || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sort === 'price-asc') {
      filtered.sort((a, b) => (a.price ?? Infinity) - (b.price ?? Infinity));
    } else if (sort === 'price-desc') {
      filtered.sort((a, b) => (b.price ?? -Infinity) - (a.price ?? -Infinity));
    } else if (sort === 'name-asc') {
      filtered.sort((a, b) => (a.name || '').localeCompare(b.name || '', 'ar'));
    }

    visibleCount = PAGE_SIZE;
    renderGrid();
  }

  function renderGrid() {
    const grid = $('productsGrid');
    const slice = filtered.slice(0, visibleCount);
    $('resultsCount').textContent = `عرض ${slice.length} من أصل ${filtered.length} منتج`;
    $('totalProductsStat').textContent = products.length;

    if (!slice.length) {
      grid.innerHTML = '<p style="grid-column:1/-1;text-align:center;color:var(--ink-muted);padding:40px 0;">لا توجد عطور مطابقة لبحثك.</p>';
      $('loadMoreWrap').style.display = 'none';
      return;
    }

    grid.innerHTML = slice
      .map((p) => {
        const img = getThumb(p);
        const priceHtml = p.price != null
          ? `<span class="card-price">${formatPrice(p.price)}</span>`
          : `<span class="card-price muted">السعر عند الطلب</span>`;
        const brandBadge = p.brand ? `<span class="card-badge">${p.brand}</span>` : '';
        return `
          <article class="product-card" data-id="${p.id}">
            <div class="card-img-wrap" data-view="${p.id}">
              <img src="${img}" alt="${p.name}" loading="lazy" decoding="async" onerror="this.style.opacity=0.25" />
              ${brandBadge}
            </div>
            <div class="card-body">
              <h3 class="card-title" data-view="${p.id}">${p.name}</h3>
              <div class="card-footer">
                ${priceHtml}
                <button class="add-mini-btn" data-add="${p.id}">+ للسلة</button>
              </div>
            </div>
          </article>
        `;
      })
      .join('');

    $('loadMoreWrap').style.display = visibleCount < filtered.length ? 'block' : 'none';
  }

  function openProductModal(id) {
    const p = products.find((x) => x.id === id);
    if (!p) return;
    currentModalProduct = p;
    const imgs = (p.images && p.images.length ? p.images : [getThumb(p)]).filter(Boolean);
    $('modalMainImg').src = imgs[0] || '';
    $('modalMainImg').alt = p.name;
    $('modalBrand').textContent = p.brand || 'نَفَحات للعطور';
    $('modalTitle').textContent = p.name;
    $('modalPrice').textContent = formatPrice(p.price);
    $('modalDesc').textContent = p.description || 'عطر فاخر بتركيبة مميزة وثبات يدوم طويلاً.';

    const thumbsEl = $('modalThumbs');
    thumbsEl.innerHTML = imgs.length > 1
      ? imgs.map((src, i) => `<img src="${src}" class="${i === 0 ? 'active' : ''}" data-src="${src}" alt="" />`).join('')
      : '';

    $('productModal').classList.add('open');
  }

  function saveCart() {
    localStorage.setItem('nafhat_cart', JSON.stringify(cart));
    renderCart();
  }

  function addToCart(id) {
    const p = products.find((x) => x.id === id);
    if (!p) return;
    const existing = cart.find((c) => c.id === id);
    if (existing) existing.qty += 1;
    else cart.push({ id: p.id, name: p.name, price: p.price || 0, img: getThumb(p), qty: 1 });
    saveCart();
    showToast(`تمت إضافة "${p.name}" إلى السلة`);
  }

  function renderCart() {
    const count = cart.reduce((s, i) => s + i.qty, 0);
    $('cartCount').textContent = count;
    const total = cart.reduce((s, i) => s + (i.price || 0) * i.qty, 0);
    $('cartTotal').textContent = `${total.toLocaleString('ar-EG')} ج.م`;

    const container = $('cartItems');
    if (!cart.length) {
      container.innerHTML = '<p style="text-align:center;color:var(--ink-muted);margin-top:40px;">السلة فارغة حالياً</p>';
      return;
    }

    container.innerHTML = cart
      .map(
        (item) => `
      <div class="cart-item">
        <img src="${item.img}" alt="${item.name}" />
        <div class="cart-item-info">
          <div class="cart-item-title">${item.name}</div>
          <div class="cart-item-price">${item.price ? `${item.price} ج.م` : 'السعر عند الطلب'}</div>
        </div>
        <div class="qty-controls">
          <button data-qty="-1" data-id="${item.id}">-</button>
          <span>${item.qty}</span>
          <button data-qty="1" data-id="${item.id}">+</button>
        </div>
      </div>
    `
      )
      .join('');
  }

  // Admin / Product & Image Manager
  function renderAdminList(q = '') {
    const list = $('adminList');
    const items = products.filter((p) => !q || (p.name || '').toLowerCase().includes(q.toLowerCase()) || String(p.id) === q);
    list.innerHTML = items
      .slice(0, 60)
      .map(
        (p) => `
      <div class="admin-list-item" data-edit="${p.id}">
        <img src="${getThumb(p)}" alt="" />
        <div>
          <div style="font-weight:700;font-size:0.88rem;">${p.name}</div>
          <div style="font-size:0.78rem;color:var(--ink-muted);">${formatPrice(p.price)}</div>
        </div>
      </div>
    `
      )
      .join('');
  }

  function loadIntoAdminForm(p) {
    $('editId').value = p ? p.id : '';
    $('editName').value = p ? p.name : '';
    $('editPrice').value = p && p.price != null ? p.price : '';
    $('editBrand').value = p ? p.brand || '' : '';
    $('editImage').value = p ? (p.images && p.images[0]) || '' : '';
    $('editDesc').value = p ? p.description || '' : '';
  }

  // Event Listeners
  $('searchInput').addEventListener('input', applyFilters);
  $('brandFilter').addEventListener('change', applyFilters);
  $('sortSelect').addEventListener('change', applyFilters);

  $('typeChips').addEventListener('click', (e) => {
    const btn = e.target.closest('.chip');
    if (!btn) return;
    document.querySelectorAll('.chip').forEach((c) => c.classList.remove('active'));
    btn.classList.add('active');
    activeType = btn.dataset.type;
    applyFilters();
  });

  $('loadMoreBtn').addEventListener('click', () => {
    visibleCount += PAGE_SIZE;
    renderGrid();
  });

  $('productsGrid').addEventListener('click', (e) => {
    const addBtn = e.target.closest('[data-add]');
    if (addBtn) {
      addToCart(Number(addBtn.dataset.add));
      return;
    }
    const viewEl = e.target.closest('[data-view]');
    if (viewEl) openProductModal(Number(viewEl.dataset.view));
  });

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

  $('openCartBtn').addEventListener('click', () => $('cartDrawer').classList.add('open'));

  $('cartItems').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-qty]');
    if (!btn) return;
    const id = Number(btn.dataset.id);
    const delta = Number(btn.dataset.qty);
    const item = cart.find((c) => c.id === id);
    if (!item) return;
    item.qty += delta;
    if (item.qty <= 0) cart = cart.filter((c) => c.id !== id);
    saveCart();
  });

  $('clearCartBtn').addEventListener('click', () => {
    cart = [];
    saveCart();
  });

  $('copyOrderBtn').addEventListener('click', () => {
    if (!cart.length) return showToast('السلة فارغة');
    const lines = cart.map((i) => `- ${i.name} × ${i.qty} (${i.price ? i.price * i.qty + ' ج.م' : 'عند الطلب'})`);
    const total = cart.reduce((s, i) => s + (i.price || 0) * i.qty, 0);
    const text = `طلب جديد من نَفَحات للعطور:\n${lines.join('\n')}\nالإجمالي: ${total} ج.م`;
    navigator.clipboard.writeText(text).then(() => showToast('تم نسخ تفاصيل الطلب'));
  });

  // Admin handlers
  const openAdmin = () => {
    renderAdminList();
    $('adminModal').classList.add('open');
  };
  $('openAdminBtn').addEventListener('click', openAdmin);
  $('footerAdminBtn').addEventListener('click', openAdmin);
  $('adminSearch').addEventListener('input', (e) => renderAdminList(e.target.value));
  $('adminNewBtn').addEventListener('click', () => loadIntoAdminForm(null));

  $('adminList').addEventListener('click', (e) => {
    const row = e.target.closest('[data-edit]');
    if (!row) return;
    const p = products.find((x) => x.id === Number(row.dataset.edit));
    if (p) loadIntoAdminForm(p);
  });

  $('editImageFile').addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      $('editImage').value = reader.result;
      showToast('تم تحميل الصورة للمعاينة');
    };
    reader.readAsDataURL(file);
  });

  $('adminForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const idVal = $('editId').value;
    const priceVal = $('editPrice').value.trim();
    const imgVal = $('editImage').value.trim();
    const payload = {
      name: $('editName').value.trim(),
      price: priceVal === '' ? null : Number(priceVal),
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
      if (idx !== -1) products[idx] = { ...products[idx], ...payload };
      showToast('تم تحديث المنتج بنجاح');
    } else {
      const nextId = products.reduce((m, p) => Math.max(m, p.id || 0), 0) + 1;
      products.unshift({ id: nextId, ...payload });
      showToast('تمت إضافة العطر الجديد');
    }

    populateBrands();
    applyFilters();
    renderAdminList($('adminSearch').value);
  });

  $('adminExportBtn').addEventListener('click', () => {
    const content = `window.STORE_PRODUCTS = ${JSON.stringify(products)};`;
    const blob = new Blob([content], { type: 'application/javascript;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'products.js';
    a.click();
    showToast('تم تصدير ملف products.js');
  });

  // Close modals/drawers
  document.querySelectorAll('[data-close]').forEach((btn) => {
    btn.addEventListener('click', () => $(btn.dataset.close).classList.remove('open'));
  });
  document.querySelectorAll('.modal-backdrop, .drawer-backdrop').forEach((bd) => {
    bd.addEventListener('click', (e) => {
      if (e.target === bd) bd.classList.remove('open');
    });
  });

  $('heroFeaturedBtn').addEventListener('click', () => {
    $('sortSelect').value = 'price-desc';
    applyFilters();
    $('catalog').scrollIntoView({ behavior: 'smooth' });
  });

  // Init
  populateBrands();
  applyFilters();
  renderCart();
})();
