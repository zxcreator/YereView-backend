BEGIN;

ALTER TABLE leads
DROP CONSTRAINT IF EXISTS leads_industry_check;

ALTER TABLE leads
ADD CONSTRAINT leads_industry_check
CHECK (
    industry IN (
        'technology',
        'construction-real-estate',
        'finance',
        'retail',
        'food',
        'tourism',
        'healthcare',
        'automotive',
        'education',
        'beauty',
        'other',

        -- Legacy values retained for historical rows.
        'media',
        'marketing',
        'services'
    )
);

COMMIT;
