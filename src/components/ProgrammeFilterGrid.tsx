"use client";

import { useMemo, useState } from "react";
import ProgrammeCard from "@/components/ProgrammeCard";
import type { Programme } from "@/data/programmes";
import type { PricingMap } from "@/types/pricing";
import { Search, Filter, X } from "lucide-react";

export const DEFAULT_CATEGORY_TAGS = [
  "Public Sector",
  "Leadership",
  "Business",
  "Technology",
  "Data and AI",
  "Governance",
  "Young Professionals",
];

// Helper to normalize tag strings for 100% accurate comparisons
export const normalizeTag = (tag: string): string => {
  if (!tag) return "";
  return tag
    .toLowerCase()
    .trim()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]/g, "");
};

// Check if a programme matches a target category tag
export const matchesCategory = (p: Programme, category: string | null): boolean => {
  if (!category || category === "All" || category === "All Courses") {
    return true;
  }
  const targetNorm = normalizeTag(category);
  return p.filterTags?.some((t) => normalizeTag(t) === targetNorm) ?? false;
};

// Check if a programme matches a search query keyword
export const matchesSearch = (p: Programme, query: string): boolean => {
  const q = query.toLowerCase().trim();
  if (!q) return true;

  const matchesTitle = p.title.toLowerCase().includes(q);
  const matchesOverview = p.overview.toLowerCase().includes(q);
  const matchesAudience = p.audience?.toLowerCase().includes(q);
  const matchesTags = p.filterTags?.some((t) => t.toLowerCase().includes(q));
  const matchesModules = p.modules?.some((m) => m.toLowerCase().includes(q));
  const matchesOutcomes = p.outcomes?.some((o) => o.toLowerCase().includes(q));

  return (
    matchesTitle ||
    matchesOverview ||
    matchesAudience ||
    matchesTags ||
    matchesModules ||
    matchesOutcomes
  );
};

export default function ProgrammeFilterGrid({
  programmes,
  filterTags: _filterTags,
  showSearch = true,
  defaultTag,
  collapsedItems,
  pricing,
}: {
  programmes: Programme[];
  filterTags?: string[];
  showSearch?: boolean;
  defaultTag?: string;
  /**
   * Optional short list shown instead of the full set on first paint, so a long
   * catalogue does not bury the offering. Search and tag filtering still run
   * across the whole `programmes` array — as soon as the visitor searches or
   * filters, every match is shown, including courses outside this list.
   * Omit to render everything, as before.
   */
  collapsedItems?: Programme[];
  /**
   * Catalogue prices, resolved server-side and handed to each card. A slug absent
   * from the map is not purchasable, so the card shows "Price Coming Soon".
   */
  pricing?: PricingMap;
}) {
  const [activeCategory, setActiveCategory] = useState<string | null>(defaultTag || null);
  const [searchInput, setSearchInput] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [expanded, setExpanded] = useState<boolean>(false);

  // Filter programmes dataset based on selected category & search query
  const filtered = useMemo(() => {
    return programmes.filter((p) => {
      const categoryMatch = matchesCategory(p, activeCategory);
      const searchMatch = matchesSearch(p, searchQuery);
      return categoryMatch && searchMatch;
    });
  }, [activeCategory, searchQuery, programmes]);

  // Collapse to the short list only while the visitor is browsing untouched —
  // any search or tag filter takes precedence and reveals all of its matches.
  const isCollapsed =
    !!collapsedItems && !expanded && !searchQuery.trim() && !activeCategory;
  const visible = isCollapsed ? collapsedItems! : filtered;

  const handleCategorySelect = (tag: string | null) => {
    if (!tag || tag === "All Courses" || tag === "All") {
      setActiveCategory(null);
    } else {
      // Toggle if clicking same tag
      setActiveCategory((prev) =>
        prev && normalizeTag(prev) === normalizeTag(tag) ? null : tag
      );
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setSearchQuery(searchInput);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setSearchInput(val);
    setSearchQuery(val); // Real-time filtering as user types
  };

  const handleClearSearch = () => {
    setSearchInput("");
    setSearchQuery("");
  };

  return (
    <div className="w-full">
      {/* Search and Control Bar */}
      {showSearch && (
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <form
            onSubmit={handleSearchSubmit}
            className="flex w-full max-w-lg items-center gap-2"
          >
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-charcoal/50" />
              <input
                type="text"
                value={searchInput}
                onChange={handleInputChange}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    setSearchQuery(searchInput);
                  }
                }}
                placeholder="Search courses by keyword, topic or audience..."
                className="w-full rounded-lg border border-hairline bg-white pl-10 pr-10 py-2.5 text-sm text-navy placeholder:text-charcoal/50 focus:border-gold focus:outline-none focus:ring-1 focus:ring-gold transition-colors"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={handleClearSearch}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-charcoal/50 hover:text-navy cursor-pointer p-1"
                  aria-label="Clear search"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setSearchQuery(searchInput);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-navy px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-navy/90 focus:outline-none focus:ring-2 focus:ring-gold transition-all cursor-pointer shrink-0"
            >
              <Search className="h-4 w-4" />
              <span>Search</span>
            </button>
          </form>

          <div className="text-xs font-medium text-charcoal/70 flex items-center gap-1.5">
            <Filter className="h-3.5 w-3.5 text-gold" />
            <span>
              Showing <strong className="text-navy font-semibold">{visible.length}</strong> of{" "}
              {programmes.length} courses
            </span>
          </div>
        </div>
      )}


      {/* Course Grid */}
      <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {visible.map((programme) => (
          <ProgrammeCard
            key={programme.slug}
            programme={programme}
            pricing={pricing?.[programme.slug]}
            onTagClick={(tag) => handleCategorySelect(tag)}
          />
        ))}
      </div>

      {/* Expand / collapse the short list */}
      {collapsedItems && !searchQuery.trim() && !activeCategory && (
        <div className="mt-8 flex justify-center">
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            className="inline-flex items-center rounded-lg bg-navy px-5 py-2.5 text-xs font-semibold text-white hover:bg-navy/90 focus:outline-none focus:ring-2 focus:ring-gold transition-all cursor-pointer"
          >
            {isCollapsed ? `Browse all ${programmes.length} courses` : "Show fewer courses"}
          </button>
        </div>
      )}

      {/* Empty State */}
      {visible.length === 0 && (
        <div className="mt-10 rounded-xl border border-hairline bg-offwhite/50 p-8 text-center">
          <p className="text-base font-semibold text-navy">No courses match your selection</p>
          <p className="mt-1 text-sm text-charcoal/70">
            Try adjusting your category filter or search terms.
          </p>
          <button
            type="button"
            onClick={() => {
              setActiveCategory(null);
              setSearchInput("");
              setSearchQuery("");
            }}
            className="mt-4 inline-flex items-center rounded-lg bg-navy px-4 py-2 text-xs font-semibold text-white hover:bg-navy/90 cursor-pointer"
          >
            Clear Filters &amp; Show All
          </button>
        </div>
      )}
    </div>
  );
}



