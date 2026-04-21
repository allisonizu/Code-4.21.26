/**
 * color-swatches.js
 * -----------------
 * Handles two behaviours for .product-color-swatches:
 *
 * 1. HOVER LABEL — updates the "Color: <name>" label when the customer
 *    hovers over any swatch (works for both Option A and Option B setups).
 *
 * 2. TAG-BASED FETCH (Option B only) — when the Liquid snippet could not
 *    resolve a collection via metafield, this script detects the
 *    data-group-tag attribute and fetches sibling products through the
 *    Shopify Predictive Search API, then renders the swatches client-side.
 *
 * Load in theme.liquid or your product section:
 *   <script src="{{ 'color-swatches.js' | asset_url }}" defer></script>
 */

(function () {
  'use strict';

  /* ── Helpers ──────────────────────────────────────────────── */

  function buildSwatchHTML(product, isActive) {
    const colorName  = (product.metafields && product.metafields.color_name)  || product.title;
    const colorValue = (product.metafields && product.metafields.swatch_color) || '';
    const available  = product.available_for_sale !== false;
    const url        = product.url;
    const image      = product.featured_image && product.featured_image.url
      ? product.featured_image.url
      : null;

    const activeClass   = isActive    ? ' color-swatch--active'    : '';
    const soldOutClass  = !available  ? ' color-swatch--sold-out'  : '';
    const ariaCurrent   = isActive    ? ' aria-current="page"'     : '';
    const ariaLabel     = colorName
      + (isActive   ? ' — currently viewing' : '')
      + (!available ? ' — sold out'          : '');

    let fillHTML;
    if (colorValue) {
      fillHTML = `<span class="color-swatch__fill" style="background-color:${esc(colorValue)};"></span>`;
    } else if (image) {
      fillHTML = `<span class="color-swatch__fill" style="background-image:url('${esc(image)}');background-size:cover;background-position:center;"></span>`;
    } else {
      const initials = colorName.slice(0, 2).toUpperCase();
      fillHTML = `<span class="color-swatch__fill color-swatch__fill--initials">${initials}</span>`;
    }

    return `
      <div class="product-color-swatches__item" role="listitem">
        <a
          href="${esc(url)}"
          class="color-swatch${activeClass}${soldOutClass}"
          data-color-name="${esc(colorName)}"
          title="${esc(colorName)}"
          aria-label="${esc(ariaLabel)}"
          ${ariaCurrent}
        >
          <span class="color-swatch__circle">${fillHTML}</span>
        </a>
      </div>`.trim();
  }

  function esc(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  /* ── Tag-based fetch (Option B) ───────────────────────────── */

  async function fetchProductsByTag(groupTag, currentProductId, container) {
    const tag = groupTag.replace(/^color-group:/, '').trim();
    if (!tag) return;

    try {
      const searchTag = `color-group:${tag}`;
      const url = `/search/suggest.json?q=${encodeURIComponent(searchTag)}&resources[type]=product&resources[limit]=20`;
      const response = await fetch(url);
      if (!response.ok) return;

      const data = await response.json();
      const products = (data.resources && data.resources.results && data.resources.results.products) || [];

      if (!products.length) return;

      const row = container.querySelector('.product-color-swatches__row');
      if (!row) return;

      const placeholder = row.querySelector('.product-color-swatches__row--js-loading');
      if (placeholder) placeholder.remove();

      products.forEach(function (product) {
        const isActive = String(product.id) === String(currentProductId);
        row.insertAdjacentHTML('beforeend', buildSwatchHTML(product, isActive));
      });

      attachHoverHandlers(container);
    } catch (e) {
      console.warn('[color-swatches] fetch failed:', e);
    }
  }

  /* ── Hover label ──────────────────────────────────────────── */

  function attachHoverHandlers(container) {
    const label   = container.querySelector('[data-current-color-name]');
    const swatches = container.querySelectorAll('.color-swatch');
    const original = label ? label.textContent : '';

    swatches.forEach(function (swatch) {
      const name = swatch.getAttribute('data-color-name') || '';

      swatch.addEventListener('mouseenter', function () {
        if (label) label.textContent = name;
      });

      swatch.addEventListener('focus', function () {
        if (label) label.textContent = name;
      });

      swatch.addEventListener('mouseleave', function () {
        if (label) label.textContent = original;
      });

      swatch.addEventListener('blur', function () {
        if (label) label.textContent = original;
      });
    });
  }

  /* ── Init ─────────────────────────────────────────────────── */

  function init() {
    document.querySelectorAll('[data-color-swatches]').forEach(function (container) {
      const groupTag  = container.getAttribute('data-group-tag')  || '';
      const currentId = container.getAttribute('data-current-id') || '';

      if (groupTag) {
        fetchProductsByTag(groupTag, currentId, container);
      }

      attachHoverHandlers(container);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
