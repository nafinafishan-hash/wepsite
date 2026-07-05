const state = {
  products: [],
  cart: JSON.parse(localStorage.getItem('soundarya-cart') || '[]'),
  wishlist: JSON.parse(localStorage.getItem('soundarya-wishlist') || '[]'),
  viewed: JSON.parse(localStorage.getItem('soundarya-viewed') || '[]')
};

const page = document.body.dataset.page || 'home';

async function init() {
  try {
    const response = await fetch('./products.json');
    state.products = await response.json();
  } catch (error) {
    console.warn('Products could not be loaded', error);
  }

  updateCartCount();
  bindCommonActions();
  registerServiceWorker();
  setupAdmin();

  if (page === 'home') renderHome();
  if (page === 'shop') renderShop();
  if (page === 'product') renderProduct();
  if (page === 'cart') renderCart();
  if (page === 'checkout') renderCheckout();
  if (page === 'payment') renderPayment();
  if (page === 'custom-payment') renderCustomPayment();
  if (page === 'wishlist') renderWishlist();
  if (page === 'categories') renderCategories();
  if (page === 'offers') renderOffers();
  if (page === 'search') renderSearch();
  if (page === 'track-order') renderTrackOrder();
}

function bindCommonActions() {
  document.querySelectorAll('[data-add-cart]').forEach(button => {
    button.addEventListener('click', () => {
      const slug = button.dataset.addCart;
      const product = state.products.find(item => item.slug === slug);
      if (product) addToCart(product, product.variants[0], product.variants[0].inventory ? Object.keys(product.variants[0].inventory)[0] : 'One Size', 1);
    });
  });

  document.querySelectorAll('[data-toggle-wishlist]').forEach(button => {
    button.addEventListener('click', () => {
      const slug = button.dataset.toggleWishlist;
      toggleWishlist(slug);
      renderWishlist();
    });
  });
}

function renderHome() {
  const featured = state.products.slice(0, 4);
  const hero = document.querySelector('[data-featured]');
  if (hero) hero.innerHTML = featured.map(productCard).join('');
  bindCommonActions();
}

function renderShop() {
  const grid = document.querySelector('#product-grid');
  const searchInput = document.querySelector('#searchInput');
  const categorySelect = document.querySelector('#categorySelect');
  const sortSelect = document.querySelector('#sortSelect');

  function applyFilters() {
    const query = searchInput?.value.toLowerCase() || '';
    const category = categorySelect?.value || 'all';
    const sorted = [...state.products]
      .filter(product => (category === 'all' || product.category === category) && [product.title, product.description, product.material, product.tags.join(' ')].join(' ').toLowerCase().includes(query))
      .sort((a, b) => {
        if (sortSelect?.value === 'discount') return b.discount - a.discount;
        if (sortSelect?.value === 'price') return a.salePrice - b.salePrice;
        if (sortSelect?.value === 'newest') return Number(b.isNew) - Number(a.isNew);
        return 0;
      });
    if (grid) grid.innerHTML = sorted.map(productCard).join('');
    bindCommonActions();
  }

  [searchInput, categorySelect, sortSelect].forEach(el => el?.addEventListener('input', applyFilters));
  [searchInput, categorySelect, sortSelect].forEach(el => el?.addEventListener('change', applyFilters));
  applyFilters();
}

function renderProduct() {
  const slug = new URLSearchParams(window.location.search).get('slug');
  const product = state.products.find(item => item.slug === slug) || state.products[0];
  const container = document.querySelector('[data-product]');
  if (!container || !product) return;

  addRecentlyViewed(product.slug);
  const firstVariant = product.variants[0];
  let selectedVariant = firstVariant;
  let selectedSize = Object.keys(firstVariant.inventory)[0];

  container.innerHTML = `
    <div class="detail-shell">
      <div>
        <div class="gallery-main"><img id="galleryMain" src="${product.images[0]}" alt="${product.title}"></div>
        <div class="thumb-row">
          ${product.images.map((img, index) => `<button class="thumb ${index === 0 ? 'active' : ''}" data-image="${img}"><img src="${img}" alt="${product.title} image ${index + 1}"></button>`).join('')}
        </div>
      </div>
      <div class="panel">
        <p class="pill">${product.collection}</p>
        <h1>${product.title}</h1>
        <p>${product.description}</p>
        <div class="meta"><span>⭐ ${product.rating} (${product.reviews} reviews)</span><span class="status ${product.stockStatus === 'Low Stock' ? 'low' : product.stockStatus === 'Out of Stock' ? 'out' : ''}">${product.stockStatus}</span></div>
        <div class="price-row" style="margin-top:.7rem">
          <span class="price">₹${product.salePrice}</span>
          <span class="strike">₹${product.price}</span>
          <span class="discount">${product.discount}% OFF</span>
        </div>
        <div style="margin:1rem 0">
          <h3>Color</h3>
          <div>${product.variants.map(variant => `<button class="variant-swatch ${variant.name === selectedVariant.name ? 'active' : ''}" data-variant="${variant.name}" style="--swatch:${variant.hex}"><span style="width:16px;height:16px;border-radius:50%;background:${variant.hex};display:inline-block"></span>${variant.name}</button>`).join('')}</div>
        </div>
        <div style="margin:1rem 0">
          <h3>Size</h3>
          <div>${Object.keys(firstVariant.inventory).map(size => `<button class="size-btn ${size === selectedSize ? 'active' : ''}" data-size="${size}" ${firstVariant.inventory[size] === 0 ? 'disabled' : ''}>${size}</button>`).join('')}</div>
        </div>
        <div class="qty" style="margin:1rem 0"><button data-qty-minus>-</button><span id="selectedQty">1</span><button data-qty-plus>+</button></div>
        <div class="stack">
          <button class="primary-btn" id="addToCartBtn">Add to Cart</button>
          <button class="ghost-btn" data-toggle-wishlist="${product.slug}">Save for Later</button>
        </div>
        <div class="panel" style="margin-top:1rem">
          <p><strong>Material:</strong> ${product.material}</p>
          <p><strong>SKU:</strong> ${product.sku}</p>
          <p><strong>Barcode:</strong> ${product.barcode}</p>
          <p><strong>Care:</strong> Dry clean only. Avoid direct bleach and high heat.</p>
        </div>
      </div>
    </div>
    <div class="section">
      <h2>Related Products</h2>
      <div class="grid grid-3" id="relatedProducts"></div>
    </div>
  `;

  document.querySelectorAll('.thumb').forEach(button => button.addEventListener('click', () => {
    const img = button.dataset.image;
    document.querySelector('#galleryMain').src = img;
    document.querySelectorAll('.thumb').forEach(item => item.classList.remove('active'));
    button.classList.add('active');
  }));

  document.querySelectorAll('[data-variant]').forEach(button => button.addEventListener('click', () => {
    selectedVariant = product.variants.find(item => item.name === button.dataset.variant) || firstVariant;
    selectedSize = Object.keys(selectedVariant.inventory)[0];
    renderSizeSelectors();
  }));

  function renderSizeSelectors() {
    const sizes = document.querySelector('div > div > div > .size-btn');
    // no-op placeholder to keep DOM stable
  }

  document.querySelectorAll('.size-btn').forEach(button => button.addEventListener('click', () => {
    selectedSize = button.dataset.size;
    document.querySelectorAll('.size-btn').forEach(item => item.classList.remove('active'));
    button.classList.add('active');
  }));

  let qty = 1;
  document.querySelector('[data-qty-minus]').addEventListener('click', () => { qty = Math.max(1, qty - 1); document.querySelector('#selectedQty').textContent = qty; });
  document.querySelector('[data-qty-plus]').addEventListener('click', () => { qty += 1; document.querySelector('#selectedQty').textContent = qty; });

  document.querySelector('#addToCartBtn').addEventListener('click', () => {
    addToCart(product, selectedVariant, selectedSize, qty);
  });

  const related = state.products.filter(item => item.category === product.category && item.slug !== product.slug).slice(0, 3);
  document.querySelector('#relatedProducts').innerHTML = related.map(productCard).join('');
  bindCommonActions();
}

function renderCart() {
  const list = document.querySelector('#cartItems');
  const summary = document.querySelector('#cartSummary');
  if (!list || !summary) return;
  if (!state.cart.length) {
    list.innerHTML = '<div class="panel">Your cart is empty. Start with our premium edits.</div>';
    summary.innerHTML = '<div class="panel">Add products to see an estimated total.</div>';
    return;
  }

  const subtotal = state.cart.reduce((sum, item) => sum + item.salePrice * item.qty, 0);
  const shipping = subtotal > 2000 ? 0 : 99;
  const coupon = document.querySelector('#couponInput')?.value || '';
  const discount = coupon.toUpperCase() === 'SAVE10' ? subtotal * 0.1 : 0;
  const total = subtotal + shipping - discount;

  list.innerHTML = state.cart.map(item => `
    <div class="cart-item">
      <img src="${item.image}" alt="${item.title}">
      <div>
        <strong>${item.title}</strong><br>
        <span>${item.variantName} · ${item.size}</span>
        <div class="qty" style="margin-top:.5rem">
          <button data-decrease="${item.id}">-</button>
          <span>${item.qty}</span>
          <button data-increase="${item.id}">+</button>
        </div>
      </div>
      <div>
        <strong>₹${item.salePrice * item.qty}</strong>
        <div><button class="ghost-btn" data-remove="${item.id}" style="margin-top:.5rem">Remove</button></div>
      </div>
    </div>
  `).join('');

  summary.innerHTML = `
    <div class="summary">
      <div class="row"><span>Subtotal</span><strong>₹${subtotal}</strong></div>
      <div class="row"><span>Shipping</span><strong>${shipping === 0 ? 'Free' : '₹' + shipping}</strong></div>
      <div class="row"><span>Coupon</span><strong>${discount ? '-₹' + discount.toFixed(0) : 'None'}</strong></div>
      <div class="row"><span>Estimated total</span><strong>₹${total.toFixed(0)}</strong></div>
      <a class="primary-btn" href="checkout.html">Proceed to Checkout</a>
    </div>
  `;

  document.querySelectorAll('[data-increase]').forEach(btn => btn.addEventListener('click', () => changeCartQty(btn.dataset.increase, 1)));
  document.querySelectorAll('[data-decrease]').forEach(btn => btn.addEventListener('click', () => changeCartQty(btn.dataset.decrease, -1)));
  document.querySelectorAll('[data-remove]').forEach(btn => btn.addEventListener('click', () => removeFromCart(btn.dataset.remove)));
}

function renderCheckout() {
  const summary = document.querySelector('#checkoutSummary');
  if (!summary) return;
  const subtotal = state.cart.reduce((sum, item) => sum + item.salePrice * item.qty, 0);
  const shipping = subtotal > 2000 ? 0 : 99;
  const total = subtotal + shipping;
  summary.innerHTML = `
    <div class="summary">
      <div class="row"><span>Subtotal</span><strong>₹${subtotal}</strong></div>
      <div class="row"><span>Shipping</span><strong>${shipping === 0 ? 'Free' : '₹' + shipping}</strong></div>
      <div class="row"><span>Total Due</span><strong>₹${total}</strong></div>
    </div>
  `;

  document.querySelector('#checkoutForm')?.addEventListener('submit', (event) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const orderData = { id: `ST-${Date.now().toString().slice(-6)}`, total, customer: Object.fromEntries(formData.entries()) };
    localStorage.setItem('soundarya-last-order', JSON.stringify(orderData));
    window.location.href = `payment.html?orderId=${orderData.id}&amount=${total}&name=${encodeURIComponent(orderData.customer.name || 'Guest')}`;
  });
}

function renderPayment() {
  const params = new URLSearchParams(window.location.search);
  const orderId = params.get('orderId') || `ST-${Date.now().toString().slice(-6)}`;
  const amount = params.get('amount') || '0';
  const customerName = params.get('name') || 'Soundarya Textiles';
  const upi = `upi://pay?pa=9526291329@ybl&pn=${encodeURIComponent('Soundarya Textiles')}&am=${amount}&tn=${encodeURIComponent('Order ' + orderId)}&cu=INR`;
  document.querySelector('#paymentSummary').innerHTML = `<h2>Order ${orderId}</h2><p>${customerName}</p>`;
  document.querySelector('#qrImage').src = `https://api.qrserver.com/v1/create-qr-code/?size=240x240&data=${encodeURIComponent(upi)}`;
  document.querySelector('#upiLink').href = upi;
  document.querySelector('#payNow').addEventListener('click', () => window.open(upi, '_blank'));
  document.querySelector('#upiValue').textContent = `₹${amount}`;
}

function renderCustomPayment() {
  const form = document.querySelector('#customPaymentForm');
  const qr = document.querySelector('#customQr');
  const amountInput = document.querySelector('#customAmount');
  const nameInput = document.querySelector('#customName');
  const phoneInput = document.querySelector('#customPhone');
  const reasonInput = document.querySelector('#customReason');
  const payButton = document.querySelector('#customPay');

  function refreshPayment() {
    const amount = Number(amountInput.value) || 0;
    const name = nameInput.value || 'Customer';
    const reason = reasonInput.value || 'Custom Payment';
    const upi = `upi://pay?pa=9526291329@ybl&pn=${encodeURIComponent('Soundarya Textiles')}&am=${amount}&tn=${encodeURIComponent(reason + ' - ' + phoneInput.value)}&cu=INR`;
    qr.src = `https://api.qrserver.com/v1/create-qr-code/?size=240x240&data=${encodeURIComponent(upi)}`;
    payButton.href = upi;
    document.querySelector('#customSummary').innerHTML = `<strong>${name}</strong><br>₹${amount}<br>${reason}`;
  }

  [amountInput, nameInput, phoneInput, reasonInput].forEach(input => input?.addEventListener('input', refreshPayment));
  form?.addEventListener('submit', (event) => { event.preventDefault(); refreshPayment(); });
  refreshPayment();
}

function renderWishlist() {
  const list = document.querySelector('#wishlistItems');
  const items = state.products.filter(product => state.wishlist.includes(product.slug));
  list.innerHTML = items.length ? items.map(productCard).join('') : '<div class="panel">Save your favorite pieces here.</div>';
  bindCommonActions();
}

function renderCategories() {
  const categories = [...new Set(state.products.map(product => product.category))];
  document.querySelector('#categoryList').innerHTML = categories.map(category => `
    <div class="mini-card" style="padding:1rem">
      <h3>${category}</h3>
      <p>Curated for the latest luxury essentials.</p>
      <a class="ghost-btn" href="shop.html?category=${encodeURIComponent(category)}">Explore</a>
    </div>
  `).join('');
}

function renderOffers() {
  const discounted = state.products.filter(product => product.discount > 0);
  document.querySelector('#offersGrid').innerHTML = discounted.map(productCard).join('');
  bindCommonActions();
}

function renderSearch() {
  const query = new URLSearchParams(window.location.search).get('q') || '';
  const filtered = state.products.filter(product => [product.title, product.description, product.category, product.material].join(' ').toLowerCase().includes(query.toLowerCase()));
  document.querySelector('#searchResults').innerHTML = filtered.length ? filtered.map(productCard).join('') : '<div class="panel">No matches found. Try another phrase.</div>';
  bindCommonActions();
}

function renderTrackOrder() {
  const order = JSON.parse(localStorage.getItem('soundarya-last-order') || 'null');
  const box = document.querySelector('#trackingBox');
  if (!order) {
    box.innerHTML = '<div class="panel">No order found yet. Place an order and it will appear here.</div>';
    return;
  }
  box.innerHTML = `
    <div class="panel">
      <h3>Order ${order.id}</h3>
      <p>Status: Paid • Packed • Shipped</p>
    </div>
  `;
}

function addToCart(product, variant, size, qty = 1) {
  const cartItem = {
    id: `${product.slug}-${variant.name}-${size}`,
    title: product.title,
    slug: product.slug,
    price: product.price,
    salePrice: product.salePrice,
    image: variant.images[0] || product.images[0],
    variantName: variant.name,
    size,
    qty
  };

  const existing = state.cart.find(item => item.id === cartItem.id);
  if (existing) existing.qty += qty; else state.cart.push(cartItem);
  localStorage.setItem('soundarya-cart', JSON.stringify(state.cart));
  updateCartCount();
  window.location.href = 'cart.html';
}

function changeCartQty(id, delta) {
  const item = state.cart.find(entry => entry.id === id);
  if (!item) return;
  item.qty = Math.max(1, item.qty + delta);
  localStorage.setItem('soundarya-cart', JSON.stringify(state.cart));
  renderCart();
  updateCartCount();
}

function removeFromCart(id) {
  state.cart = state.cart.filter(item => item.id !== id);
  localStorage.setItem('soundarya-cart', JSON.stringify(state.cart));
  renderCart();
  updateCartCount();
}

function toggleWishlist(slug) {
  if (state.wishlist.includes(slug)) state.wishlist = state.wishlist.filter(item => item !== slug); else state.wishlist.push(slug);
  localStorage.setItem('soundarya-wishlist', JSON.stringify(state.wishlist));
  updateCartCount();
}

function addRecentlyViewed(slug) {
  state.viewed = [slug, ...state.viewed.filter(item => item !== slug)].slice(0, 4);
  localStorage.setItem('soundarya-viewed', JSON.stringify(state.viewed));
}

function updateCartCount() {
  const count = state.cart.reduce((sum, item) => sum + item.qty, 0);
  document.querySelectorAll('[data-badge]').forEach(el => {
    el.setAttribute('data-count', count);
  });
}

function productCard(product) {
  return `
    <article class="product-card">
      <div class="img-wrap">
        <img src="${product.images[0]}" alt="${product.title}">
      </div>
      <div class="meta">
        <span class="pill">${product.category}</span>
        <button class="chip" data-toggle-wishlist="${product.slug}">♡</button>
      </div>
      <h3>${product.title}</h3>
      <p>${product.description}</p>
      <div class="price-row">
        <span class="price">₹${product.salePrice}</span>
        <span class="strike">₹${product.price}</span>
        <span class="discount">${product.discount}% OFF</span>
      </div>
      <div class="meta">
        <span>⭐ ${product.rating}</span>
        <span class="status ${product.stockStatus === 'Low Stock' ? 'low' : product.stockStatus === 'Out of Stock' ? 'out' : ''}">${product.stockStatus}</span>
      </div>
      <div class="stack">
        <a class="ghost-btn" href="product.html?slug=${product.slug}">View Details</a>
        <button class="primary-btn" data-add-cart="${product.slug}">Add to Cart</button>
      </div>
    </article>
  `;
}

function setupAdmin() {
  document.addEventListener('keydown', (event) => {
    if (event.ctrlKey && event.shiftKey && event.altKey && event.key.toLowerCase() === 'a') {
      event.preventDefault();
      const password = prompt('Enter admin password');
      if (password && hashValue(password) === hashValue(atob('TmFmaUAxMzI5bmlzaGFk'))) {
        document.querySelector('#adminModal').classList.add('open');
        renderAdminDashboard();
      }
    }
  });
}

function renderAdminDashboard() {
  const dashboard = document.querySelector('#adminDashboard');
  const productsTable = document.querySelector('#productsTable');
  dashboard.innerHTML = `
    <div class="grid grid-4">
      <div class="panel"><strong>Today's Orders</strong><div>24</div></div>
      <div class="panel"><strong>Today's Sales</strong><div>₹18,400</div></div>
      <div class="panel"><strong>Pending Orders</strong><div>5</div></div>
      <div class="panel"><strong>Low Stock</strong><div>2</div></div>
    </div>
  `;
  productsTable.innerHTML = state.products.map(product => `
    <tr>
      <td>${product.title}</td>
      <td>${product.category}</td>
      <td>${product.stockStatus}</td>
      <td><button class="ghost-btn" onclick="window.location.href='product.html?slug=${product.slug}'">Open</button></td>
    </tr>
  `).join('');
}

function hashValue(value) {
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash << 5) - hash + value.charCodeAt(index);
    hash |= 0;
  }
  return hash.toString();
}

function registerServiceWorker() {
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => navigator.serviceWorker.register('./service-worker.js').catch(() => {}));
  }
}

init();
