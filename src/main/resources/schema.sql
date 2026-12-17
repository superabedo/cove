CREATE TABLE IF NOT EXISTS members (
 email varchar(254) PRIMARY KEY,
 digest varchar(100) NOT NULL,
 revision bigint NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS entries (
 owner_email varchar(254) REFERENCES members(email) ON DELETE CASCADE,
 id uuid NOT NULL,
 kind varchar(12) NOT NULL CHECK (kind IN ('income','expense','budget','goal')),
 label varchar(90) NOT NULL,
 category varchar(40) NOT NULL,
 event_date date NOT NULL,
 cents bigint NOT NULL CHECK (cents > 0),
 saved bigint NOT NULL CHECK (saved >= 0 AND saved <= cents),
 monthly boolean NOT NULL,
 PRIMARY KEY(owner_email,id)
);
CREATE INDEX IF NOT EXISTS timeline ON entries(owner_email,event_date);
