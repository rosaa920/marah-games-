(() => {
  "use strict";

  const DEFAULT_PRICE = 20;
  const IMAGE_BUCKET = "product-images";
  const FALLBACK_IMAGE = "https://images.unsplash.com/photo-1599623560574-39d485900c95?auto=format&fit=crop&w=800&q=80";
  const initialProducts = [
    { id: "blocks", name: "مكعبات الأبطال", category: "ألعاب تركيب", description: "ركّب، ابتكر، وابني عالمك بطريقتك!", image_url: "https://images.unsplash.com/photo-1587654780291-39c9404d746b?auto=format&fit=crop&w=800&q=80", image_path: null, price_egp: 20 },
    { id: "teddy", name: "الدبدوب الصاحب", category: "دمى وعرائس", description: "صاحبك الطيب جاهز لكل مغامرة.", image_url: "https://images.unsplash.com/photo-1559454403-b8fb88521f11?auto=format&fit=crop&w=800&q=80", image_path: null, price_egp: 20 },
    { id: "puzzle", name: "بازل الألوان", category: "ألعاب ذكاء", description: "فكّر وركّب الصورة قطعة قطعة.", image_url: "https://images.unsplash.com/photo-1606503153255-59d8b8b8211b?auto=format&fit=crop&w=800&q=80", image_path: null, price_egp: 20 },
    { id: "ball", name: "كرة المرح", category: "ألعاب حركة", description: "اجري والعب وخلي الضحكة تعلى!", image_url: "https://images.unsplash.com/photo-1560089000-7433a4ebbd64?auto=format&fit=crop&w=800&q=80", image_path: null, price_egp: 20 },
    { id: "train", name: "قطار الحكايات", category: "ألعاب حركة", description: "رحلة خيالية مستنياك في كل لفة.", image_url: "https://images.unsplash.com/photo-1516627145497-ae6968895b74?auto=format&fit=crop&w=800&q=80", image_path: null, price_egp: 20 },
    { id: "paint", name: "ألوان الفنان", category: "ألعاب إبداعية", description: "لوّن أحلامك وارسم أجمل الحكايات.", image_url: "https://images.unsplash.com/photo-1513364776144-60967b0f800f?auto=format&fit=crop&w=800&q=80", image_path: null, price_egp: 20 },
    { id: "teddy2", name: "صاحبة الحفلات", category: "دمى وعرائس", description: "عروسة لطيفة بتحب اللعب والضحك.", image_url: "https://images.unsplash.com/photo-1560961911-ba7ef651a56c?auto=format&fit=crop&w=800&q=80", image_path: null, price_egp: 20 },
    { id: "building", name: "عالم المكعبات", category: "ألعاب تركيب", description: "أفكار كبيرة تبدأ بمكعب صغير.", image_url: "https://images.unsplash.com/photo-1596461404969-9ae70f2830c1?auto=format&fit=crop&w=800&q=80", image_path: null, price_egp: 20 }
  ];

  const $ = (selector) => document.querySelector(selector);
  const $$ = (selector) => [...document.querySelectorAll(selector)];
  const config = window.MARAH_SUPABASE_CONFIG || {};
  const supabaseReady = Boolean(config.url && config.anonKey && window.supabase);
  const db = supabaseReady
    ? window.supabase.createClient(config.url, config.anonKey)
    : null;
  const productGrid = $("#product-grid");
  let products = initialProducts;
  let cart = readCart();
  let activeCategory = "الكل";
  let imageBlob = null;
  let imagePreviewUrl = "";
  let toastTimer;
  let isStoreAdmin = false;

  function readCart() {
    try {
      const value = JSON.parse(localStorage.getItem("marah-cart") || "{}");
      return value && typeof value === "object" && !Array.isArray(value) ? value : {};
    } catch (error) {
      console.error("تعذرت قراءة سلة التسوق المحفوظة", error);
      return {};
    }
  }

  function saveCart() {
    try {
      localStorage.setItem("marah-cart", JSON.stringify(cart));
    } catch (error) {
      console.error("تعذر حفظ سلة التسوق", error);
      showToast("تعذر حفظ السلة في هذا المتصفح.");
    }
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (char) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[char]);
  }

  function formatNumber(value) {
    return new Intl.NumberFormat("ar-EG", { maximumFractionDigits: 2 }).format(Number(value));
  }

  function productPrice(product) {
    return Number(product.price_egp ?? DEFAULT_PRICE);
  }

  function formatPrice(product) {
    return `${formatNumber(productPrice(product))} جنيه`;
  }

  function productImage(product) {
    return product.image_url || FALLBACK_IMAGE;
  }

  function setCatalogError(message = "") {
    const status = $("#catalog-status");
    status.textContent = message;
    status.hidden = !message;
  }

  async function loadProducts() {
    if (!db) return;
    setCatalogError("");
    try {
      const { data, error } = await db
        .from("products")
        .select("id, name, category, description, image_url, image_path, price_egp")
        .order("created_at", { ascending: true });
      if (error) throw error;
      products = data || [];
      renderAll();
    } catch (error) {
      console.error("تعذر تحميل كتالوج المنتجات من Supabase", error);
      products = [];
      renderAll();
      setCatalogError("تعذر تحميل الألعاب من المتجر. تحقق من إعداد Supabase واتصال الإنترنت ثم أعد المحاولة.");
    }
  }

  function renderAll() {
    renderCategories();
    renderProducts();
    renderCart();
  }

  function renderCategories() {
    const categories = ["الكل", ...new Set(products.map((product) => product.category).filter(Boolean))];
    if (!categories.includes(activeCategory)) activeCategory = "الكل";
    $("#category-list").innerHTML = categories.map((category) =>
      `<button class="category-chip${category === activeCategory ? " active" : ""}" data-category="${escapeHtml(category)}">${escapeHtml(category)}</button>`
    ).join("");
  }

  function renderProducts() {
    const query = $("#product-search").value.trim().toLocaleLowerCase("ar");
    const visibleProducts = products.filter((product) => {
      const matchesCategory = activeCategory === "الكل" || product.category === activeCategory;
      const matchesQuery = `${product.name} ${product.category} ${product.description}`.toLocaleLowerCase("ar").includes(query);
      return matchesCategory && matchesQuery;
    });

    productGrid.innerHTML = visibleProducts.map((product) => `
      <article class="product-card">
        <div class="product-image-wrap">
          <img src="${escapeHtml(productImage(product))}" alt="${escapeHtml(product.name)}" loading="lazy">
          <span class="product-tag">${escapeHtml(product.category)}</span>
        </div>
        <div class="product-card-body">
          <h3>${escapeHtml(product.name)}</h3>
          <p>${escapeHtml(product.description)}</p>
          <div class="product-card-bottom">
            <span class="product-price">${formatNumber(productPrice(product))} <small>جنيه</small></span>
            <button class="add-to-cart" data-add="${escapeHtml(product.id)}" aria-label="أضف ${escapeHtml(product.name)} إلى السلة">+</button>
          </div>
        </div>
      </article>
    `).join("");
    $("#empty-state").hidden = visibleProducts.length > 0;
  }

  function renderCart() {
    const entries = Object.entries(cart).filter(([id, quantity]) =>
      products.some((product) => String(product.id) === id) &&
      Number.isInteger(quantity) && quantity > 0
    );
    cart = Object.fromEntries(entries);
    const count = entries.reduce((sum, [, quantity]) => sum + quantity, 0);
    $("#cart-count").textContent = formatNumber(count);
    $("#cart-items").innerHTML = entries.map(([id, quantity]) => {
      const product = products.find((item) => String(item.id) === id);
      return `<div class="cart-item">
        <img src="${escapeHtml(productImage(product))}" alt="">
        <div><h3>${escapeHtml(product.name)}</h3><p>${formatPrice(product)}</p>
          <div class="quantity-control"><button data-quantity="${escapeHtml(id)}" data-change="-1" aria-label="تقليل الكمية">−</button><span>${formatNumber(quantity)}</span><button data-quantity="${escapeHtml(id)}" data-change="1" aria-label="زيادة الكمية">+</button></div>
        </div>
        <button class="remove-item" data-remove="${escapeHtml(id)}" aria-label="حذف ${escapeHtml(product.name)}">×</button>
      </div>`;
    }).join("");
    $("#cart-empty").hidden = count > 0;
    $("#cart-summary").hidden = count === 0;
    const total = entries.reduce((sum, [id, quantity]) => {
      const product = products.find((item) => String(item.id) === id);
      return sum + productPrice(product) * quantity;
    }, 0);
    $("#cart-subtotal").textContent = formatPrice({ price_egp: total });
    saveCart();
  }

  function showToast(message) {
    const toast = $("#toast");
    toast.textContent = message;
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("show"), 2800);
  }

  function openOverlay(selector) {
    $(selector).hidden = false;
    document.body.classList.add("modal-open");
  }

  function closeOverlay(selector) {
    $(selector).hidden = true;
    if ($$(".overlay").every((overlay) => overlay.hidden)) document.body.classList.remove("modal-open");
  }

  function renderAdminProducts() {
    $("#admin-product-list").innerHTML = products.map((product) => `
      <div class="admin-row">
        <img src="${escapeHtml(productImage(product))}" alt="">
        <span class="admin-row-info"><b>${escapeHtml(product.name)}</b><small>${escapeHtml(product.category)} · ${formatPrice(product)}</small></span>
        <button data-edit="${escapeHtml(product.id)}">تعديل</button>
        <button class="delete-product" data-delete="${escapeHtml(product.id)}">حذف</button>
      </div>
    `).join("") || '<p class="empty-state">لا توجد ألعاب بعد.</p>';
  }

  function showDashboard() {
    $("#admin-login").hidden = true;
    $("#admin-dashboard").hidden = false;
    renderAdminProducts();
  }

  function showLogin(message = "") {
    $("#admin-login").hidden = false;
    $("#admin-dashboard").hidden = true;
    $("#login-error").textContent = message;
  }

  function resetProductForm(product = null) {
    $("#product-form").reset();
    $("#product-error").textContent = "";
    $("#product-id").value = product?.id || "";
    $("#product-name").value = product?.name || "";
    $("#product-category").value = product?.category || "";
    $("#product-description").value = product?.description || "";
    $("#product-price").value = product?.price_egp ?? DEFAULT_PRICE;
    $("#product-image-url").value = product?.image_path ? "" : (product?.image_url || "");
    imageBlob = null;
    if (imagePreviewUrl) URL.revokeObjectURL(imagePreviewUrl);
    imagePreviewUrl = "";
    $("#image-preview").src = productImage(product || {});
    $("#image-preview").hidden = !product;
    $("#product-form-title").textContent = product ? "تعديل اللعبة" : "إضافة لعبة";
  }

  async function confirmAdminAccess() {
    isStoreAdmin = false;
    if (!db) {
      showLogin("إعداد Supabase مطلوب قبل تفعيل لوحة الإدارة.");
      return false;
    }
    const { data: { session }, error: sessionError } = await db.auth.getSession();
    if (sessionError) throw sessionError;
    if (!session) {
      isStoreAdmin = false;
      showLogin();
      return false;
    }

    const { data, error } = await db
      .from("admin_users")
      .select("user_id")
      .eq("user_id", session.user.id)
      .maybeSingle();
    if (error) throw error;
    if (!data) {
      await db.auth.signOut();
      isStoreAdmin = false;
      showLogin("هذا الحساب غير مخوّل لإدارة المتجر.");
      return false;
    }

    isStoreAdmin = true;
    showDashboard();
    return true;
  }

  async function uploadProductImage() {
    const path = `${crypto.randomUUID()}.jpg`;
    const { error } = await db.storage.from(IMAGE_BUCKET).upload(path, imageBlob, {
      contentType: "image/jpeg",
      cacheControl: "3600",
      upsert: false
    });
    if (error) throw error;
    const { data } = db.storage.from(IMAGE_BUCKET).getPublicUrl(path);
    return { path, url: data.publicUrl };
  }

  $("#category-list").addEventListener("click", (event) => {
    const button = event.target.closest("[data-category]");
    if (!button) return;
    activeCategory = button.dataset.category;
    renderCategories();
    renderProducts();
  });

  $("#product-search").addEventListener("input", renderProducts);
  productGrid.addEventListener("click", (event) => {
    const button = event.target.closest("[data-add]");
    if (!button) return;
    const key = String(button.dataset.add);
    cart[key] = (cart[key] || 0) + 1;
    renderCart();
    showToast("اتضافت للسلة، يلا نكمّل المرح!");
  });

  $("#cart-open").addEventListener("click", () => openOverlay("#cart-overlay"));
  $$("[data-close-cart]").forEach((button) => button.addEventListener("click", () => closeOverlay("#cart-overlay")));
  $("#cart-items").addEventListener("click", (event) => {
    const quantityButton = event.target.closest("[data-quantity]");
    const removeButton = event.target.closest("[data-remove]");
    if (removeButton) delete cart[removeButton.dataset.remove];
    if (quantityButton) {
      const id = quantityButton.dataset.quantity;
      cart[id] += Number(quantityButton.dataset.change);
      if (cart[id] <= 0) delete cart[id];
    }
    renderCart();
  });
  $("#checkout-button").addEventListener("click", () => showToast("سلتك جاهزة! تواصل معنا لتأكيد الطلب."));

  $("#admin-open").addEventListener("click", async () => {
    openOverlay("#admin-overlay");
    try {
      const allowed = await confirmAdminAccess();
      if (allowed) await refreshAdminProducts();
    } catch (error) {
      console.error("تعذر التحقق من مسؤول المتجر", error);
      showLogin("تعذر التحقق من الحساب. راجع إعداد Supabase وحاول مرة أخرى.");
    }
  });

  async function refreshAdminProducts() {
    await loadProducts();
    if (isStoreAdmin) renderAdminProducts();
  }

  $$("[data-close-admin]").forEach((button) => button.addEventListener("click", () => closeOverlay("#admin-overlay")));
  $("#admin-login-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!db) {
      showLogin("إعداد Supabase مطلوب قبل تفعيل لوحة الإدارة.");
      return;
    }
    $("#login-error").textContent = "";
    const submitButton = event.submitter;
    if (submitButton) submitButton.disabled = true;
    try {
      const { error } = await db.auth.signInWithPassword({
        email: $("#admin-email").value.trim(),
        password: $("#admin-password").value
      });
      if (error) throw error;
      const allowed = await confirmAdminAccess();
      if (allowed) await refreshAdminProducts();
    } catch (error) {
      console.error("تعذر تسجيل دخول مسؤول المتجر", error);
      const { error: signOutError } = await db.auth.signOut();
      if (signOutError) console.error("تعذر إنهاء جلسة غير مخوّلة", signOutError);
      showLogin("تعذر تسجيل الدخول أو التحقق من صلاحيات الحساب. تحقق من البيانات وإعداد المسؤول.");
    } finally {
      if (submitButton) submitButton.disabled = false;
      $("#admin-password").value = "";
    }
  });

  $("#admin-logout").addEventListener("click", async () => {
    try {
      if (db) {
        const { error } = await db.auth.signOut();
        if (error) throw error;
      }
      isStoreAdmin = false;
      closeOverlay("#admin-overlay");
      showToast("تم تسجيل الخروج.");
    } catch (error) {
      console.error("تعذر تسجيل الخروج من Supabase", error);
      showToast("تعذر تسجيل الخروج. حاول مرة أخرى.");
    }
  });

  $("#add-product-button").addEventListener("click", () => {
    resetProductForm();
    openOverlay("#product-overlay");
  });

  $("#admin-product-list").addEventListener("click", async (event) => {
    const editButton = event.target.closest("[data-edit]");
    const deleteButton = event.target.closest("[data-delete]");
    if (editButton) {
      const product = products.find((item) => String(item.id) === editButton.dataset.edit);
      if (!product) return;
      resetProductForm(product);
      openOverlay("#product-overlay");
    }
    if (deleteButton) {
      const product = products.find((item) => String(item.id) === deleteButton.dataset.delete);
      if (!product || !window.confirm(`هل تريد حذف "${product.name}"؟`)) return;
      try {
        const { error } = await db.from("products").delete().eq("id", product.id);
        if (error) throw error;
        products = products.filter((item) => item.id !== product.id);
        delete cart[String(product.id)];
        renderAll();
        renderAdminProducts();
        if (product.image_path) {
          const { error: storageError } = await db.storage.from(IMAGE_BUCKET).remove([product.image_path]);
          if (storageError) {
            console.error("حُذف المنتج لكن تعذر حذف صورته من Supabase Storage", storageError);
            showToast("تم حذف اللعبة، لكن تعذر حذف ملف الصورة.");
            return;
          }
        }
        showToast("تم حذف اللعبة.");
      } catch (error) {
        console.error("تعذر حذف المنتج", error);
        showToast("تعذر حذف اللعبة. تحقق من الاتصال والصلاحيات.");
      }
    }
  });

  $("#product-image-url").addEventListener("input", () => {
    imageBlob = null;
    if (imagePreviewUrl) URL.revokeObjectURL(imagePreviewUrl);
    imagePreviewUrl = "";
    const value = $("#product-image-url").value.trim();
    $("#image-preview").src = value;
    $("#image-preview").hidden = !value;
  });

  $("#product-image-file").addEventListener("change", (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      $("#product-error").textContent = "ارفع صورة بصيغة JPG أو PNG أو WebP.";
      event.target.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => { $("#product-error").textContent = "تعذرت قراءة الصورة. حاول مرة تانية."; };
    reader.onload = () => {
      const image = new Image();
      image.onerror = () => { $("#product-error").textContent = "الصورة غير صالحة أو لا يمكن فتحها."; };
      image.onload = () => {
        const scale = Math.min(1, 1200 / Math.max(image.width, image.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(image.width * scale));
        canvas.height = Math.max(1, Math.round(image.height * scale));
        const context = canvas.getContext("2d");
        if (!context) {
          $("#product-error").textContent = "تعذر تجهيز الصورة في هذا المتصفح.";
          return;
        }
        canvas.toBlob((blob) => {
          if (!blob) {
            $("#product-error").textContent = "تعذر ضغط الصورة. جرّب ملفًا آخر.";
            return;
          }
          imageBlob = blob;
          if (imagePreviewUrl) URL.revokeObjectURL(imagePreviewUrl);
          imagePreviewUrl = URL.createObjectURL(blob);
          $("#product-image-url").value = "";
          $("#image-preview").src = imagePreviewUrl;
          $("#image-preview").hidden = false;
          $("#product-error").textContent = "";
        }, "image/jpeg", 0.82);
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
      };
      image.src = reader.result;
    };
    reader.readAsDataURL(file);
  });

  $("#product-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!db || !isStoreAdmin) {
      $("#product-error").textContent = "يلزم تسجيل الدخول بحساب مسؤول مخوّل.";
      return;
    }
    const id = $("#product-id").value;
    const existing = products.find((product) => String(product.id) === id);
    const name = $("#product-name").value.trim();
    const category = $("#product-category").value.trim();
    const description = $("#product-description").value.trim();
    const price = Number($("#product-price").value);
    if (!name || !category || !description || !Number.isFinite(price) || price <= 0) {
      $("#product-error").textContent = "من فضلك كمّل كل البيانات المطلوبة.";
      return;
    }

    const submitButton = event.submitter;
    if (submitButton) submitButton.disabled = true;
    $("#product-error").textContent = "";
    let uploadedPath = "";
    try {
      const enteredImageUrl = $("#product-image-url").value.trim();
      let imageUrl = enteredImageUrl || existing?.image_url || FALLBACK_IMAGE;
      let imagePath = enteredImageUrl ? null : (existing?.image_path || null);
      if (imageBlob) {
        const uploaded = await uploadProductImage();
        imageUrl = uploaded.url;
        imagePath = uploaded.path;
        uploadedPath = uploaded.path;
      }

      const record = {
        name,
        category,
        description,
        image_url: imageUrl,
        image_path: imagePath,
        price_egp: price
      };
      const result = existing
        ? await db.from("products").update(record).eq("id", existing.id)
        : await db.from("products").insert(record);
      if (result.error) throw result.error;
      let oldImageDeleteFailed = false;
      if (existing?.image_path && imagePath !== existing.image_path) {
        const { error: oldImageError } = await db.storage.from(IMAGE_BUCKET).remove([existing.image_path]);
        if (oldImageError) {
          oldImageDeleteFailed = true;
          console.error("تم حفظ المنتج لكن تعذر حذف الصورة القديمة", oldImageError);
        }
      }

      closeOverlay("#product-overlay");
      await refreshAdminProducts();
      showToast(oldImageDeleteFailed
        ? "تم حفظ اللعبة، لكن تعذر حذف الصورة القديمة."
        : (existing ? "تم تحديث اللعبة." : "اتضافت اللعبة بنجاح!"));
    } catch (error) {
      console.error("تعذر حفظ المنتج", error);
      if (uploadedPath) {
        const { error: cleanupError } = await db.storage.from(IMAGE_BUCKET).remove([uploadedPath]);
        if (cleanupError) console.error("تعذر تنظيف الصورة المرفوعة بعد فشل الحفظ", cleanupError);
      }
      $("#product-error").textContent = "تعذر حفظ اللعبة. تحقق من الاتصال والصلاحيات ثم حاول مرة أخرى.";
    } finally {
      if (submitButton) submitButton.disabled = false;
    }
  });

  $$("[data-close-product]").forEach((button) => button.addEventListener("click", () => closeOverlay("#product-overlay")));
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    ["#product-overlay", "#admin-overlay", "#cart-overlay"].forEach((selector) => {
      if (!$(selector).hidden) closeOverlay(selector);
    });
  });
  $("#year").textContent = new Date().getFullYear();
  renderAll();
  loadProducts();
})();
