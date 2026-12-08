/**
 * Rule-based automatic expense categorization engine for PaisaIQ.
 * Priority order:
 * 1. Learned user merchant preferences (highest priority)
 * 2. Configurable keyword rules
 * 3. Direct category name mention
 * 4. Low-confidence fallback ('others') requiring user confirmation
 */

export function normalizeText(text) {
  if (typeof text !== 'string') return '';
  return text.trim().toLowerCase().replace(/\s+/g, ' ');
}

/**
 * Escapes special regex characters in a keyword so it can be matched safely.
 */
function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Checks whether `term` appears as a whole word/phrase inside `haystack`.
 */
function matchesWholeTerm(haystack, term) {
  if (!haystack || !term) return false;
  const pattern = new RegExp(`(^|[^a-z0-9])${escapeRegExp(term)}($|[^a-z0-9])`, 'i');
  return pattern.test(haystack);
}

/**
 * Suggests a category for an expense based on learned merchant preferences and keyword rules.
 *
 * @returns {{
 *   categoryId: string,
 *   confidence: 'high' | 'medium' | 'low',
 *   reason: 'learned-merchant' | 'keyword-rule' | 'category-name' | 'no-match',
 *   matchedTerm: string | null,
 *   needsConfirmation: boolean
 * }}
 */
export function suggestCategory({
  description = '',
  merchant = '',
  keywordRules = [],
  merchantPreferences = {},
  categories = [],
}) {
  const normDesc = normalizeText(description);
  const normMerchant = normalizeText(merchant);
  const combined = `${normMerchant} ${normDesc}`.trim();

  if (!combined) {
    return {
      categoryId: 'others',
      confidence: 'low',
      reason: 'no-match',
      matchedTerm: null,
      needsConfirmation: true,
    };
  }

  const validCategoryIds = new Set(categories.map((c) => c.id));

  // 1. Check learned merchant preferences (exact merchant match first, then in description)
  if (normMerchant && merchantPreferences[normMerchant]) {
    const prefCat = merchantPreferences[normMerchant];
    if (validCategoryIds.size === 0 || validCategoryIds.has(prefCat)) {
      return {
        categoryId: prefCat,
        confidence: 'high',
        reason: 'learned-merchant',
        matchedTerm: normMerchant,
        needsConfirmation: false,
      };
    }
  }

  // Sort learned keys longest-first so "amazon prime" matches before "amazon"
  const sortedLearnedEntries = Object.entries(merchantPreferences).sort(
    ([a], [b]) => b.length - a.length
  );

  for (const [learnedKey, prefCat] of sortedLearnedEntries) {
    const normKey = normalizeText(learnedKey);
    if (!normKey) continue;
    if (validCategoryIds.size > 0 && !validCategoryIds.has(prefCat)) continue;

    if (matchesWholeTerm(combined, normKey)) {
      return {
        categoryId: prefCat,
        confidence: 'high',
        reason: 'learned-merchant',
        matchedTerm: normKey,
        needsConfirmation: false,
      };
    }
  }

  // 2. Check configurable keyword rules (longest keyword first)
  const sortedRules = [...keywordRules].sort(
    (a, b) => (b.keyword || '').length - (a.keyword || '').length
  );

  for (const rule of sortedRules) {
    const normKeyword = normalizeText(rule.keyword);
    if (!normKeyword) continue;
    if (validCategoryIds.size > 0 && !validCategoryIds.has(rule.categoryId)) continue;

    if (matchesWholeTerm(combined, normKeyword)) {
      return {
        categoryId: rule.categoryId,
        confidence: 'high',
        reason: 'keyword-rule',
        matchedTerm: normKeyword,
        needsConfirmation: false,
      };
    }
  }

  // Substring match fallback (medium confidence, e.g., "swiggyinstamart")
  for (const rule of sortedRules) {
    const normKeyword = normalizeText(rule.keyword);
    if (!normKeyword || normKeyword.length < 4) continue;
    if (validCategoryIds.size > 0 && !validCategoryIds.has(rule.categoryId)) continue;

    if (combined.includes(normKeyword)) {
      return {
        categoryId: rule.categoryId,
        confidence: 'medium',
        reason: 'keyword-rule',
        matchedTerm: normKeyword,
        needsConfirmation: false,
      };
    }
  }

  // 3. Direct category name match (medium confidence)
  for (const cat of categories) {
    const normCat = normalizeText(cat.name);
    if (normCat && normCat !== 'others' && matchesWholeTerm(combined, normCat)) {
      return {
        categoryId: cat.id,
        confidence: 'medium',
        reason: 'category-name',
        matchedTerm: normCat,
        needsConfirmation: false,
      };
    }
  }

  // 4. Low confidence fallback: request confirmation instead of silently guessing
  return {
    categoryId: 'others',
    confidence: 'low',
    reason: 'no-match',
    matchedTerm: null,
    needsConfirmation: true,
  };
}

/**
 * Derives a clean normalized merchant key to save when a user corrects/confirms a category.
 * Prefers the explicit merchant input; otherwise derives a concise key from description.
 */
export function deriveMerchantKeyForLearning(description = '', merchant = '') {
  const normMerchant = normalizeText(merchant);
  if (normMerchant.length >= 2) {
    return normMerchant;
  }

  const normDesc = normalizeText(description).replace(/[^a-z0-9' ]/g, ' ').replace(/\s+/g, ' ').trim();
  if (normDesc.length < 3) return '';

  // Keep up to the first 2 words as the merchant/phrase signature (e.g. "blue tokai coffee" -> "blue tokai")
  const words = normDesc.split(' ').filter(Boolean);
  if (words.length === 0) return '';
  return words.slice(0, Math.min(2, words.length)).join(' ');
}
