CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  phone TEXT,
  password TEXT NOT NULL,
  is_staff BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW());

ALTER TABLE users ADD COLUMN IF NOT EXISTS is_staff BOOLEAN NOT NULL DEFAULT FALSE;

CREATE TABLE IF NOT EXISTS password_reset_tokens (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT UNIQUE NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW());

CREATE TABLE IF NOT EXISTS tests (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  price INTEGER NOT NULL CHECK (price > 0),
  active BOOLEAN DEFAULT TRUE
);

ALTER TABLE tests ADD COLUMN IF NOT EXISTS details TEXT;

CREATE TABLE IF NOT EXISTS appointments (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  test_id TEXT REFERENCES tests(id),
  test_name TEXT NOT NULL,
  date_of_birth DATE,
  gender TEXT CHECK (gender IS NULL OR gender IN ('female', 'male', 'other', 'prefer not to say')),
  address TEXT NOT NULL,
  date DATE NOT NULL,
  slot TEXT NOT NULL,
  amount INTEGER NOT NULL,
  booking_fee INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending_payment',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE appointments ADD COLUMN IF NOT EXISTS booking_fee INTEGER NOT NULL DEFAULT 0;
ALTER TABLE appointments ADD COLUMN IF NOT EXISTS date_of_birth DATE;
ALTER TABLE appointments ADD COLUMN IF NOT EXISTS gender TEXT;
ALTER TABLE appointments ADD COLUMN IF NOT EXISTS approved_by INTEGER REFERENCES users(id);
ALTER TABLE appointments ADD COLUMN IF NOT EXISTS confirmed_at TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS payments (
  id SERIAL PRIMARY KEY,
  appointment_id INTEGER NOT NULL REFERENCES appointments(id) ON DELETE CASCADE,
  payment_type TEXT NOT NULL DEFAULT 'test_fee',
  order_id TEXT NOT NULL,
  payment_id TEXT,
  amount INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'created',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE payments ADD COLUMN IF NOT EXISTS payment_type TEXT NOT NULL DEFAULT 'test_fee';
ALTER TABLE payments ADD COLUMN IF NOT EXISTS payment_method TEXT;
ALTER TABLE payments ADD COLUMN IF NOT EXISTS transaction_reference TEXT;
ALTER TABLE payments ADD COLUMN IF NOT EXISTS verified_by INTEGER REFERENCES users(id);
ALTER TABLE payments ADD COLUMN IF NOT EXISTS verified_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_appt_user ON appointments(user_id);
CREATE INDEX IF NOT EXISTS idx_pay_appt ON payments(appointment_id);
CREATE INDEX IF NOT EXISTS idx_pay_appt_type_status ON payments(appointment_id, payment_type, status);
CREATE UNIQUE INDEX IF NOT EXISTS idx_payments_provider_payment_id_unique
  ON payments(payment_id) WHERE payment_id IS NOT NULL AND payment_id <> 'demo';
CREATE UNIQUE INDEX IF NOT EXISTS idx_payments_transaction_reference_unique
  ON payments(transaction_reference) WHERE transaction_reference IS NOT NULL;

-- Hide the old tests (they stay in the DB, but won't show on the site)
UPDATE tests SET active = FALSE
WHERE id IN ('cbc','sugar','lipid','thyroid','lft','full');

-- ===== TESTS LIST =====
-- To add a test: add a new row (keep a comma after every row except the last).
-- id = unique, no spaces | name = shown in dropdown | price = rupees | details = comma separated "Includes" list
-- Re-running updates name/price/details instead of skipping.
INSERT INTO tests (id, name, price, details) VALUES
  ('pkg_799',  'Routine checkup', 799,  NULL),
  ('pkg_1199', 'Routine checkup 2.O',     1199, NULL),
  ('silver',   'Silver Package 1.1',  1499, 'CBC, FBS, Lipid Profile, Liver Profile, Kidney Profile, Thyroid Profile, Urine Routine Examination, Iron Profile'),
  ('gold',     'Gold Package 1.2',    1799, 'CBC, FBS, Lipid Profile, Liver Profile, Kidney Profile, Thyroid Profile, Urine Routine Examination, ESR, HbA1c, Iron Profile'),
  ('pkg_iron', 'Iron Profile Test',   2000, NULL),
  ('diamond',  'Diamond Package 1.3', 2499, 'CBC, FBS, Lipid Profile, Liver Profile, Kidney Profile, Thyroid Profile, Urine Routine Examination, ESR, HbA1c, Iron Profile, Vitamin B12, Vitamin D'),
  ('platinum', 'Platinum Package 1.4', 2999, 'CBC, FBS, Lipid Profile, Liver Profile, Kidney Profile, Thyroid Profile, Urine Routine Examination, ESR, HbA1c, Iron Profile, Vitamin B12, Vitamin D, CRP (C-reactive Protein), Rheumatoid Factor (RF)')
ON CONFLICT (id) DO UPDATE
  SET name = EXCLUDED.name, price = EXCLUDED.price, details = EXCLUDED.details, active = TRUE;
