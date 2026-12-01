// Discount rule shape:
// { id, label, minQty, percent, scope: "all" | "category" | "product", scopeValue }
//   scope "all"      -> applies to any product
//   scope "category" -> scopeValue is a category name
//   scope "product"  -> scopeValue is a product id

const { readJSON } = require('./store');

function getDiscounts() {
  return readJSON('discounts', []);
}

// Given a product and the quantity of that product in the cart,
// find the best (highest percent) applicable rule.
function bestDiscountFor(product, qty, discounts) {
  const rules = (discounts || getDiscounts()).filter(r => {
    if (qty < r.minQty) return false;
    if (r.scope === 'all') return true;
    if (r.scope === 'category') return r.scopeValue === product.category;
    if (r.scope === 'product') return String(r.scopeValue) === String(product.id);
    return false;
  });
  if (!rules.length) return null;
  return rules.reduce((best, r) => (r.percent > best.percent ? r : best), rules[0]);
}

// priceField: "cash" or "vat"
function computeLineTotal(product, qty, priceField, discounts) {
  const unitPrice = Number(product[priceField] || 0);
  const rule = bestDiscountFor(product, qty, discounts);
  const percent = rule ? rule.percent : 0;
  const discountedUnit = Math.round(unitPrice * (1 - percent / 100));
  return {
    unitPrice,
    discountedUnit,
    percent,
    ruleLabel: rule ? rule.label : null,
    lineTotal: discountedUnit * qty,
  };
}

module.exports = { getDiscounts, bestDiscountFor, computeLineTotal };
