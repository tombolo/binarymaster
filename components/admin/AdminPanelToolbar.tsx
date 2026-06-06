type AdminPanelToolbarProps = {
  search: string;
  onSearchChange: (value: string) => void;
  searchPlaceholder?: string;
  filterLabel?: string;
  filterValue?: string;
  onFilterChange?: (value: string) => void;
  filterOptions?: Array<{ value: string; label: string }>;
  showing: number;
  total: number;
};

export function AdminPanelToolbar({
  search,
  onSearchChange,
  searchPlaceholder = "Search name, email, phone…",
  filterLabel,
  filterValue,
  onFilterChange,
  filterOptions,
  showing,
  total,
}: AdminPanelToolbarProps) {
  return (
    <div className="admin-panel-toolbar admin-panel-toolbar--split">
      <div className="admin-toolbar-main">
        <label className="admin-search">
          <span className="admin-search-label">Search</span>
          <input
            type="search"
            value={search}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder={searchPlaceholder}
            aria-label={searchPlaceholder}
          />
        </label>

        {filterOptions && filterLabel && onFilterChange && filterValue != null && (
          <label className="admin-filter">
            {filterLabel}
            <select value={filterValue} onChange={(event) => onFilterChange(event.target.value)}>
              {filterOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      <p className="admin-result-count">
        Showing {showing} of {total}
      </p>
    </div>
  );
}

export function AdminLoadMore(props: {
  showing: number;
  total: number;
  loading: boolean;
  onLoadMore: () => void;
}) {
  const remaining = props.total - props.showing;
  if (remaining <= 0) return null;

  return (
    <div className="admin-load-more">
      <button
        type="button"
        className="admin-btn admin-btn--outline"
        onClick={props.onLoadMore}
        disabled={props.loading}
      >
        {props.loading ? "Loading…" : `Load more (${remaining} remaining)`}
      </button>
    </div>
  );
}
