-- AIBT Insights documents — CMS-managed publications.
--
-- Apply after 001/002:  node scripts/migrate.mjs
-- Safe to re-run.
--
-- The file itself is NOT stored here or on AIBT's servers. Each row points at an
-- external gated link (Papermark), where the visitor completes email
-- authentication and the download is served. AIBT therefore holds only the
-- metadata it publishes, and no document storage, bandwidth or access-control
-- burden of its own.

CREATE TABLE IF NOT EXISTS insight_documents (
  id            BIGSERIAL   PRIMARY KEY,

  title         TEXT        NOT NULL CHECK (length(btrim(title)) BETWEEN 3 AND 200),
  description   TEXT        NOT NULL CHECK (length(btrim(description)) BETWEEN 3 AND 2000),

  -- The gated download destination. https is required by the database itself, not
  -- only by the form: a download button is a link the public clicks, and an http
  -- or javascript: value there would be an injected redirect. Enforcing it here
  -- means a bad value cannot exist in the table however it was written.
  download_url  TEXT        NOT NULL CHECK (download_url LIKE 'https://%'),

  -- Free-text label shown as a pill, e.g. "Policy Note", "Research".
  category      TEXT,

  -- Drafts are invisible to the public page. New rows start unpublished so
  -- nothing appears on the live site by accident.
  published     BOOLEAN     NOT NULL DEFAULT FALSE,

  -- Manual ordering; ties fall back to newest first.
  sort_order    INT         NOT NULL DEFAULT 0,

  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- The public page's only query: published rows in display order.
CREATE INDEX IF NOT EXISTS insight_documents_published_idx
  ON insight_documents (sort_order DESC, created_at DESC) WHERE published;

DROP TRIGGER IF EXISTS insight_documents_touch ON insight_documents;
CREATE TRIGGER insight_documents_touch BEFORE UPDATE ON insight_documents
  FOR EACH ROW EXECUTE FUNCTION touch_updated_at();
