/**
 * bundle-deal.js
 * --------------
 * Handles two widgets:
 *
 * 1. PRODUCT PAGE BUNDLE (data-bundle-deal)
 *    - Tracks which companion checkboxes are checked.
 *    - Recalculates and displays the running total.
 *    - On "Add bundle to cart" click, POSTs all checked items to
 *      /cart/add.js via the Shopify AJAX Cart API, then redirects to /cart.
 *
 * 2. CART UPSELL BUNDLE (data-bundle-deal-cart)
 *    - Each "+ Add" button posts a single item to /cart/add.js,
 *      then reloads the page so Liquid re-renders the updated cart.
 *
 * Load in theme.liquid or your product/cart section:
 *   <script src="{{ 'bundle-deal.js' | asset_url }}" defer></script>
 */

(function () {
  'use strict';

  /* ── Helpers ──────────────────────────────────────────────────── */

  function formatMoney(cents) {
    const amount = (cents / 100).toFixed(2);
    return window.Shopify && window.Shopify.currency
      ? window.Shopify.formatMoney
        ? window.Shopify.formatMoney(cents)
        : '$' + amount
      : '$' + amount;
  }

  function setButtonState(btn, state) {
    if (state === 'loading') {
      btn.disabled = true;
      btn.dataset.originalText = btn.dataset.originalText || btn.textContent;
      btn.textContent = 'Adding…';
    } else if (state === 'done') {
      btn.disabled = true;
      btn.textContent = 'Added!';
    } else if (state === 'error') {
      btn.disabled = false;
      btn.textContent = btn.dataset.originalText || 'Add bundle to cart';
    } else {
      btn.disabled = false;
      btn.textContent = btn.dataset.originalText || 'Add bundle to cart';
    }
  }

  async function addItemsToCart(items) {
    const response = await fetch('/cart/add.js', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ items }),
    });
    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error(err.description || 'Cart error');
    }
    return response.json();
  }

  /* ── 1. Product page bundle ───────────────────────────────────── */

  function initProductBundle(widget) {
    const currentVariantId = parseInt(widget.dataset.currentVariant, 10);
    const currentPrice     = parseInt(widget.dataset.currentPrice, 10);
    const totalEl          = widget.querySelector('[data-bundle-total]');
    const addBtn           = widget.querySelector('[data-bundle-add-btn]');
    const checkboxes       = widget.querySelectorAll('[data-bundle-checkbox]');

    if (!addBtn) return;

    function recalcTotal() {
      let total = currentPrice;
      checkboxes.forEach(function (cb) {
        if (cb.checked && !cb.disabled) {
          const item = cb.closest('[data-bundle-item]');
          if (item) total += parseInt(item.dataset.price, 10) || 0;
        }
      });
      if (totalEl) totalEl.textContent = formatMoney(total);
    }

    checkboxes.forEach(function (cb) {
      cb.addEventListener('change', function () {
        const label = cb.closest('.bundle-deal__item-label');
        if (label) {
          label.classList.toggle('bundle-deal__item-label--checked', cb.checked);
        }
        recalcTotal();
      });
    });

    addBtn.addEventListener('click', async function () {
      const items = [{ id: currentVariantId, quantity: 1 }];

      checkboxes.forEach(function (cb) {
        if (cb.checked && !cb.disabled) {
          items.push({ id: parseInt(cb.value, 10), quantity: 1 });
        }
      });

      setButtonState(addBtn, 'loading');

      try {
        await addItemsToCart(items);
        setButtonState(addBtn, 'done');
        setTimeout(function () {
          window.location.href = '/cart';
        }, 400);
      } catch (e) {
        console.warn('[bundle-deal] add to cart failed:', e);
        setButtonState(addBtn, 'error');
      }
    });

    recalcTotal();
  }

  /* ── 2. Cart upsell bundle ────────────────────────────────────── */

  function initCartBundle(widget) {
    widget.querySelectorAll('[data-bundle-cart-add]').forEach(function (btn) {
      btn.addEventListener('click', async function () {
        const variantId = parseInt(btn.dataset.bundleCartAdd, 10);
        if (!variantId) return;

        const originalText = btn.textContent;
        btn.disabled = true;
        btn.textContent = 'Adding…';

        try {
          await addItemsToCart([{ id: variantId, quantity: 1 }]);
          btn.textContent = 'Added!';
          setTimeout(function () {
            window.location.reload();
          }, 500);
        } catch (e) {
          console.warn('[bundle-deal] cart add failed:', e);
          btn.disabled = false;
          btn.textContent = originalText;
        }
      });
    });
  }

  /* ── Init ─────────────────────────────────────────────────────── */

  function init() {
    document.querySelectorAll('[data-bundle-deal]').forEach(initProductBundle);
    document.querySelectorAll('[data-bundle-deal-cart]').forEach(initCartBundle);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
