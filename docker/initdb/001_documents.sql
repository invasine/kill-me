CREATE TABLE IF NOT EXISTS documents (
  collection varchar(255) NOT NULL,
  id varchar(255) NOT NULL,
  data jsonb NOT NULL,
  created_at timestamp DEFAULT now(),
  updated_at timestamp DEFAULT now(),
  PRIMARY KEY (collection, id)
);
CREATE INDEX IF NOT EXISTS documents_collection_idx ON documents(collection);
