-- Baca dari atas ke bawah. shops menyimpan identitas toko yang dirujuk oleh akun mitra dan pesanan.
CREATE TABLE IF NOT EXISTS shops (
  id text PRIMARY KEY, doc jsonb NOT NULL,
  sequence bigint GENERATED ALWAYS AS IDENTITY
);
-- Pisahkan foto dari data toko supaya kueri daftar tidak perlu memuat isi berkas.
CREATE TABLE IF NOT EXISTS photos (
  shop_id text PRIMARY KEY REFERENCES shops(id), digest text NOT NULL,
  mime text NOT NULL, bytes bytea NOT NULL
);
-- PRIMARY KEY membedakan setiap akun. FOREIGN KEY menghubungkan akun mitra dengan toko.
CREATE TABLE IF NOT EXISTS accounts (
  id text PRIMARY KEY, username text UNIQUE NOT NULL, name text NOT NULL,
  role text NOT NULL CHECK (role IN ('customer','partner','admin')),
  shop_id text REFERENCES shops(id), salt text NOT NULL, hash text NOT NULL
);
-- Sesi menjawab siapa yang sedang masuk dan sampai kapan aksesnya berlaku.
CREATE TABLE IF NOT EXISTS sessions (
  digest text PRIMARY KEY, account_id text NOT NULL REFERENCES accounts(id), expires bigint NOT NULL
);
-- Indeks mempercepat pencarian sesi berdasarkan waktu kedaluwarsa atau akun.
CREATE INDEX IF NOT EXISTS sessions_expires ON sessions(expires);
CREATE INDEX IF NOT EXISTS sessions_account ON sessions(account_id);
-- IF NOT EXISTS membuat penambahan kolom aman dijalankan ulang ketika kolom sudah ada.
ALTER TABLE accounts ADD COLUMN IF NOT EXISTS suspended boolean NOT NULL DEFAULT false;
ALTER TABLE accounts ADD COLUMN IF NOT EXISTS otp_counter bigint;
ALTER TABLE accounts ADD COLUMN IF NOT EXISTS verified_email text;
ALTER TABLE accounts ADD COLUMN IF NOT EXISTS admin_scopes text[];
-- Pisahkan permintaan verifikasi email dari data akun permanen.
CREATE TABLE IF NOT EXISTS email_challenges (account_id text PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,email text NOT NULL,digest text NOT NULL,expires_at timestamptz NOT NULL);
ALTER TABLE sessions ADD COLUMN IF NOT EXISTS public_id uuid NOT NULL DEFAULT gen_random_uuid();
ALTER TABLE sessions ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();
-- Riwayat akun membantu menelusuri perubahan yang menyangkut pengguna.
CREATE TABLE IF NOT EXISTS account_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, account_id text NOT NULL REFERENCES accounts(id),
  at timestamptz NOT NULL DEFAULT now(),actor text NOT NULL,description text NOT NULL
);
-- Permintaan privasi punya siklus penanganan sendiri sampai pengelola menyelesaikannya.
CREATE TABLE IF NOT EXISTS privacy_requests (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,account_id text NOT NULL REFERENCES accounts(id),
  kind text NOT NULL,note text NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),response text,resolved_at timestamptz
);
CREATE UNIQUE INDEX IF NOT EXISTS one_open_privacy_request ON privacy_requests(account_id,kind) WHERE resolved_at IS NULL;
-- Simpan penghitung percobaan agar pembatasan tidak bergantung pada memori satu proses.
CREATE TABLE IF NOT EXISTS auth_limits (
  bucket text PRIMARY KEY, attempts integer NOT NULL, expires_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS auth_limits_expiry ON auth_limits(expires_at);
-- Pemulihan kata sandi memerlukan bukti sementara, terpisah dari sesi login biasa.
CREATE TABLE IF NOT EXISTS password_resets (
  account_id text PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
  digest text UNIQUE NOT NULL, expires_at timestamptz NOT NULL
);
-- shop_id dan customer_id menghubungkan pesanan ke dua pihak. Rincian yang bervariasi disimpan sebagai JSONB.
CREATE TABLE IF NOT EXISTS orders (
  id text PRIMARY KEY, shop_id text NOT NULL REFERENCES shops(id),
  customer_id text NOT NULL REFERENCES accounts(id), request_id text NOT NULL,
  doc jsonb NOT NULL, sequence bigint GENERATED ALWAYS AS IDENTITY,
  -- Dua permintaan dengan kunci yang sama dari satu pelanggan tidak boleh menghasilkan dua pesanan.
  UNIQUE(customer_id,request_id)
);
-- Indeks mengikuti cara dashboard mencari pesanan milik toko atau pelanggan tertentu.
CREATE INDEX IF NOT EXISTS orders_shop ON orders(shop_id, sequence DESC);
CREATE INDEX IF NOT EXISTS orders_customer ON orders(customer_id, sequence DESC);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS checked_at timestamptz;
CREATE INDEX IF NOT EXISTS orders_pending_gateway ON orders(checked_at NULLS FIRST)
  WHERE doc->'payment'->>'provider'='midtrans' AND doc->'payment'->>'status'='Menunggu transfer';
-- Memutus tautan nota tidak menghapus pesanan induknya.
CREATE TABLE IF NOT EXISTS receipt_links (
  order_id text PRIMARY KEY REFERENCES orders(id) ON DELETE CASCADE,
  token text UNIQUE NOT NULL
);
-- Pisahkan tautan pembayaran demo dari akses baca nota.
CREATE TABLE IF NOT EXISTS demo_qris_links (
  order_id text PRIMARY KEY REFERENCES orders(id) ON DELETE CASCADE,
  token text UNIQUE NOT NULL
);
ALTER TABLE receipt_links ADD COLUMN IF NOT EXISTS expires_at timestamptz NOT NULL DEFAULT (now()+interval '7 days');
-- Satu pesanan bisa memiliki banyak kejadian. Cocokkan order_id dengan orders.id untuk membaca riwayat.
CREATE TABLE IF NOT EXISTS order_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_id text NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  at timestamptz NOT NULL DEFAULT clock_timestamp(),
  actor text NOT NULL, description text NOT NULL
);
CREATE INDEX IF NOT EXISTS order_events_order ON order_events(order_id,id);
-- Satu akun bisa menerima notifikasi lewat perangkat yang didaftarkan.
CREATE TABLE IF NOT EXISTS push_devices (
  endpoint text PRIMARY KEY, subscription jsonb NOT NULL,
  session_digest text NOT NULL REFERENCES sessions(digest) ON DELETE CASCADE
);
-- Antrean menyimpan pekerjaan pengiriman yang belum diproses.
CREATE TABLE IF NOT EXISTS push_queue (
  event_id bigint NOT NULL REFERENCES order_events(id), endpoint text NOT NULL REFERENCES push_devices(endpoint) ON DELETE CASCADE,
  attempts integer NOT NULL DEFAULT 0, next_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(event_id,endpoint)
);
-- Fungsi ini dipanggil oleh trigger di bawah sehingga event baru dapat menjadwalkan notifikasi.
CREATE OR REPLACE FUNCTION enqueue_order_notification() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO push_queue(event_id,endpoint)
  SELECT NEW.id,d.endpoint FROM orders o JOIN accounts a ON a.id=o.customer_id OR a.shop_id=o.shop_id
  JOIN sessions s ON s.account_id=a.id JOIN push_devices d ON d.session_digest=s.digest
  WHERE o.id=NEW.order_id AND s.expires>extract(epoch FROM now())*1000 AND NOT a.suspended;
  RETURN NEW;
END $$;
CREATE OR REPLACE TRIGGER order_notification AFTER INSERT ON order_events FOR EACH ROW EXECUTE FUNCTION enqueue_order_notification();
-- Alamat tersimpan bisa dipilih ulang saat memesan jemput dan antar.
CREATE TABLE IF NOT EXISTS customer_addresses (
  customer_id text NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  address text NOT NULL, area text NOT NULL, pin jsonb, preferred boolean NOT NULL DEFAULT false,
  PRIMARY KEY(customer_id, area, address)
);
-- Indeks unik bersyarat membatasi jumlah alamat utama untuk satu pelanggan.
CREATE UNIQUE INDEX IF NOT EXISTS customer_default_address ON customer_addresses(customer_id) WHERE preferred;

-- Catatan aktivitas pengelola berbeda dari riwayat status yang dibaca pelanggan di nota.
CREATE TABLE IF NOT EXISTS activity_log (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  occurred_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  actor_id text NOT NULL REFERENCES accounts(id),
  shop_id text NOT NULL REFERENCES shops(id),
  order_id text REFERENCES orders(id),
  description text NOT NULL
);
