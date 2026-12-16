import type { IDriveFolderOption } from '@jrs/client-core';
import {
  FileDoc,
  FileImage,
  FilePdf,
  FileText,
  FileXls,
  FileZip,
} from '@phosphor-icons/react';

export interface IFolderTreeNode extends IDriveFolderOption {
  children: IFolderTreeNode[];
  level: number;
}

// Recursively flatten tree roots in depth-first order to preserve hierarchy
export function flattenFolderTree(nodes: IFolderTreeNode[]): IFolderTreeNode[] {
  const list: IFolderTreeNode[] = [];
  for (const node of nodes) {
    list.push(node);
    if (node.children?.length) {
      list.push(...flattenFolderTree(node.children));
    }
  }
  return list;
}

// Helper to format file size
export const formatFileSize = (bytes?: number) => {
  if (!bytes) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

// Helper to get file type icon & color

export const getFileIconConfig = (filename: string) => {
  const lower = filename.toLowerCase();
  if (lower.endsWith('.pdf')) {
    return {
      icon: FilePdf,
      color: 'text-error',
      bg: 'bg-error-container/60',
      border: 'border-peach-border',
      badge: 'PDF',
    };
  }
  if (lower.endsWith('.doc') || lower.endsWith('.docx')) {
    return {
      icon: FileDoc,
      color: 'text-[#005ea2]',
      bg: 'bg-[#e7f6f8]',
      border: 'border-[#bfe1f6]',
      badge: 'DOCX',
    };
  }
  if (
    lower.endsWith('.xls') ||
    lower.endsWith('.xlsx') ||
    lower.endsWith('.csv')
  ) {
    return {
      icon: FileXls,
      color: 'text-success-text',
      bg: 'bg-secondary-container/60',
      border: 'border-success-border',
      badge: 'SHEET',
    };
  }
  if (
    lower.endsWith('.jpg') ||
    lower.endsWith('.jpeg') ||
    lower.endsWith('.png') ||
    lower.endsWith('.gif') ||
    lower.endsWith('.webp')
  ) {
    return {
      icon: FileImage,
      color: 'text-[#6f42c1]',
      bg: 'bg-[#f3e8ff]',
      border: 'border-[#e9d5ff]',
      badge: 'IMG',
    };
  }
  if (lower.endsWith('.zip') || lower.endsWith('.rar')) {
    return {
      icon: FileZip,
      color: 'text-on-peach-container',
      bg: 'bg-peach-container',
      border: 'border-peach-border-strong',
      badge: 'ZIP',
    };
  }
  return {
    icon: FileText,
    color: 'text-outline',
    bg: 'bg-surface-container-low',
    border: 'border-surface-container-highest',
    badge: 'DOC',
  };
};
