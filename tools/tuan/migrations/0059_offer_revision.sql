-- T44: each group buy's document has a revision, so two people editing it can't overwrite each other.
ALTER TABLE offers ADD COLUMN doc_rev INTEGER NOT NULL DEFAULT 0 CHECK (doc_rev >= 0);
ALTER TABLE offers ADD COLUMN doc_fields TEXT NOT NULL DEFAULT '{}';
