'use client';

import React, { useState, useMemo, useCallback } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  useGetCategoriesQuery,
  useReorderCategoriesMutation,
} from '@/lib/appState/api/categoriesApi';
import { buildCategoryTree, type CategoryTreeNode as CategoryNode } from '@/lib/categoryTree';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronRight,
  GripVertical,
  Loader2,
  RefreshCw,
  X,
} from 'lucide-react';
import { toast } from 'react-toastify';

interface DropLineProps {
  parentId: number | null;
  index: number;
  onMove: (id: number, parentId: number | null, index: number) => void;
  draggingId: number | null;
  disabled: boolean;
}

const DropLine = ({ parentId, index, onMove, draggingId, disabled }: DropLineProps) => {
  const [isOver, setIsOver] = useState(false);

  return (
    <div
      onDragOver={(e) => {
        if (!draggingId || disabled) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        setIsOver(true);
      }}
      onDragLeave={() => setIsOver(false)}
      onDrop={(e) => {
        if (!draggingId || disabled) return;
        e.preventDefault();
        setIsOver(false);
        onMove(draggingId, parentId, index);
      }}
      className={`relative z-10 -my-1 h-2.5 w-full rounded transition-all ${
        isOver && draggingId && !disabled
          ? 'scale-[1.01] bg-amber-500 shadow shadow-amber-500/50'
          : 'bg-transparent'
      }`}
    />
  );
};

interface NodeProps {
  node: CategoryNode;
  siblingIndex: number;
  siblingCount: number;
  draggingId: number | null;
  draggingPath: string | null;
  isReordering: boolean;
  collapsedIds: Set<number>;
  onToggleCollapse: (id: number) => void;
  onMove: (id: number, parentId: number | null, index: number) => void;
  onStepMove: (id: number, parentId: number | null, targetIndex: number) => void;
  setDraggingId: (id: number | null) => void;
  setDraggingPath: (path: string | null) => void;
  searchQuery: string;
}

const CategoryTreeNode = ({
  node,
  siblingIndex,
  siblingCount,
  draggingId,
  draggingPath,
  isReordering,
  collapsedIds,
  onToggleCollapse,
  onMove,
  onStepMove,
  setDraggingId,
  setDraggingPath,
  searchQuery,
}: NodeProps) => {
  const [isOverSelf, setIsOverSelf] = useState(false);
  const isFiltered = Boolean(searchQuery);
  const isMatch = isFiltered && node.name.toLowerCase().includes(searchQuery.toLowerCase());
  const isInteractiveDisabled = isFiltered || isReordering;

  const handleDragStart = (e: React.DragEvent) => {
    if (isInteractiveDisabled) return;
    e.dataTransfer.setData('text/plain', String(node.id));
    // Defer state updates to allow browser to initiate drag session cleanly
    setTimeout(() => {
      setDraggingId(node.id);
      setDraggingPath(node.path || null);
    }, 0);
  };

  const handleDragEnd = () => {
    setDraggingId(null);
    setDraggingPath(null);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    if (isInteractiveDisabled) return;
    if (draggingId && draggingId !== node.id && draggingPath) {
      // Prevent nesting inside itself or its descendants
      const isDescendant = (node.path || '').split('.').includes(String(draggingId));
      if (!isDescendant) {
        e.dataTransfer.dropEffect = 'move';
        setIsOverSelf(true);
      }
    }
  };

  const handleDragLeave = () => {
    setIsOverSelf(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsOverSelf(false);
    if (isInteractiveDisabled) return;
    if (draggingId && draggingId !== node.id) {
      const isDescendant = (node.path || '').split('.').includes(String(draggingId));
      if (!isDescendant) {
        onMove(draggingId, node.id, node.children.length);
      }
    }
  };

  const hasChildren = node.children.length > 0;
  const isCollapsed = collapsedIds.has(node.id);
  const showChildren = hasChildren && (isFiltered || !isCollapsed);

  return (
    <div className="flex w-full flex-col gap-1 font-sans">
      <div
        draggable={!isInteractiveDisabled}
        onDragStart={isInteractiveDisabled ? undefined : handleDragStart}
        onDragEnd={isInteractiveDisabled ? undefined : handleDragEnd}
        onDragOver={isInteractiveDisabled ? undefined : handleDragOver}
        onDragLeave={isInteractiveDisabled ? undefined : handleDragLeave}
        onDrop={isInteractiveDisabled ? undefined : handleDrop}
        className={`flex w-full flex-wrap items-center gap-2.5 rounded-xl border p-3 transition-all select-none sm:flex-nowrap sm:gap-3 sm:p-3.5 ${
          draggingId === node.id
            ? 'scale-[0.98] border-dashed border-neutral-200 bg-neutral-50 opacity-40'
            : isOverSelf
              ? 'scale-[1.01] border-2 border-dashed border-amber-400 bg-amber-50 shadow-md shadow-amber-100'
              : isMatch
                ? 'border-amber-400 bg-amber-50/70 shadow-sm ring-1 ring-amber-300'
                : isInteractiveDisabled
                  ? 'border-neutral-200 bg-white opacity-75'
                  : 'cursor-grab border-neutral-200 bg-white shadow-sm hover:border-neutral-300 hover:shadow-md active:cursor-grabbing'
        }`}
      >
        <GripVertical
          className={`h-4 w-4 shrink-0 ${
            isInteractiveDisabled ? 'text-neutral-300' : 'text-neutral-400'
          }`}
        />

        {hasChildren && !isFiltered ? (
          <button
            type="button"
            onClick={() => onToggleCollapse(node.id)}
            aria-expanded={!isCollapsed}
            aria-label={
              isCollapsed
                ? `Розгорнути підкатегорії «${node.name}»`
                : `Згорнути підкатегорії «${node.name}»`
            }
            className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-neutral-200 bg-neutral-50 text-neutral-600 transition-colors hover:bg-neutral-100 hover:text-neutral-900"
          >
            {isCollapsed ? <ChevronRight size={15} /> : <ChevronDown size={15} />}
          </button>
        ) : (
          <span className="w-7 shrink-0" aria-hidden />
        )}

        <div className="flex min-w-[140px] flex-1 flex-col">
          <span className="truncate text-sm font-bold text-neutral-800">{node.name}</span>
          {node.parentId && (
            <span className="mt-0.5 text-[10px] font-semibold tracking-wider text-neutral-400 uppercase">
              Підкатегорія
            </span>
          )}
        </div>

        <div className="ml-auto flex flex-wrap items-center gap-1.5 sm:shrink-0 sm:gap-2">
          {isMatch && (
            <span className="rounded-md border border-amber-200 bg-amber-100 px-2 py-0.5 text-[10px] font-bold tracking-wider text-amber-800 uppercase">
              Збіг
            </span>
          )}

          <span className="rounded-md border border-neutral-200 bg-neutral-50 px-2 py-0.5 text-[11px] font-semibold text-neutral-600 tabular-nums">
            {node.count} тов.
          </span>

          <span
            className={`rounded-md border px-2 py-0.5 text-[10px] font-bold tracking-wider uppercase ${
              node.showInMenu
                ? 'border-green-100 bg-green-50 text-green-600'
                : 'border-orange-100 bg-orange-50 text-orange-600'
            }`}
          >
            {node.showInMenu ? 'У меню' : 'Прихована'}
          </span>

          {!isFiltered && (
            <div className="flex items-center gap-1 pl-1">
              <button
                type="button"
                disabled={siblingIndex === 0 || isReordering}
                onClick={() => onStepMove(node.id, node.parentId ?? null, siblingIndex - 1)}
                aria-label={`Перемістити «${node.name}» вище`}
                title="Перемістити вище"
                className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-neutral-200 bg-white text-neutral-600 transition-colors hover:border-neutral-300 hover:bg-neutral-50 hover:text-neutral-900 disabled:cursor-not-allowed disabled:opacity-35"
              >
                <ArrowUp size={14} />
              </button>
              <button
                type="button"
                disabled={siblingIndex >= siblingCount - 1 || isReordering}
                onClick={() => onStepMove(node.id, node.parentId ?? null, siblingIndex + 1)}
                aria-label={`Перемістити «${node.name}» нижче`}
                title="Перемістити нижче"
                className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-neutral-200 bg-white text-neutral-600 transition-colors hover:border-neutral-300 hover:bg-neutral-50 hover:text-neutral-900 disabled:cursor-not-allowed disabled:opacity-35"
              >
                <ArrowDown size={14} />
              </button>
            </div>
          )}
        </div>
      </div>

      {showChildren && (
        <div className="mt-1.5 ml-4 flex w-full max-w-[calc(100%-16px)] flex-col gap-1 border-l border-neutral-200 pl-4 sm:ml-5 sm:max-w-[calc(100%-20px)] sm:pl-6">
          {node.children.map((child, index) => (
            <React.Fragment key={child.id}>
              {!isFiltered && (
                <DropLine
                  parentId={node.id}
                  index={index}
                  onMove={onMove}
                  draggingId={draggingId}
                  disabled={isReordering}
                />
              )}
              <CategoryTreeNode
                node={child}
                siblingIndex={index}
                siblingCount={node.children.length}
                draggingId={draggingId}
                draggingPath={draggingPath}
                isReordering={isReordering}
                collapsedIds={collapsedIds}
                onToggleCollapse={onToggleCollapse}
                onMove={onMove}
                onStepMove={onStepMove}
                setDraggingId={setDraggingId}
                setDraggingPath={setDraggingPath}
                searchQuery={searchQuery}
              />
              {!isFiltered && index === node.children.length - 1 && (
                <DropLine
                  parentId={node.id}
                  index={index + 1}
                  onMove={onMove}
                  draggingId={draggingId}
                  disabled={isReordering}
                />
              )}
            </React.Fragment>
          ))}
        </div>
      )}
    </div>
  );
};

const CategorySortView = () => {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const searchQuery = searchParams?.get('query')?.trim() || '';

  const { data: rawCategories, isLoading, isError, refetch } = useGetCategoriesQuery('');
  const [reorderCategory, { isLoading: isReordering }] = useReorderCategoriesMutation();
  const categoriesList = useMemo(() => rawCategories || [], [rawCategories]);

  const [draggingId, setDraggingId] = useState<number | null>(null);
  const [draggingPath, setDraggingPath] = useState<string | null>(null);
  const [collapsedIds, setCollapsedIds] = useState<Set<number>>(() => new Set());

  const categoryTree = useMemo(() => buildCategoryTree(categoriesList), [categoriesList]);

  const parentIdsWithChildren = useMemo(() => {
    const ids: number[] = [];
    const walk = (nodes: CategoryNode[]) => {
      for (const node of nodes) {
        if (node.children.length > 0) {
          ids.push(node.id);
          walk(node.children);
        }
      }
    };
    walk(categoryTree);
    return ids;
  }, [categoryTree]);

  const allCollapsed =
    parentIdsWithChildren.length > 0 && parentIdsWithChildren.every((id) => collapsedIds.has(id));

  const handleToggleCollapse = useCallback((id: number) => {
    setCollapsedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }, []);

  const handleToggleAll = useCallback(() => {
    if (allCollapsed) {
      setCollapsedIds(new Set());
    } else {
      setCollapsedIds(new Set(parentIdsWithChildren));
    }
  }, [allCollapsed, parentIdsWithChildren]);

  const { visibleTree, matchCount } = useMemo(() => {
    if (!searchQuery) {
      return { visibleTree: categoryTree, matchCount: 0 };
    }
    const lowerQuery = searchQuery.toLowerCase();
    let count = 0;

    const filterNodes = (nodes: CategoryNode[]): CategoryNode[] => {
      const result: CategoryNode[] = [];
      for (const node of nodes) {
        const filteredChildren = filterNodes(node.children);
        const selfMatches = node.name.toLowerCase().includes(lowerQuery);
        if (selfMatches) count++;
        if (selfMatches || filteredChildren.length > 0) {
          result.push({ ...node, children: filteredChildren });
        }
      }
      return result;
    };

    return { visibleTree: filterNodes(categoryTree), matchCount: count };
  }, [categoryTree, searchQuery]);

  const handleClearSearch = () => {
    const params = new URLSearchParams(searchParams ? searchParams.toString() : '');
    params.delete('query');
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname);
  };

  const executeReorder = useCallback(
    (id: number, parentId: number | null, targetIndex: number) => {
      if (isReordering) return;
      reorderCategory({ id, parentId, targetIndex })
        .unwrap()
        .then(() => {
          toast.success('Порядок категорій успішно змінено');
        })
        .catch((err) => {
          toast.error('Не вдалося змінити порядок');
          console.error('Reorder error:', err);
        });
    },
    [isReordering, reorderCategory],
  );

  const handleDropMove = useCallback(
    (id: number, parentId: number | null, dropLineIndex: number) => {
      if (isReordering) return;
      const category = categoriesList.find((c) => c.id === id);
      if (!category) return;

      const currentSiblings = categoriesList
        .filter((c) => (c.parentId ?? null) === (category.parentId ?? null))
        .sort((a, b) => a.renderSort - b.renderSort);
      const currentIndex = currentSiblings.findIndex((c) => c.id === id);

      let targetIndex = dropLineIndex;
      if ((category.parentId ?? null) === parentId) {
        if (dropLineIndex === currentIndex || dropLineIndex === currentIndex + 1) {
          return;
        }
        // Backend removes the moved item before splicing at targetIndex
        if (dropLineIndex > currentIndex) {
          targetIndex = dropLineIndex - 1;
        }
      }

      executeReorder(id, parentId, targetIndex);
    },
    [categoriesList, executeReorder, isReordering],
  );

  const handleStepMove = useCallback(
    (id: number, parentId: number | null, targetIndex: number) => {
      if (targetIndex < 0) return;
      executeReorder(id, parentId, targetIndex);
    },
    [executeReorder],
  );

  return (
    <div className="flex w-full flex-col gap-2 rounded-2xl border border-neutral-200 bg-neutral-50/50 p-4 font-sans sm:p-6">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="mb-1 text-sm font-bold tracking-wider text-neutral-800 uppercase">
            Візуальне сортування категорій
          </h3>
          <p className="text-xs text-neutral-500">
            Перетягуйте категорії мишею або використовуйте кнопки стрілок. Перетягніть картку на
            іншу категорію, щоб зробити її підкатегорією.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isReordering && (
            <span className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700">
              <Loader2 size={14} className="animate-spin" />
              Збереження порядку...
            </span>
          )}

          {!searchQuery && parentIdsWithChildren.length > 0 && (
            <button
              type="button"
              onClick={handleToggleAll}
              className="cursor-pointer rounded-xl border border-neutral-200 bg-white px-3 py-1.5 text-xs font-semibold text-neutral-700 shadow-xs transition-colors hover:border-neutral-300 hover:bg-neutral-50"
            >
              {allCollapsed ? 'Розгорнути всі' : 'Згорнути всі'}
            </button>
          )}
        </div>
      </div>

      {searchQuery && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900">
          <span>
            Фільтр за запитом <strong>«{searchQuery}»</strong>: знайдено збігів —{' '}
            <strong>{matchCount}</strong>. Для перетягування очистіть пошук.
          </span>
          <button
            type="button"
            onClick={handleClearSearch}
            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-amber-300 bg-white px-2.5 py-1 font-semibold text-amber-800 transition-colors hover:bg-amber-100"
          >
            <X className="h-3.5 w-3.5" />
            Скинути пошук
          </button>
        </div>
      )}

      {isLoading && categoriesList.length === 0 ? (
        <div className="flex flex-col gap-2.5" aria-busy="true" aria-label="Завантаження категорій">
          {Array.from({ length: 5 }, (_, idx) => (
            <div
              key={`cat-skeleton-${idx}`}
              className="h-14 w-full animate-pulse rounded-xl border border-neutral-200 bg-white"
            />
          ))}
        </div>
      ) : isError && categoriesList.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-rose-200 bg-white p-8 text-center">
          <AlertCircle size={24} className="mb-2 text-rose-500" />
          <p className="text-sm font-semibold text-neutral-800">
            Не вдалося завантажити категорії для сортування
          </p>
          <button
            type="button"
            onClick={() => refetch()}
            className="mt-3 inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-700"
          >
            <RefreshCw size={14} />
            Спробувати ще раз
          </button>
        </div>
      ) : visibleTree.length === 0 ? (
        <div className="rounded-xl border border-dashed border-neutral-300 bg-white p-8 text-center text-sm text-neutral-500">
          {searchQuery ? `Категорій за запитом «${searchQuery}» не знайдено` : 'Категорій ще немає'}
        </div>
      ) : (
        <div className="flex w-full flex-col gap-1">
          {visibleTree.map((root, index) => (
            <React.Fragment key={root.id}>
              {!searchQuery && (
                <DropLine
                  parentId={null}
                  index={index}
                  onMove={handleDropMove}
                  draggingId={draggingId}
                  disabled={isReordering}
                />
              )}
              <CategoryTreeNode
                node={root}
                siblingIndex={index}
                siblingCount={visibleTree.length}
                draggingId={draggingId}
                draggingPath={draggingPath}
                isReordering={isReordering}
                collapsedIds={collapsedIds}
                onToggleCollapse={handleToggleCollapse}
                onMove={handleDropMove}
                onStepMove={handleStepMove}
                setDraggingId={setDraggingId}
                setDraggingPath={setDraggingPath}
                searchQuery={searchQuery}
              />
              {!searchQuery && index === visibleTree.length - 1 && (
                <DropLine
                  parentId={null}
                  index={index + 1}
                  onMove={handleDropMove}
                  draggingId={draggingId}
                  disabled={isReordering}
                />
              )}
            </React.Fragment>
          ))}
        </div>
      )}
    </div>
  );
};

export default CategorySortView;
