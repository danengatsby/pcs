-- The automated pension feed matched a family-law story because it contains
-- the Romanian word "pensie". Keep the record for administrators, but remove
-- it from the public news stream.
UPDATE news
SET status = 'draft'
WHERE source_url = 'https://www.digi24.ro/stiri/actualitate/social/se-plateste-pensie-alimentara-daca-parintele-nu-are-loc-de-munca-cum-se-calculeaza-suma-in-functie-de-numarul-de-copii-4078999'
  AND source_name = 'Digi24'
  AND auto_published_at IS NOT NULL
  AND status = 'published';
