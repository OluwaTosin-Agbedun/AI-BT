-- AIBT course catalogue seed — all 34 courses.
--
-- Apply after 001_init.sql:  psql "$DATABASE_URL" -f db/002_seed_courses.sql
--
-- Generated from src/data/programmes.ts, which stays the editorial source for
-- titles and tracks. Prices and LearnWorlds ids are intentionally NULL: none has
-- been approved or supplied yet, so every course is unpurchasable until one is
-- set, and the site shows "Price Coming Soon".
--
-- Re-running is safe and non-destructive. ON CONFLICT refreshes only the title
-- and track; approved_price_kobo and lms_course_id are left alone, so a price or
-- id set by an administrator is never wiped by a later deploy or reseed.

INSERT INTO courses (slug, title, track, lms_course_id, approved_price_kobo, quote_only) VALUES
  ('policy-analysis-and-memo-writing', 'Certificate in Policy Analysis and Memo Writing', 'certificate', NULL, NULL, FALSE),
  ('public-administration-and-service-delivery', 'Certificate in Public Administration and Service Delivery', 'certificate', NULL, NULL, FALSE),
  ('procurement-and-contract-management', 'Certificate in Procurement and Contract Management', 'certificate', NULL, NULL, FALSE),
  ('public-finance-accounting-and-audit', 'Certificate in Public Finance, Accounting and Audit', 'certificate', NULL, NULL, FALSE),
  ('data-governance-for-public-institutions', 'Certificate in Data Governance for Public Institutions', 'certificate', NULL, NULL, FALSE),
  ('digital-skills-and-ai-productivity', 'Certificate in Digital Skills and AI Productivity', 'certificate', NULL, NULL, FALSE),
  ('leadership-and-corporate-governance', 'Certificate in Leadership and Corporate Governance', 'certificate', NULL, NULL, FALSE),
  ('project-management-for-public-programmes', 'Certificate in Project Management for Public Programmes', 'certificate', NULL, NULL, FALSE),
  ('public-policy-regulation-and-government-engagement', 'Executive Certificate in Public Policy, Regulation and Government Engagement', 'certificate', NULL, NULL, FALSE),
  ('school-leadership-certificate', 'School Leadership Certificate', 'mita', NULL, NULL, FALSE),
  ('schedule-officer-certificate', 'Schedule Officer Certificate', 'mita', NULL, NULL, FALSE),
  ('middle-management-certificate', 'Middle Management Certificate', 'mita', NULL, NULL, FALSE),
  ('directorate-leadership-certificate', 'Directorate Leadership Certificate', 'mita', NULL, NULL, FALSE),
  ('procurement-contract-management-certificate-mita', 'Procurement and Contract Management Certificate', 'mita', NULL, NULL, FALSE),
  ('accounting-and-audit-certificate-mita', 'Public Finance, Accounting and Audit Certificate', 'mita', NULL, NULL, FALSE),
  ('public-service-communication-and-memo-writing', 'Public Service Communication and Memo Writing Certificate', 'mita', NULL, NULL, FALSE),
  ('digital-records-and-data-governance', 'Digital Records and Data Governance Certificate', 'mita', NULL, NULL, FALSE),
  ('strategic-leadership-and-corporate-governance', 'Executive Certificate in Strategic Leadership and Corporate Governance', 'executive', NULL, NULL, FALSE),
  ('digital-transformation-for-leaders', 'Executive Certificate in Digital Transformation for Leaders', 'executive', NULL, NULL, FALSE),
  ('governance-risk-and-compliance', 'Executive Certificate in Governance, Risk and Compliance', 'executive', NULL, NULL, FALSE),
  ('public-policy-and-executive-decision-making', 'Executive Certificate in Public Policy and Executive Decision-Making', 'executive', NULL, NULL, FALSE),
  ('political-economy-and-public-leadership', 'Executive Certificate in Political Economy and Public Leadership', 'executive', NULL, NULL, FALSE),
  ('leadership-for-state-and-local-government', 'Executive Certificate in Leadership for State and Local Government', 'executive', NULL, NULL, FALSE),
  ('custom-public-sector-training-programmes', 'Custom Public Sector Training Programmes', 'corporate', NULL, NULL, TRUE),
  ('state-government-cohort-programmes', 'State Government Cohort Programmes', 'corporate', NULL, NULL, TRUE),
  ('mda-capacity-building-programmes', 'MDA Capacity-Building Programmes', 'corporate', NULL, NULL, TRUE),
  ('corporate-governance-and-regulatory-engagement-training', 'Corporate Governance and Regulatory Engagement Training', 'corporate', NULL, NULL, TRUE),
  ('leadership-retreats-and-management-workshops', 'Leadership Retreats and Management Workshops', 'corporate', NULL, NULL, TRUE),
  ('bespoke-institutional-training-programmes', 'Bespoke Institutional Training Programmes', 'corporate', NULL, NULL, TRUE),
  ('career-launchpad-certificate', 'Career Launchpad Certificate', 'emerging', NULL, NULL, FALSE),
  ('digital-skills-and-workplace-productivity-certificate', 'Digital Skills and Workplace Productivity Certificate', 'emerging', NULL, NULL, FALSE),
  ('business-communication-and-professional-writing-certificate', 'Business Communication and Professional Writing Certificate', 'emerging', NULL, NULL, FALSE),
  ('introduction-to-public-policy-and-governance-certificate', 'Introduction to Public Policy and Governance Certificate', 'emerging', NULL, NULL, FALSE),
  ('graduate-employability-and-leadership-certificate', 'Graduate Employability and Leadership Certificate', 'emerging', NULL, NULL, FALSE)
ON CONFLICT (slug) DO UPDATE
  SET title = EXCLUDED.title,
      track = EXCLUDED.track,
      quote_only = EXCLUDED.quote_only;
