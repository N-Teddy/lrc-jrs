import { useTranslation } from '@jrs/client-core';
import { ListBullets, SquaresFour } from '@phosphor-icons/react';
import type React from 'react';
import { SearchInput, ViewModeSwitcher } from '../../../../components';
import { Button } from '../../../../components/Button';
import { DriveSortBy, ViewMode } from '../../../../constants/enums';
import type { DriveExplorerState } from '../../hooks/use-drive-explorer';

const FILE_KINDS = ['ALL', 'PDF', 'DOC', 'SHEET', 'IMAGE'] as const;

interface FilesToolbarProps {
  explorer: DriveExplorerState;
}

export const FilesToolbar: React.FC<FilesToolbarProps> = ({ explorer }) => {
  const { t } = useTranslation();
  const {
    selectedFolder,
    search,
    setSearch,
    fileKind,
    setFileKind,
    sortBy,
    setSortBy,
    viewMode,
    setViewMode,
    includeSubfolders,
    setIncludeSubfolders,
    subfolders,
  } = explorer;

  return (
    <div className="bg-white rounded-sm border border-surface-container-highest shadow-xs p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
      {/* Search Input */}
      <SearchInput
        value={search}
        onChange={setSearch}
        placeholder={t('drive:filters.searchPlaceholder')}
        grow
      />

      {/* Type Filter Pills & Mode Switcher */}
      <div className="flex items-center gap-2 flex-wrap">
        {/* Type Pills */}
        <div className="flex items-center h-10 gap-1 p-1 rounded-sm bg-surface-container-low border border-surface-container-highest">
          {FILE_KINDS.map((type) => (
            <Button
              variant="custom"
              key={type}
              type="button"
              onClick={() => setFileKind(type)}
              className={`h-full px-2.5 flex items-center rounded-sm text-[11px] font-bold transition-all cursor-pointer ${
                fileKind === type
                  ? 'bg-white text-primary-container shadow-2xs'
                  : 'text-outline hover:text-on-surface'
              }`}
            >
              {t(`drive:typeFilters.${type}`)}
            </Button>
          ))}
        </div>

        {/* Include Subfolders Checkbox (when inside a folder that has subfolders) */}
        {selectedFolder && subfolders.length > 0 && (
          <label className="flex items-center gap-1.5 h-10 text-xs text-on-surface-variant font-semibold cursor-pointer select-none px-3 rounded-sm bg-surface-container-low border border-surface-container-highest">
            <input
              type="checkbox"
              checked={includeSubfolders}
              onChange={(e) => setIncludeSubfolders(e.target.checked)}
              className="rounded border-surface-container-highest text-primary-container focus:ring-primary-container"
            />
            <span className="text-[11px]">{t('drive:includeSubfolders')}</span>
          </label>
        )}

        {/* Sort By */}
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as DriveSortBy)}
          className="h-10 px-2.5 rounded-sm bg-surface-container-low border border-surface-container-highest text-xs font-bold text-on-surface-variant outline-none cursor-pointer"
        >
          <option value={DriveSortBy.DateDesc}>{t('drive:sortNewest')}</option>
          <option value={DriveSortBy.DateAsc}>{t('drive:sortOldest')}</option>
          <option value={DriveSortBy.NameAsc}>{t('drive:sortName')}</option>
          <option value={DriveSortBy.SizeDesc}>{t('drive:sortLargest')}</option>
        </select>

        {/* View Switcher */}
        <ViewModeSwitcher
          value={viewMode}
          onChange={setViewMode}
          options={[
            {
              mode: ViewMode.Grid,
              icon: SquaresFour,
              label: t('common:gridView'),
            },
            {
              mode: ViewMode.Table,
              icon: ListBullets,
              label: t('common:tableView'),
            },
          ]}
        />
      </div>
    </div>
  );
};
