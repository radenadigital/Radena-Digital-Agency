import { useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  ArrowRight,
  Bookmark,
  Check,
  ChevronLeft,
  ChevronRight,
  CloudUpload,
  Copy,
  ExternalLink,
  FolderArchive,
  Lock,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import { isSafeExternalHttpsUrl } from '../../lib/formatters';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';

interface AsetDigitalPlusItem {
  id: string;
  subCategory: string;
  title: string;
  description: string;
  accessUrl: string;
  source: string;
}

interface AsetDigitalPlusPayload {
  subCategories: string[];
  total: number;
  items: AsetDigitalPlusItem[];
}

interface AsetDigitalPlusOverride {
  id: string;
  action: 'upsert' | 'delete';
  subCategory: string;
  title: string;
  description: string;
  accessUrl: string;
  source: string;
  authorId: string;
}

interface MergedAsetItem extends AsetDigitalPlusItem {
  origin: 'base' | 'custom' | 'edited';
}

interface AsetFormState {
  title: string;
  subCategory: string;
  customSubCategory: string;
  source: string;
  accessUrl: string;
  description: string;
}

interface AsetDigitalPlusPanelProps {
  user: User;
  isAdmin: boolean;
  hasPaidOrder: boolean;
  hasCourseAccess?: boolean;
  onOpenCatalog: () => void;
}

const PAGE_SIZE = 24;
const CUSTOM_SUBCAT_OPTION = '__custom__';
const SOURCE_SUGGESTIONS = [
  'Google Drive',
  'Canva',
  'Notion',
  'Website',
  'YouTube',
  'PDF / eBook',
  'Spreadsheet',
  'AI Toolkit',
] as const;

const EMPTY_FORM: AsetFormState = {
  title: '',
  subCategory: '',
  customSubCategory: '',
  source: 'Google Drive',
  accessUrl: '',
  description: '',
};

function generateCustomAssetId(): string {
  const ts = Date.now().toString(36);
  const rand = Math.random().toString(36).slice(2, 6);
  return `adp-c-${ts}-${rand}`;
}

const CATALOG_CHUNK_COLLECTION = 'asetDigitalPlusCatalog';
const MAX_CHUNK_JSON_CHARS = 360_000;
const baseCatalogMemoryCache = new Map<string, { payload: AsetDigitalPlusPayload; source: 'server' | 'cloud' }>();

function chunkAsetItems(items: AsetDigitalPlusItem[]): string[] {
  const chunks: string[] = [];
  let current: AsetDigitalPlusItem[] = [];
  let currentLen = 2; // "[]"

  for (const item of items) {
    const serialized = JSON.stringify(item);
    const addedLen = serialized.length + (current.length > 0 ? 1 : 0);
    if (current.length > 0 && currentLen + addedLen > MAX_CHUNK_JSON_CHARS) {
      chunks.push(JSON.stringify(current));
      current = [item];
      currentLen = 2 + serialized.length;
    } else {
      current.push(item);
      currentLen += addedLen;
    }
  }
  if (current.length > 0) {
    chunks.push(JSON.stringify(current));
  }
  return chunks;
}

async function loadCatalogFromFirestore(): Promise<AsetDigitalPlusPayload | null> {
  const snap = await getDocs(query(collection(db, CATALOG_CHUNK_COLLECTION), limit(20)));
  if (snap.empty) {
    return null;
  }

  const rawDocs: Array<{
    index: number;
    subCategoriesJson: string;
    payloadJson: string;
  }> = [];

  snap.forEach((docSnap) => {
    const d = docSnap.data();
    if (typeof d.index === 'number' && typeof d.payloadJson === 'string') {
      rawDocs.push({
        index: d.index,
        subCategoriesJson: typeof d.subCategoriesJson === 'string' ? d.subCategoriesJson : '[]',
        payloadJson: d.payloadJson,
      });
    }
  });

  if (rawDocs.length === 0) {
    return null;
  }

  rawDocs.sort((a, b) => a.index - b.index);
  const subCategoriesRaw = JSON.parse(rawDocs[0].subCategoriesJson) as unknown;
  const subCategories = Array.isArray(subCategoriesRaw)
    ? subCategoriesRaw.filter((s): s is string => typeof s === 'string')
    : [];

  const items: AsetDigitalPlusItem[] = [];
  for (const docItem of rawDocs) {
    const parsed = JSON.parse(docItem.payloadJson) as unknown;
    if (Array.isArray(parsed)) {
      for (const entry of parsed) {
        if (entry && typeof entry === 'object' && isSafeExternalHttpsUrl(String((entry as AsetDigitalPlusItem).accessUrl || ''))) {
          items.push(entry as AsetDigitalPlusItem);
        }
      }
    }
  }

  return {
    subCategories,
    total: items.length,
    items,
  };
}

export function AsetDigitalPlusPanel({
  user,
  isAdmin,
  hasPaidOrder,
  hasCourseAccess = false,
  onOpenCatalog,
}: AsetDigitalPlusPanelProps) {
  const [baseData, setBaseData] = useState<AsetDigitalPlusPayload | null>(null);
  const [overrides, setOverrides] = useState<Record<string, AsetDigitalPlusOverride>>({});
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [overrideWarning, setOverrideWarning] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);

  const [subCategory, setSubCategory] = useState<string>('Semua');
  const [sourceFilter, setSourceFilter] = useState<string>('Semua');
  const [originFilter, setOriginFilter] = useState<'all' | 'custom' | 'edited'>('all');
  const [showFavoritesOnly, setShowFavoritesOnly] = useState(false);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const favStorageKey = `radena_fav_aset_${user.uid}`;
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(() => {
    try {
      const raw = localStorage.getItem(`radena_fav_aset_${user.uid}`);
      if (!raw) return new Set();
      const parsed = JSON.parse(raw) as unknown;
      return new Set(Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : []);
    } catch {
      return new Set();
    }
  });

  useEffect(() => {
    try {
      const raw = localStorage.getItem(favStorageKey);
      if (!raw) {
        setFavoriteIds(new Set());
        return;
      }
      const parsed = JSON.parse(raw) as unknown;
      setFavoriteIds(new Set(Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : []));
    } catch {
      setFavoriteIds(new Set());
    }
  }, [favStorageKey]);

  const toggleFavorite = (id: string) => {
    setFavoriteIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      try {
        localStorage.setItem(favStorageKey, JSON.stringify(Array.from(next)));
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
  };

  // CRUD Modal State (Admin only)
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MergedAsetItem | null>(null);
  const [form, setForm] = useState<AsetFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  // Delete confirmation & deleted-items recovery modal
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [deletedModalOpen, setDeletedModalOpen] = useState(false);

  const [serverDenied, setServerDenied] = useState(false);
  const [dataSource, setDataSource] = useState<'server' | 'cloud' | null>(null);
  const [syncingCloud, setSyncingCloud] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);

  const canAccessLinks = isAdmin || hasCourseAccess || hasPaidOrder;

  const showNotice = (msg: string) => {
    setNoticeMsg(msg);
    window.setTimeout(() => {
      setNoticeMsg((prev) => (prev === msg ? null : prev));
    }, 3500);
  };

  useEffect(() => {
    if (!canAccessLinks) {
      setBaseData(null);
      setDataSource(null);
      setOverrides({});
      setErrorMsg(null);
      setOverrideWarning(null);
      setServerDenied(false);
      setLoading(false);
      return;
    }

    let cancelled = false;

    const load = async () => {
      setLoading(true);
      setErrorMsg(null);
      setOverrideWarning(null);
      setServerDenied(false);
      try {
        let safeBase: AsetDigitalPlusPayload | null = null;
        let resolvedSource: 'server' | 'cloud' | null = null;

        const cached = reloadTick === 0 ? baseCatalogMemoryCache.get(user.uid) : undefined;
        if (cached) {
          safeBase = cached.payload;
          resolvedSource = cached.source;
        } else {
          // 1. Primary: Express API endpoint (zero Firestore read cost on server-hosted deploys)
          let shouldFallbackToCloud = false;
          try {
            const token = await user.getIdToken();
            const resp = await fetch('/api/member/aset-digital-plus', {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${token}`,
              },
            });
            if (resp.status === 403) {
              if (!cancelled) {
                setServerDenied(true);
                setBaseData(null);
                setDataSource(null);
                setOverrides({});
              }
              return;
            }
            const contentType = resp.headers.get('content-type') || '';
            if (resp.ok && contentType.includes('application/json')) {
              const json = (await resp.json()) as AsetDigitalPlusPayload;
              if (Array.isArray(json.items) && Array.isArray(json.subCategories)) {
                safeBase = {
                  ...json,
                  items: json.items.filter((it) => isSafeExternalHttpsUrl(it.accessUrl)),
                };
                resolvedSource = 'server';
              } else {
                shouldFallbackToCloud = true;
              }
            } else {
              // Static hosting (e.g. Netlify) returns 400/404/405/HTML for POST /api/*
              shouldFallbackToCloud = true;
            }
          } catch {
            shouldFallbackToCloud = true;
          }

          // 2. Secure Fallback: Protected Firestore collection (gated by isAdmin() || hasCourseAccess())
          if (!safeBase && shouldFallbackToCloud) {
            try {
              const cloudPayload = await loadCatalogFromFirestore();
              if (cloudPayload) {
                safeBase = cloudPayload;
                resolvedSource = 'cloud';
              } else {
                throw new Error(
                  isAdmin
                    ? 'Katalog Aset Digital Plus belum disinkronkan ke cloud database untuk domain ini. Buka Dashboard dari server utama lalu tekan tombol "Sinkronkan ke Cloud" sekali saja.'
                    : 'Katalog Aset Digital Plus sedang disiapkan untuk domain ini. Silakan coba lagi beberapa saat atau hubungi Admin.'
                );
              }
            } catch (cloudErr) {
              const msg = cloudErr instanceof Error ? cloudErr.message : '';
              if (msg.includes('Missing or insufficient permissions')) {
                if (!cancelled) {
                  setServerDenied(true);
                  setBaseData(null);
                  setDataSource(null);
                  setOverrides({});
                }
                return;
              }
              throw new Error(msg || 'Gagal memuat katalog Aset Digital Plus.');
            }
          }

          if (safeBase && resolvedSource) {
            baseCatalogMemoryCache.set(user.uid, { payload: safeBase, source: resolvedSource });
          }
        }

        if (!safeBase) {
          throw new Error('Gagal memuat katalog Aset Digital Plus.');
        }

        let nextOverrides: Record<string, AsetDigitalPlusOverride> = {};
        try {
          const snap = await getDocs(query(collection(db, 'asetDigitalPlus'), limit(500)));
          const map: Record<string, AsetDigitalPlusOverride> = {};
          snap.forEach((docSnap) => {
            const d = docSnap.data();
            if (d.action === 'upsert' || d.action === 'delete') {
              map[docSnap.id] = {
                id: docSnap.id,
                action: d.action,
                subCategory: String(d.subCategory || ''),
                title: String(d.title || ''),
                description: String(d.description || ''),
                accessUrl: String(d.accessUrl || ''),
                source: String(d.source || ''),
                authorId: String(d.authorId || ''),
              };
            }
          });
          nextOverrides = map;
        } catch (err) {
          console.warn('Aset Digital Plus overrides read skipped:', err);
          if (!cancelled) {
            setOverrideWarning('Perubahan kustom dari database belum dapat dimuat saat ini. Menampilkan katalog utama.');
          }
        }

        if (!cancelled) {
          setBaseData(safeBase);
          setDataSource(resolvedSource);
          setOverrides(nextOverrides);
        }
      } catch (err) {
        if (!cancelled) {
          setErrorMsg(
            err instanceof Error ? err.message : 'Gagal memuat katalog Aset Digital Plus.'
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [canAccessLinks, isAdmin, reloadTick, user]);

  const baseItemIds = useMemo(() => {
    const set = new Set<string>();
    baseData?.items.forEach((it) => set.add(it.id));
    return set;
  }, [baseData]);

  const { mergedItems, deletedBaseItems, allSubCategories, customCount, editedCount } = useMemo(() => {
    if (!baseData) {
      return {
        mergedItems: [] as MergedAsetItem[],
        deletedBaseItems: [] as AsetDigitalPlusItem[],
        allSubCategories: [] as string[],
        customCount: 0,
        editedCount: 0,
      };
    }

    const customItems: MergedAsetItem[] = [];
    const baseMerged: MergedAsetItem[] = [];
    const deleted: AsetDigitalPlusItem[] = [];
    let edited = 0;

    // 1. Custom items (in Firestore, not in base JSON)
    Object.values(overrides).forEach((ov) => {
      if (!baseItemIds.has(ov.id) && ov.action === 'upsert' && isSafeExternalHttpsUrl(ov.accessUrl)) {
        customItems.push({
          id: ov.id,
          subCategory: ov.subCategory,
          title: ov.title,
          description: ov.description,
          accessUrl: ov.accessUrl,
          source: ov.source,
          origin: 'custom',
        });
      }
    });
    customItems.sort((a, b) => b.id.localeCompare(a.id));

    // 2. Base items with overrides applied
    baseData.items.forEach((baseItem) => {
      const ov = overrides[baseItem.id];
      if (!ov) {
        baseMerged.push({ ...baseItem, origin: 'base' });
        return;
      }
      if (ov.action === 'delete') {
        deleted.push(baseItem);
        return;
      }
      if (ov.action === 'upsert' && isSafeExternalHttpsUrl(ov.accessUrl)) {
        edited += 1;
        baseMerged.push({
          id: baseItem.id,
          subCategory: ov.subCategory || baseItem.subCategory,
          title: ov.title || baseItem.title,
          description: ov.description || baseItem.description,
          accessUrl: ov.accessUrl,
          source: ov.source || baseItem.source,
          origin: 'edited',
        });
      } else {
        baseMerged.push({ ...baseItem, origin: 'base' });
      }
    });

    const merged = [...customItems, ...baseMerged];

    const subCatSet = new Set<string>(baseData.subCategories);
    merged.forEach((it) => {
      if (it.subCategory) subCatSet.add(it.subCategory);
    });

    return {
      mergedItems: merged,
      deletedBaseItems: deleted,
      allSubCategories: Array.from(subCatSet),
      customCount: customItems.length,
      editedCount: edited,
    };
  }, [baseData, baseItemIds, overrides]);

  const subCategoryCounts = useMemo(() => {
    const map: Record<string, number> = { Semua: mergedItems.length };
    allSubCategories.forEach((sc) => {
      map[sc] = 0;
    });
    mergedItems.forEach((it) => {
      map[it.subCategory] = (map[it.subCategory] || 0) + 1;
    });
    return map;
  }, [allSubCategories, mergedItems]);

  useEffect(() => {
    if (subCategory !== 'Semua' && !allSubCategories.includes(subCategory)) {
      setSubCategory('Semua');
    }
  }, [allSubCategories, subCategory]);

  const sourceOptions = useMemo(() => {
    const set = new Set<string>();
    mergedItems.forEach((it) => {
      if (subCategory === 'Semua' || it.subCategory === subCategory) {
        set.add(it.source);
      }
    });
    return ['Semua', ...Array.from(set).sort()];
  }, [mergedItems, subCategory]);

  useEffect(() => {
    if (!sourceOptions.includes(sourceFilter)) {
      setSourceFilter('Semua');
    }
  }, [sourceFilter, sourceOptions]);

  const savedFavoriteCount = useMemo(
    () => mergedItems.reduce((acc, it) => acc + (favoriteIds.has(it.id) ? 1 : 0), 0),
    [favoriteIds, mergedItems]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return mergedItems.filter((it) => {
      const matchSub = subCategory === 'Semua' || it.subCategory === subCategory;
      const matchSrc = sourceFilter === 'Semua' || it.source === sourceFilter;
      const matchOrigin = originFilter === 'all' || it.origin === originFilter;
      const matchFav = !showFavoritesOnly || favoriteIds.has(it.id);
      const matchQ =
        !q ||
        it.title.toLowerCase().includes(q) ||
        it.description.toLowerCase().includes(q) ||
        it.subCategory.toLowerCase().includes(q) ||
        it.source.toLowerCase().includes(q);
      return matchSub && matchSrc && matchOrigin && matchFav && matchQ;
    });
  }, [favoriteIds, mergedItems, originFilter, search, showFavoritesOnly, sourceFilter, subCategory]);

  useEffect(() => {
    setPage(1);
  }, [originFilter, search, showFavoritesOnly, sourceFilter, subCategory]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginated = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, page]);

  const handleCopy = async (id: string, url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(id);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === id ? null : prev));
      }, 2200);
    } catch {
      // Clipboard optional
    }
  };

  const openCreateModal = () => {
    setEditingItem(null);
    const defaultSub =
      subCategory !== 'Semua'
        ? subCategory
        : allSubCategories[0] || 'E-Course & Kelas Video';
    setForm({
      ...EMPTY_FORM,
      subCategory: defaultSub,
    });
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (item: MergedAsetItem) => {
    setEditingItem(item);
    const isKnownSub = allSubCategories.includes(item.subCategory);
    setForm({
      title: item.title,
      subCategory: isKnownSub ? item.subCategory : CUSTOM_SUBCAT_OPTION,
      customSubCategory: isKnownSub ? '' : item.subCategory,
      source: item.source,
      accessUrl: item.accessUrl,
      description: item.description,
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    setFormError('');

    const title = form.title.trim().slice(0, 160);
    const resolvedSub =
      form.subCategory === CUSTOM_SUBCAT_OPTION
        ? form.customSubCategory.trim().slice(0, 80)
        : form.subCategory.trim().slice(0, 80);
    const source = form.source.trim().slice(0, 60);
    const description = form.description.trim().slice(0, 600);
    const accessUrl = form.accessUrl.trim();

    if (title.length < 2) {
      setFormError('Judul aset minimal 2 karakter.');
      return;
    }
    if (resolvedSub.length < 2) {
      setFormError('Sub kategori minimal 2 karakter.');
      return;
    }
    if (source.length < 2) {
      setFormError('Sumber aset minimal 2 karakter.');
      return;
    }
    if (description.length < 4) {
      setFormError('Deskripsi aset minimal 4 karakter.');
      return;
    }
    if (!accessUrl || accessUrl.length > 500 || !accessUrl.startsWith('https://') || !isSafeExternalHttpsUrl(accessUrl)) {
      setFormError('Masukkan tautan akses yang valid (diawali dengan https://, maksimal 500 karakter).');
      return;
    }

    const targetId = editingItem ? editingItem.id : generateCustomAssetId();
    const existingOverride = overrides[targetId];
    const ref = doc(db, 'asetDigitalPlus', targetId);

    setSaving(true);
    try {
      if (existingOverride) {
        await updateDoc(ref, {
          action: 'upsert',
          subCategory: resolvedSub,
          title,
          description,
          accessUrl,
          source,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(ref, {
          action: 'upsert',
          subCategory: resolvedSub,
          title,
          description,
          accessUrl,
          source,
          authorId: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      setOverrides((prev) => ({
        ...prev,
        [targetId]: {
          id: targetId,
          action: 'upsert',
          subCategory: resolvedSub,
          title,
          description,
          accessUrl,
          source,
          authorId: existingOverride?.authorId || user.uid,
        },
      }));

      setModalOpen(false);
      showNotice(editingItem ? `Aset "${title}" berhasil diperbarui.` : `Aset baru "${title}" berhasil ditambahkan.`);
    } catch (err) {
      try {
        handleFirestoreError(err, existingOverride ? OperationType.UPDATE : OperationType.CREATE, `asetDigitalPlus/${targetId}`);
      } catch {
        setFormError('Gagal menyimpan perubahan ke database. Pastikan akun Anda adalah Admin terverifikasi dan aturan keamanan sudah diperbarui.');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item: MergedAsetItem) => {
    if (!isAdmin) return;
    setBusyId(item.id);
    const ref = doc(db, 'asetDigitalPlus', item.id);
    const isBase = baseItemIds.has(item.id);
    const existingOverride = overrides[item.id];

    try {
      if (!isBase) {
        await deleteDoc(ref);
        setOverrides((prev) => {
          const next = { ...prev };
          delete next[item.id];
          return next;
        });
        showNotice(`Aset kustom "${item.title}" dihapus.`);
      } else {
        if (existingOverride) {
          await updateDoc(ref, {
            action: 'delete',
            subCategory: '',
            title: '',
            description: '',
            accessUrl: '',
            source: '',
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(ref, {
            action: 'delete',
            subCategory: '',
            title: '',
            description: '',
            accessUrl: '',
            source: '',
            authorId: user.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        setOverrides((prev) => ({
          ...prev,
          [item.id]: {
            id: item.id,
            action: 'delete',
            subCategory: '',
            title: '',
            description: '',
            accessUrl: '',
            source: '',
            authorId: existingOverride?.authorId || user.uid,
          },
        }));
        showNotice(`Aset "${item.title}" disembunyikan dari katalog (bisa dipulihkan).`);
      }
      setConfirmDeleteId(null);
    } catch (err) {
      try {
        handleFirestoreError(err, isBase ? OperationType.WRITE : OperationType.DELETE, `asetDigitalPlus/${item.id}`);
      } catch {
        setOverrideWarning('Gagal menghapus aset. Pastikan akun Anda memiliki akses Admin terverifikasi.');
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleRestoreOverride = async (id: string, title: string, message: string) => {
    if (!isAdmin) return;
    setBusyId(id);
    try {
      await deleteDoc(doc(db, 'asetDigitalPlus', id));
      setOverrides((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
      if (editingItem?.id === id) {
        setModalOpen(false);
      }
      showNotice(message || `"${title}" berhasil dipulihkan.`);
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.DELETE, `asetDigitalPlus/${id}`);
      } catch {
        setOverrideWarning('Gagal memulihkan aset dari database.');
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleSyncCatalogToCloud = async () => {
    if (!isAdmin || !baseData || syncingCloud) return;
    setSyncingCloud(true);
    setOverrideWarning(null);
    try {
      const jsonChunks = chunkAsetItems(baseData.items);
      if (jsonChunks.length > 20) {
        throw new Error('Jumlah potongan katalog melebihi batas maksimum (20 dokumen).');
      }
      const subCategoriesJson = JSON.stringify(baseData.subCategories).slice(0, 5000);

      for (let i = 0; i < jsonChunks.length; i += 1) {
        const chunkRef = doc(db, CATALOG_CHUNK_COLLECTION, `chunk-${i}`);
        const existingSnap = await getDoc(chunkRef);
        if (existingSnap.exists()) {
          await updateDoc(chunkRef, {
            index: i,
            totalChunks: jsonChunks.length,
            totalItems: baseData.items.length,
            subCategoriesJson,
            payloadJson: jsonChunks[i],
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(chunkRef, {
            index: i,
            totalChunks: jsonChunks.length,
            totalItems: baseData.items.length,
            subCategoriesJson,
            payloadJson: jsonChunks[i],
            authorId: user.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      }

      // Clean up any stale chunks if catalog shrank
      const allSnap = await getDocs(query(collection(db, CATALOG_CHUNK_COLLECTION), limit(20)));
      const validIds = new Set(jsonChunks.map((_, idx) => `chunk-${idx}`));
      for (const d of allSnap.docs) {
        if (!validIds.has(d.id)) {
          await deleteDoc(doc(db, CATALOG_CHUNK_COLLECTION, d.id));
        }
      }

      showNotice(
        `Berhasil menyinkronkan ${baseData.items.length.toLocaleString('id-ID')} item (${jsonChunks.length} bagian) ke Cloud. Domain custom seperti mesindigital.web.id kini dapat memuat katalog secara aman.`
      );
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.WRITE, CATALOG_CHUNK_COLLECTION);
      } catch {
        setOverrideWarning('Gagal menyinkronkan katalog ke Cloud Database. Pastikan aturan Firestore sudah terbaru.');
      }
    } finally {
      setSyncingCloud(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#0F172A]">
            Aset Digital Plus
          </h2>
          <p className="text-sm text-[#64748B] mt-1 max-w-2xl">
            Koleksi lengkap e-Course, Audio Series Bisnis, bundle eBook, template bisnis &amp; spreadsheet, desain/slide, video konten, template Islami &amp; kutipan Canva, serta toolkit web &amp; AI GPT.
            {isAdmin && ' Anda dapat menambah, mengedit, menghapus, dan memulihkan item secara langsung.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto shrink-0">
          {isAdmin && (
            <>
              {dataSource === 'server' && baseData && (
                <button
                  type="button"
                  disabled={syncingCloud}
                  onClick={handleSyncCatalogToCloud}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold border border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8] hover:bg-[#1D4ED8] hover:text-white disabled:opacity-60 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <CloudUpload className="w-3.5 h-3.5" />
                  {syncingCloud ? 'Menyinkronkan...' : 'Sinkronkan ke Cloud'}
                </button>
              )}
              {deletedBaseItems.length > 0 && (
                <button
                  type="button"
                  onClick={() => setDeletedModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold border border-[#CBD5E1] bg-white text-[#334155] hover:border-[#0F2242] hover:text-[#0F2242] transition-colors whitespace-nowrap cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Item Terhapus ({deletedBaseItems.length})
                </button>
              )}
              <button
                type="button"
                disabled={!baseData}
                onClick={openCreateModal}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold bg-[#B91C1C] text-white hover:bg-[#991B1B] disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Tambah Aset
              </button>
            </>
          )}
        </div>
      </div>

      {/* Notices */}
      {noticeMsg && (
        <div className="bg-[#F0FDF4] border border-[#86EFAC] px-4 py-3 text-xs font-medium text-[#166534] flex items-center justify-between gap-3">
          <span>{noticeMsg}</span>
          <button
            type="button"
            onClick={() => setNoticeMsg(null)}
            aria-label="Tutup pemberitahuan"
            className="text-[#166534] hover:text-[#14532D] cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {overrideWarning && (
        <div className="bg-[#FEFCE8] border border-[#FDE047] px-4 py-3 text-xs text-[#713F12] flex items-center justify-between gap-3">
          <span>{overrideWarning}</span>
          <button
            type="button"
            onClick={() => setOverrideWarning(null)}
            aria-label="Tutup peringatan"
            className="text-[#713F12] hover:text-[#422006] cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {canAccessLinks && !serverDenied && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
          <div className="bg-white border border-[#D9E1EC] p-3.5 sm:p-5">
            <p className="text-[11px] sm:text-xs text-[#64748B]">Total Aset Digital</p>
            <p className="font-mono text-xl sm:text-2xl font-semibold tabular-nums text-[#0F2242] mt-1">
              {baseData ? mergedItems.length.toLocaleString('id-ID') : '—'}
            </p>
            {isAdmin && baseData && (customCount > 0 || editedCount > 0) && (
              <p className="text-[11px] text-[#64748B] mt-1">
                {customCount} kustom · {editedCount} diedit
              </p>
            )}
          </div>
          <div className="bg-white border border-[#D9E1EC] p-3.5 sm:p-5">
            <p className="text-[11px] sm:text-xs text-[#64748B]">Sub Kategori</p>
            <p className="font-mono text-xl sm:text-2xl font-semibold tabular-nums text-[#1D4ED8] mt-1">
              {baseData ? allSubCategories.length : '—'}
            </p>
          </div>
          <div className="col-span-2 sm:col-span-1 bg-white border border-[#D9E1EC] p-3.5 sm:p-5">
            <p className="text-[11px] sm:text-xs text-[#64748B]">Status Akses</p>
            <p className="text-sm sm:text-base font-semibold mt-1.5 sm:mt-2 inline-flex items-center gap-1.5 text-[#15803D]">
              <Unlock className="w-4 h-4 shrink-0" />
              Terbuka
            </p>
          </div>
        </div>
      )}

      {/* Sub-category Tabs & Filters */}
      {baseData && (
        <div className="space-y-3">
          <div
            className="flex flex-wrap items-center gap-1.5"
            role="tablist"
            aria-label="Filter sub kategori Aset Digital Plus"
          >
            {(['Semua', ...allSubCategories] as const).map((sc) => {
              const active = subCategory === sc;
              return (
                <button
                  key={sc}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSubCategory(sc)}
                  className={`px-3 py-1.5 text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#0F2242] text-[#FACC15] border-[#0F2242]'
                      : 'bg-white text-[#334155] border-[#CBD5E1] hover:border-[#2563EB]'
                  }`}
                >
                  {sc}
                  <span
                    className={`ml-1.5 font-mono text-[11px] ${
                      active ? 'text-[#FDE047]' : 'text-[#64748B]'
                    }`}
                  >
                    ({subCategoryCounts[sc] ?? 0})
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <label htmlFor="adp-source" className="text-xs text-[#64748B] font-medium">
                Sumber:
              </label>
              <select
                id="adp-source"
                value={sourceFilter}
                onChange={(e) => setSourceFilter(e.target.value)}
                className="px-3 py-1.5 text-xs font-semibold bg-white border border-[#CBD5E1] text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
              >
                {sourceOptions.map((src) => (
                  <option key={src} value={src}>
                    {src}
                  </option>
                ))}
              </select>

              {isAdmin && (customCount > 0 || editedCount > 0) && (
                <select
                  aria-label="Filter status item"
                  value={originFilter}
                  onChange={(e) => setOriginFilter(e.target.value as 'all' | 'custom' | 'edited')}
                  className="px-3 py-1.5 text-xs font-semibold bg-white border border-[#CBD5E1] text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                >
                  <option value="all">Semua Item</option>
                  <option value="custom">Kustom ({customCount})</option>
                  <option value="edited">Diedit ({editedCount})</option>
                </select>
              )}

              <button
                type="button"
                onClick={() => setShowFavoritesOnly((prev) => !prev)}
                aria-pressed={showFavoritesOnly}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                  showFavoritesOnly
                    ? 'bg-[#0F2242] text-[#FACC15] border-[#0F2242]'
                    : 'bg-white text-[#334155] border-[#CBD5E1] hover:border-[#2563EB]'
                }`}
              >
                <Bookmark className={`w-3.5 h-3.5 ${showFavoritesOnly ? 'fill-[#FACC15] text-[#FACC15]' : ''}`} />
                Favorit Saya ({savedFavoriteCount})
              </button>

              <span className="text-xs text-[#64748B] ml-1">
                <strong className="font-mono text-[#0F2242]">{filtered.length}</strong> item
              </span>
            </div>

            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari e-course, template, atau bundle..."
                className="w-full pl-9 pr-8 py-1.5 text-sm bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label="Hapus pencarian"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#0F172A] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Body */}
      {!canAccessLinks || serverDenied ? (
        <div className="bg-[#0F2242] text-white border border-[#2563EB]/40 overflow-hidden">
          <div className="triad-rule w-full" aria-hidden="true" />
          <div className="p-8 sm:p-12 text-center max-w-2xl mx-auto space-y-5">
            <div className="w-14 h-14 mx-auto bg-[#FACC15]/15 border border-[#FACC15]/60 flex items-center justify-center">
              <Lock className="w-6 h-6 text-[#FACC15]" />
            </div>
            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#FACC15]">Khusus Pembeli Terverifikasi</p>
              <h3 className="font-serif text-2xl sm:text-3xl font-semibold text-white">
                Daftar Aset Digital Plus Terkunci
              </h3>
              <p className="text-sm text-[#CBD5E1] leading-relaxed">
                Demi melindungi hak pembeli, daftar lengkap beserta tautan akses <strong>Aset Digital Plus</strong> disembunyikan hingga akun Anda memiliki minimal <strong>1 pesanan berstatus Dibayar atau Selesai</strong>.
              </p>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 text-left text-xs">
              <div className="bg-[#0A1628]/60 border border-[#2563EB]/30 p-3 text-[#E2E8F0]">
                E-Course &amp; Audio Bisnis
              </div>
              <div className="bg-[#0A1628]/60 border border-[#2563EB]/30 p-3 text-[#E2E8F0]">
                Bundle eBook &amp; Panduan
              </div>
              <div className="bg-[#0A1628]/60 border border-[#2563EB]/30 p-3 text-[#E2E8F0]">
                Template &amp; Video Konten
              </div>
              <div className="bg-[#0A1628]/60 border border-[#2563EB]/30 p-3 text-[#E2E8F0]">
                Toolkit Web &amp; AI GPT
              </div>
            </div>
            <div className="pt-2">
              <button
                type="button"
                onClick={onOpenCatalog}
                className="inline-flex items-center gap-2 px-6 py-3 text-xs font-bold bg-[#FACC15] text-[#0A1628] hover:bg-[#FDE047] transition-colors cursor-pointer"
              >
                Pilih Produk untuk Buka Akses
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      ) : loading ? (
        <div className="bg-white border border-[#D9E1EC] py-16 text-center text-sm text-[#64748B]">
          Memuat katalog Aset Digital Plus...
        </div>
      ) : errorMsg ? (
        <div className="bg-[#FEF2F2] border border-[#FECACA] py-12 px-6 text-center space-y-4">
          <p className="font-serif text-lg text-[#991B1B] max-w-xl mx-auto leading-relaxed">{errorMsg}</p>
          <button
            type="button"
            onClick={() => setReloadTick((prev) => prev + 1)}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold border border-[#991B1B] text-[#991B1B] bg-white hover:bg-[#991B1B] hover:text-white transition-colors cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Coba Muat Ulang
          </button>
        </div>
      ) : paginated.length === 0 ? (
        <div className="bg-white border border-[#D9E1EC] py-16 px-6 text-center space-y-3">
          {showFavoritesOnly ? (
            <Bookmark className="w-7 h-7 text-[#94A3B8] mx-auto" />
          ) : (
            <FolderArchive className="w-7 h-7 text-[#94A3B8] mx-auto" />
          )}
          <p className="font-serif text-xl text-[#0F2242]">
            {showFavoritesOnly ? 'Belum ada aset favorit' : 'Aset tidak ditemukan'}
          </p>
          <p className="text-sm text-[#64748B]">
            {showFavoritesOnly
              ? 'Klik ikon simpan (bookmark) pada kartu aset agar cepat ditemukan kembali di sini.'
              : 'Coba ubah sub kategori, filter sumber, atau kata kunci pencarian.'}
          </p>
          {showFavoritesOnly && (
            <button
              type="button"
              onClick={() => setShowFavoritesOnly(false)}
              className="inline-flex items-center px-4 py-2 text-xs font-semibold border border-[#1D4ED8] text-[#1D4ED8] bg-white hover:bg-[#1D4ED8] hover:text-white transition-colors cursor-pointer"
            >
              Tampilkan Semua Aset
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {paginated.map((item) => {
              const copied = copiedId === item.id;
              const isFav = favoriteIds.has(item.id);
              const isConfirmingDelete = confirmDeleteId === item.id;
              const isBusy = busyId === item.id;

              return (
                <article
                  key={item.id}
                  className="bg-white border border-[#D9E1EC] flex flex-col justify-between overflow-hidden hover:border-[#2563EB] transition-colors"
                >
                  <div className="p-5 space-y-2">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-semibold text-[#1D4ED8] truncate">
                        {item.subCategory}
                      </span>
                      <span className="font-mono text-[#64748B] shrink-0">
                        {isAdmin && item.origin === 'custom'
                          ? `Kustom · ${item.source}`
                          : isAdmin && item.origin === 'edited'
                            ? `Diedit · ${item.source}`
                            : item.source}
                      </span>
                    </div>
                    <h3 className="font-serif text-lg font-semibold text-[#0F172A] leading-snug">
                      {item.title}
                    </h3>
                    <p className="text-xs text-[#334155] leading-relaxed line-clamp-3">
                      {item.description}
                    </p>
                  </div>

                  <div className="px-5 py-3.5 bg-[#F6F8FB] border-t border-[#EEF2F7] space-y-2.5">
                    {canAccessLinks ? (
                      <div className="flex items-center gap-2">
                        <a
                          href={item.accessUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#B91C1C] text-white hover:bg-[#991B1B] transition-colors whitespace-nowrap"
                        >
                          <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                          Buka Aset
                        </a>
                        <button
                          type="button"
                          onClick={() => void handleCopy(item.id, item.accessUrl)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border border-[#CBD5E1] bg-white text-[#0F2242] hover:bg-[#EEF2F7] transition-colors cursor-pointer whitespace-nowrap"
                        >
                          {copied ? (
                            <Check className="w-3.5 h-3.5 text-[#15803D]" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          {copied ? 'Tersalin' : 'Salin'}
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleFavorite(item.id)}
                          aria-pressed={isFav}
                          aria-label={isFav ? `Hapus ${item.title} dari favorit` : `Simpan ${item.title} ke favorit`}
                          title={isFav ? 'Hapus dari favorit' : 'Simpan ke favorit'}
                          className={`inline-flex items-center justify-center w-9 h-[34px] border transition-colors cursor-pointer shrink-0 ${
                            isFav
                              ? 'bg-[#0F2242] border-[#0F2242] text-[#FACC15]'
                              : 'bg-white border-[#CBD5E1] text-[#475569] hover:border-[#2563EB] hover:text-[#1D4ED8]'
                          }`}
                        >
                          <Bookmark className={`w-3.5 h-3.5 ${isFav ? 'fill-[#FACC15]' : ''}`} />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={onOpenCatalog}
                        className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold border border-[#A16207] text-[#A16207] bg-[#FEFCE8] hover:bg-[#FEF08A] transition-colors cursor-pointer"
                      >
                        <Lock className="w-3.5 h-3.5 shrink-0" />
                        Terkunci · Khusus Pembeli
                      </button>
                    )}

                    {isAdmin && (
                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E2E8F0]">
                        {isConfirmingDelete ? (
                          <div className="flex items-center justify-between gap-2 w-full">
                            <span className="text-[11px] font-medium text-[#991B1B]">
                              {item.origin === 'custom' ? 'Hapus permanen?' : 'Sembunyikan item?'}
                            </span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2.5 py-1 text-[11px] font-semibold border border-[#CBD5E1] bg-white text-[#334155] hover:bg-[#EEF2F7] cursor-pointer"
                              >
                                Batal
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleDelete(item)}
                                className="px-2.5 py-1 text-[11px] font-semibold bg-[#B91C1C] text-white hover:bg-[#991B1B] disabled:opacity-50 cursor-pointer"
                              >
                                {isBusy ? 'Menghapus...' : 'Ya, Hapus'}
                              </button>
                            </div>
                          </div>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => openEditModal(item)}
                              className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#1D4ED8] hover:text-[#0F2242] transition-colors cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(item.id)}
                              className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#B91C1C] hover:text-[#7F1D1D] transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Hapus
                            </button>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2 border-t border-[#D9E1EC]">
              <p className="text-xs text-[#64748B]">
                Halaman <strong className="text-[#0F2242] font-mono">{page}</strong> dari{' '}
                <strong className="text-[#0F2242] font-mono">{totalPages}</strong> (
                <span className="font-mono">{filtered.length.toLocaleString('id-ID')}</span> aset)
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold border border-[#CBD5E1] bg-white text-[#334155] hover:border-[#1D4ED8] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  Sebelumnya
                </button>
                <label htmlFor="adp-page-jump" className="sr-only">
                  Lompat ke halaman
                </label>
                <input
                  id="adp-page-jump"
                  type="number"
                  min={1}
                  max={totalPages}
                  value={page}
                  onChange={(e) => {
                    const next = Number(e.target.value);
                    if (Number.isFinite(next) && next >= 1) {
                      setPage(Math.min(totalPages, Math.floor(next)));
                    }
                  }}
                  className="w-16 px-2 py-1.5 text-xs font-mono text-center bg-white border border-[#CBD5E1] text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                />
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold border border-[#CBD5E1] bg-white text-[#334155] hover:border-[#1D4ED8] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  Berikutnya
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Create / Edit Modal (Admin only) */}
      {isAdmin && modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#0A1628]/70 flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="adp-modal-title"
        >
          <div className="bg-white border border-[#2563EB]/40 w-full max-w-xl shadow-2xl overflow-hidden my-8">
            <div className="triad-rule w-full" aria-hidden="true" />
            <div className="px-6 py-4 bg-[#0F2242] text-white flex items-center justify-between gap-4">
              <h3 id="adp-modal-title" className="font-serif text-xl font-semibold">
                {editingItem ? 'Edit Aset Digital Plus' : 'Tambah Aset Digital Plus'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Tutup modal"
                className="text-[#CBD5E1] hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSave(e)} className="p-6 space-y-4">
              {formError && (
                <div className="bg-[#FEF2F2] border border-[#FECACA] px-3.5 py-2.5 text-xs text-[#991B1B]">
                  {formError}
                </div>
              )}

              <div className="space-y-1.5">
                <label htmlFor="adp-title" className="block text-xs font-semibold text-[#0F172A]">
                  Judul Aset *
                </label>
                <input
                  id="adp-title"
                  type="text"
                  required
                  maxLength={160}
                  value={form.title}
                  onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
                  placeholder="Contoh: Bundle 100 Template Konten UMKM"
                  className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="adp-subcat" className="block text-xs font-semibold text-[#0F172A]">
                    Sub Kategori *
                  </label>
                  <select
                    id="adp-subcat"
                    value={form.subCategory}
                    onChange={(e) => setForm((prev) => ({ ...prev, subCategory: e.target.value }))}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                  >
                    {allSubCategories.map((sc) => (
                      <option key={sc} value={sc}>
                        {sc}
                      </option>
                    ))}
                    <option value={CUSTOM_SUBCAT_OPTION}>+ Sub Kategori Baru...</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="adp-source-input" className="block text-xs font-semibold text-[#0F172A]">
                    Sumber *
                  </label>
                  <input
                    id="adp-source-input"
                    type="text"
                    required
                    maxLength={60}
                    list="adp-source-list"
                    value={form.source}
                    onChange={(e) => setForm((prev) => ({ ...prev, source: e.target.value }))}
                    placeholder="Google Drive / Canva / Notion"
                    className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                  />
                  <datalist id="adp-source-list">
                    {SOURCE_SUGGESTIONS.map((s) => (
                      <option key={s} value={s} />
                    ))}
                  </datalist>
                </div>
              </div>

              {form.subCategory === CUSTOM_SUBCAT_OPTION && (
                <div className="space-y-1.5">
                  <label htmlFor="adp-custom-subcat" className="block text-xs font-semibold text-[#0F172A]">
                    Nama Sub Kategori Baru *
                  </label>
                  <input
                    id="adp-custom-subcat"
                    type="text"
                    required
                    maxLength={80}
                    value={form.customSubCategory}
                    onChange={(e) => setForm((prev) => ({ ...prev, customSubCategory: e.target.value }))}
                    placeholder="Contoh: Asset 3D & Ilustrasi"
                    className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                  />
                </div>
              )}

              <div className="space-y-1.5">
                <label htmlFor="adp-url" className="block text-xs font-semibold text-[#0F172A]">
                  Tautan Akses (HTTPS) *
                </label>
                <input
                  id="adp-url"
                  type="url"
                  required
                  maxLength={500}
                  value={form.accessUrl}
                  onChange={(e) => setForm((prev) => ({ ...prev, accessUrl: e.target.value }))}
                  placeholder="https://drive.google.com/..."
                  className="w-full px-3 py-2 text-sm font-mono bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="adp-desc" className="block text-xs font-semibold text-[#0F172A]">
                  Deskripsi Singkat *
                </label>
                <textarea
                  id="adp-desc"
                  rows={3}
                  required
                  maxLength={600}
                  value={form.description}
                  onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
                  placeholder="Jelaskan isi atau manfaat aset ini bagi pembeli..."
                  className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none resize-y"
                />
                <p className="text-[11px] text-[#64748B] text-right font-mono">
                  {form.description.length}/600
                </p>
              </div>

              <div className="pt-3 border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3">
                <div>
                  {editingItem && editingItem.origin === 'edited' && (
                    <button
                      type="button"
                      disabled={busyId === editingItem.id || saving}
                      onClick={() =>
                        void handleRestoreOverride(
                          editingItem.id,
                          editingItem.title,
                          `Aset "${editingItem.title}" dikembalikan ke data katalog asli.`
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border border-[#CBD5E1] text-[#334155] hover:border-[#0F2242] hover:text-[#0F2242] disabled:opacity-50 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Reset ke Asli
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2.5 ml-auto">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="px-4 py-2 text-xs font-semibold border border-[#CBD5E1] bg-white text-[#334155] hover:bg-[#EEF2F7] cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-5 py-2 text-xs font-bold bg-[#B91C1C] text-white hover:bg-[#991B1B] disabled:opacity-50 cursor-pointer"
                  >
                    {saving ? 'Menyimpan...' : editingItem ? 'Simpan Perubahan' : 'Tambahkan Aset'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Deleted Base Items Recovery Modal (Admin only) */}
      {isAdmin && deletedModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#0A1628]/70 flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="adp-deleted-title"
        >
          <div className="bg-white border border-[#2563EB]/40 w-full max-w-xl shadow-2xl overflow-hidden my-8">
            <div className="triad-rule w-full" aria-hidden="true" />
            <div className="px-6 py-4 bg-[#0F2242] text-white flex items-center justify-between gap-4">
              <h3 id="adp-deleted-title" className="font-serif text-xl font-semibold">
                Item Katalog Terhapus ({deletedBaseItems.length})
              </h3>
              <button
                type="button"
                onClick={() => setDeletedModalOpen(false)}
                aria-label="Tutup modal item terhapus"
                className="text-[#CBD5E1] hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 max-h-[60vh] overflow-y-auto space-y-3">
              {deletedBaseItems.length === 0 ? (
                <p className="text-sm text-[#64748B] text-center py-6">
                  Tidak ada item katalog utama yang sedang disembunyikan.
                </p>
              ) : (
                deletedBaseItems.map((item) => (
                  <div
                    key={item.id}
                    className="border border-[#D9E1EC] p-4 flex items-center justify-between gap-4"
                  >
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold text-[#1D4ED8] truncate">
                        {item.subCategory} · <span className="font-mono text-[#64748B]">{item.source}</span>
                      </p>
                      <p className="text-sm font-semibold text-[#0F172A] truncate mt-0.5">
                        {item.title}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={busyId === item.id}
                      onClick={() =>
                        void handleRestoreOverride(
                          item.id,
                          item.title,
                          `Aset "${item.title}" berhasil dipulihkan ke katalog.`
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#0F2242] text-[#FACC15] hover:bg-[#1D4ED8] hover:text-white disabled:opacity-50 shrink-0 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Pulihkan
                    </button>
                  </div>
                ))
              )}
            </div>

            <div className="px-6 py-3.5 bg-[#F6F8FB] border-t border-[#E2E8F0] flex justify-end">
              <button
                type="button"
                onClick={() => setDeletedModalOpen(false)}
                className="px-4 py-2 text-xs font-semibold border border-[#CBD5E1] bg-white text-[#334155] hover:bg-[#EEF2F7] cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
