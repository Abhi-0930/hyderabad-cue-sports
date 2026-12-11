/* Adds the columns the admin order screens need. Safe to run more than once;
   only adds columns, never drops or changes existing data.
   Run: node src/scripts/setup-admin-features.js */
const path = require("path");
const dotenv = require("dotenv");

dotenv.config({ path: path.resolve(__dirname, "../../.env") });

const db = require("../db");

async function setup() {
  await db.query(`
    ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS courier TEXT;
    ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS tracking_number TEXT;
    ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS status_history JSONB NOT NULL DEFAULT '[]'::jsonb;
    ALTER TABLE public.inquiries ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
    CREATE INDEX IF NOT EXISTS idx_orders_created ON public.orders (created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_orders_customer ON public.orders (customer_id);
    CREATE INDEX IF NOT EXISTS idx_order_items_order ON public.order_items (order_id);
  `);
  console.log("Orders: courier, tracking_number, status_history ready. Inquiries: updated_at ready.");
}

setup()
  .catch((err) => {
    console.error("Setup failed:", err.message);
    process.exitCode = 1;
  })
  .finally(() => db.pool.end());
