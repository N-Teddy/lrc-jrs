import {
  ListBullets,
  MagnifyingGlass,
  SquaresFour,
  X,
} from '@phosphor-icons/react';
import type React from 'react';
import { ViewModeSwitcher } from '../../../../components';
import { Button } from '../../../../components/Button';
import { Input } from '../../../../components/Input';
import {
  DriveSortBy,
  FileTypeFilter,
  TableGridViewMode,
  ViewMode,
} from '../../../../constants/enums';
import type { DriveExplorerState } from '../../hooks/use-drive-explorer';

interface FilesToolbarProps {
  explorer: DriveExplorerState;
}

export const FilesToolbar: React.FC<FilesToolbarProps> = ({ explorer }) => {
  const {
    t,
    selectedFolderId,
    searchTerm,
    setSearchTerm,
    fileTypeFilter,
    setFileTypeFilter,
    sortBy,
    setSortBy,
    viewMode,
    setViewMode,
    includeSubfolders,
    setIncludeSubfolders,
    directSubfolders,
  } = explorer;

  return (
    <div className="bg-white rounded-sm border border-surface-container-highest shadow-xs p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
      {/* Search Input */}
      <div className="relative flex-1">
        <MagnifyingGlass
          size={16}
          className="absolute left-3 top-1/2 -translate-y-1/2 text-outline"
        />
        <Input
          variant="default"
          size="md"
          type="text"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder={t(
            'drive:filters.searchPlaceholder',
            'Search documents by name, author, activity...',
          )}
          className="pl-9 pr-8"
        />
        {searchTerm && (
          <Button
            variant="custom"
            type="button"
            onClick={() => setSearchTerm('')}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-outline hover:text-on-surface"
          >
            <X size={14} />
          </Button>
        )}
      </div>

      {/* Type Filter Pills & Mode Switcher */}
      <div className="flex items-center gap-2 flex-wrap">
        {/* Type Pills */}
        <div className="flex items-center h-10 gap-1 p-1 rounded-sm bg-surface-container-low border border-surface-container-highest">
          {[
            FileTypeFilter.All,
            FileTypeFilter.Pdf,
            FileTypeFilter.Doc,
            FileTypeFilter.Sheet,
            FileTypeFilter.Image,
          ].map((type) => (
            <Button
              variant="custom"
              key={type}
              type="button"
              onClick={() => setFileTypeFilter(type)}
              className={`h-full px-2.5 flex items-center rounded-sm text-[11px] font-bold transition-all cursor-pointer ${
                fileTypeFilter === type
                  ? 'bg-white text-primary-container shadow-2xs'
                  : 'text-outline hover:text-on-surface'
              }`}
            >
              {type}
            </Button>
          ))}
        </div>

        {/* Include Subfolders Checkbox (when inside a folder that has subfolders) */}
        {selectedFolderId !== 'ALL' && directSubfolders.length > 0 && (
          <label className="flex items-center gap-1.5 h-10 text-xs text-on-surface-variant font-semibold cursor-pointer select-none px-3 rounded-sm bg-surface-container-low border border-surface-container-highest">
            <input
              type="checkbox"
              checked={includeSubfolders}
              onChange={(e) => setIncludeSubfolders(e.target.checked)}
              className="rounded border-surface-container-highest text-primary-container focus:ring-primary-container"
            />
            <span className="text-[11px]">
              {t('drive:includeSubfolders', 'Include subfolder files')}
            </span>
          </label>
        )}

        {/* Sort By */}
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as DriveSortBy)}
          className="h-10 px-2.5 rounded-sm bg-surface-container-low border border-surface-container-highest text-xs font-bold text-on-surface-variant outline-none cursor-pointer"
        >
          <option value={DriveSortBy.DateDesc}>
            {t('drive:sortNewest', 'Newest First')}
          </option>
          <option value={DriveSortBy.DateAsc}>
            {t('drive:sortOldest', 'Oldest First')}
          </option>
          <option value={DriveSortBy.NameAsc}>
            {t('drive:sortName', 'Name (A-Z)')}
          </option>
          <option value={DriveSortBy.SizeDesc}>
            {t('drive:sortLargest', 'Largest First')}
          </option>
        </select>

        {/* View Switcher */}
        <ViewModeSwitcher<TableGridViewMode>
          value={viewMode}
          onChange={setViewMode}
          options={[
            {
              mode: ViewMode.Grid,
              icon: SquaresFour,
              label: 'Grid View',
            },
            {
              mode: ViewMode.Table,
              icon: ListBullets,
              label: 'Table View',
            },
          ]}
        />
      </div>
    </div>
  );
};
