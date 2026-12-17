import {
  FileImage,
  FilePdf,
  FileText,
  FileTxt,
  FileXls,
  type Icon,
  type IconWeight,
} from '@phosphor-icons/react';
import type React from 'react';
import { type FileKind, getFileKind } from '../shared/files';

const ICONS: Record<FileKind, { icon: Icon; color: string }> = {
  PDF: { icon: FilePdf, color: 'text-error' },
  TXT: { icon: FileTxt, color: 'text-[#005ea2]' },
  SHEET: { icon: FileXls, color: 'text-success-text' },
  IMAGE: { icon: FileImage, color: 'text-[#6f42c1]' },
  OTHER: { icon: FileText, color: 'text-outline' },
};

interface FileIconProps {
  filename: string;
  mimeType?: string;
  size?: number;
  weight?: IconWeight;
}

export function FileIcon({
  filename,
  mimeType,
  size = 22,
  weight = 'duotone',
}: FileIconProps): React.ReactElement {
  const { icon: KindIcon, color } = ICONS[getFileKind(filename, mimeType)];
  return (
    <KindIcon size={size} weight={weight} className={`${color} shrink-0`} />
  );
}
