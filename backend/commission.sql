CREATE TABLE commission_settings (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  percentage numeric(5,2) NOT NULL CHECK (percentage BETWEEN 0 AND 100),
  changed_by text REFERENCES accounts(id),
  effective_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
INSERT INTO commission_settings(percentage) VALUES (5);
