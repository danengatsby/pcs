-- Imported press coverage requires editorial review before it becomes public.
UPDATE news
SET status = 'draft'
WHERE is_demo = FALSE
  AND auto_published_at IS NOT NULL
  AND status = 'published'
  AND public_approved_at IS NULL
  AND public_approved_by IS NULL;
