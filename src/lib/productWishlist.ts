export const WISHLIST_EVENT = 'radena:wishlist-updated';

function getStorageKey(userId?: string): string {
  return `radena_wishlist_${userId || 'guest'}`;
}

export function getWishlistProductIds(userId?: string): Set<string> {
  try {
    const raw = localStorage.getItem(getStorageKey(userId));
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return new Set(
      Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : []
    );
  } catch {
    return new Set();
  }
}

export function toggleWishlistProduct(userId: string | undefined, productId: string): Set<string> {
  const next = getWishlistProductIds(userId);
  if (next.has(productId)) {
    next.delete(productId);
  } else {
    next.add(productId);
  }
  try {
    localStorage.setItem(getStorageKey(userId), JSON.stringify([...next]));
    window.dispatchEvent(new CustomEvent(WISHLIST_EVENT));
  } catch {
    // Storage optional
  }
  return next;
}
