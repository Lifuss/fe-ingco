import type { Category } from './types';

export interface CategoryTreeNode extends Category {
  children: CategoryTreeNode[];
}

export interface FlattenedCategory extends Category {
  depth: number;
  parentPath: string[];
}

export interface CategoryHierarchyOption {
  id: number;
  name: string;
  depth: number;
}

/**
 * Builds a sorted hierarchical category tree from a flat list of categories.
 */
export function buildCategoryTree(
  categories: Category[],
  excludedIds?: Set<number>,
): CategoryTreeNode[] {
  if (!categories || categories.length === 0) return [];

  const map = new Map<number, CategoryTreeNode>();
  for (const category of categories) {
    if (excludedIds?.has(category.id)) continue;
    map.set(category.id, { ...category, children: [] });
  }

  const roots: CategoryTreeNode[] = [];
  for (const category of categories) {
    if (excludedIds?.has(category.id)) continue;
    const node = map.get(category.id);
    if (!node) continue;

    if (category.parentId && !excludedIds?.has(category.parentId)) {
      const parent = map.get(category.parentId);
      if (parent) {
        parent.children.push(node);
      } else {
        roots.push(node);
      }
    } else {
      roots.push(node);
    }
  }

  const sortNodes = (nodes: CategoryTreeNode[]) => {
    nodes.sort((a, b) => a.renderSort - b.renderSort);
    for (const node of nodes) {
      if (node.children.length > 0) {
        sortNodes(node.children);
      }
    }
  };

  sortNodes(roots);
  return roots;
}

/**
 * Flattens a sorted category tree in depth-first order with depth and parent breadcrumb path.
 */
export function getSortedCategoryHierarchy(categories: Category[]): FlattenedCategory[] {
  const roots = buildCategoryTree(categories);
  const result: FlattenedCategory[] = [];

  const flatten = (nodes: CategoryTreeNode[], depth: number, parentPath: string[]) => {
    for (const node of nodes) {
      const { children, ...rest } = node;
      result.push({ ...rest, depth, parentPath });
      if (children.length > 0) {
        flatten(children, depth + 1, [...parentPath, node.name]);
      }
    }
  };

  flatten(roots, 0, []);
  return result;
}

/**
 * Collects excluded category IDs (the target category and all its descendants)
 * to prevent circular parent assignments.
 */
function collectSubtreeIds(categories: Category[], rootId: number): Set<number> {
  const excludedIds = new Set<number>([rootId]);
  const queue = [rootId];

  while (queue.length > 0) {
    const currentId = queue.shift();
    for (const category of categories) {
      if (category.parentId === currentId && !excludedIds.has(category.id)) {
        excludedIds.add(category.id);
        queue.push(category.id);
      }
    }
  }

  return excludedIds;
}

/**
 * Builds indented select options for parent category selection, excluding a node's own subtree.
 */
export function getCategoryHierarchyOptions(
  categories: Category[],
  excludeId?: number,
): CategoryHierarchyOption[] {
  const excludedIds = excludeId ? collectSubtreeIds(categories, excludeId) : undefined;
  const roots = buildCategoryTree(categories, excludedIds);
  const options: CategoryHierarchyOption[] = [];

  const flatten = (nodes: CategoryTreeNode[], depth: number) => {
    for (const node of nodes) {
      options.push({ id: node.id, name: node.name, depth });
      if (node.children.length > 0) {
        flatten(node.children, depth + 1);
      }
    }
  };

  flatten(roots, 0);
  return options;
}

/**
 * Resolves full ancestor name path for a category using a complete category lookup map.
 */
export function getCategoryParentPath(
  category: Category,
  categoryMap: Map<number, Category>,
): string[] {
  const path: string[] = [];
  const visited = new Set<number>([category.id]);
  let currentParentId = category.parentId;

  while (currentParentId && !visited.has(currentParentId)) {
    visited.add(currentParentId);
    const parent = categoryMap.get(currentParentId);
    if (!parent) break;
    path.unshift(parent.name);
    currentParentId = parent.parentId;
  }

  return path;
}
