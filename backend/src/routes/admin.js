const crypto = require("crypto");
const db = require("../db");
const { signSessionJwt, verifySessionJwt, normalizeEmail, decryptPII } = require("../utils/crypto");
const {
  SECTIONS, THEMES, BANNER_COLUMNS, validateBanner, validateLayout, toApiBanner,
} = require("../utils/site-content");

const ADMIN_COOKIE_NAME = "hcs_admin_session";

function getAuthenticatedAdmin(request) {
  const cookieToken = request.cookies?.[ADMIN_COOKIE_NAME];
  const authHeader = request.headers.authorization;
  const bearerToken = authHeader?.startsWith("Bearer ")
    ? authHeader.slice(7).trim()
    : null;

  const token = cookieToken || bearerToken;
  if (!token) return null;

  try {
    const decoded = verifySessionJwt(token);
    if (!decoded || !decoded.id || !["superadmin", "admin", "manager"].includes(decoded.role)) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

/** Returns the signed-in admin, or sends 401 and returns null */
function requireAdmin(request, reply) {
  const admin = getAuthenticatedAdmin(request);
  if (!admin) {
    reply.status(401);
    reply.send({ success: false, message: "Unauthorized admin request." });
    return null;
  }
  return admin;
}

/**
 * Verify a candidate password against the stored scrypt hash string: scrypt:<saltHex>:<hashHex>
 */
function verifyPassword(candidatePassword, storedHash) {
  if (!candidatePassword || !storedHash || typeof storedHash !== "string") {
    return false;
  }
  const parts = storedHash.split(":");
  if (parts.length !== 3 || parts[0] !== "scrypt") {
    return false;
  }
  const saltHex = parts[1];
  const expectedHashHex = parts[2];
  const expectedBuffer = Buffer.from(expectedHashHex, "hex");

  const derivedBuffer = crypto.scryptSync(candidatePassword, saltHex, 64);
  return (
    expectedBuffer.length === derivedBuffer.length &&
    crypto.timingSafeEqual(expectedBuffer, derivedBuffer)
  );
}

/**
 * Fastify plugin for Admin Authentication and Administration routes backed by PostgreSQL
 * @param {import('fastify').FastifyInstance} fastify
 */
async function adminRoutes(fastify) {
  // Rate limiter specifically for admin login attempts (5 attempts per minute per IP)
  const adminLoginRateLimit = {
    config: {
      rateLimit: {
        max: 5,
        timeWindow: "1 minute",
        errorResponseBuilder: (request, context) => ({
          success: false,
          statusCode: 429,
          message: `Too many failed admin login attempts. Please wait ${Math.ceil(context.ttl / 1000)} seconds before trying again.`,
        }),
      },
    },
  };

  // POST /api/admin/login - Authenticate admin against public.admin_users in PostgreSQL
  fastify.post("/login", adminLoginRateLimit, async (request, reply) => {
    try {
      const { email: rawEmail, password } = request.body || {};
      const email = normalizeEmail(rawEmail);

      if (!email || !password || typeof password !== "string") {
        reply.status(400);
        return {
          success: false,
          message: "Please enter your admin email and password.",
        };
      }

      // 1. Query the database for the active admin user
      const { rows } = await db.query(
        `
        SELECT id, email, password_hash, full_name, role, is_active
        FROM public.admin_users
        WHERE LOWER(email) = LOWER($1)
        LIMIT 1
        `,
        [email]
      );

      if (rows.length === 0) {
        request.log.warn({ email, ip: request.ip }, "Admin login failed: Email not found.");
        reply.status(401);
        return {
          success: false,
          message: "Invalid admin email or password.",
        };
      }

      const adminUser = rows[0];

      if (!adminUser.is_active) {
        request.log.warn({ email, ip: request.ip }, "Admin login blocked: Account deactivated.");
        reply.status(403);
        return {
          success: false,
          message: "This admin account is deactivated. Please contact the administrator.",
        };
      }

      // 2. Constant-time salted scrypt password verification
      const isPasswordValid = verifyPassword(password, adminUser.password_hash);
      if (!isPasswordValid) {
        request.log.warn({ email, ip: request.ip }, "Admin login failed: Password mismatch.");
        reply.status(401);
        return {
          success: false,
          message: "Invalid admin email or password.",
        };
      }

      // 3. Update last_login_at timestamp in PostgreSQL
      await db.query(
        "UPDATE public.admin_users SET last_login_at = NOW(), updated_at = NOW() WHERE id = $1",
        [adminUser.id]
      );

      // 4. Issue admin JWT session token
      const adminPayload = {
        id: adminUser.id,
        email: adminUser.email,
        fullName: adminUser.full_name,
        role: adminUser.role,
        issuedAt: Date.now(),
      };
      const token = signSessionJwt(adminPayload, "7d");

      // 5. Attach secure httpOnly cookie
      const isProduction = process.env.NODE_ENV === "production";
      reply.setCookie(ADMIN_COOKIE_NAME, token, {
        path: "/",
        httpOnly: true,
        secure: isProduction,
        sameSite: isProduction ? "strict" : "lax",
        maxAge: 7 * 24 * 60 * 60, // 7 days
      });

      return {
        success: true,
        admin: {
          id: adminUser.id,
          email: adminUser.email,
          fullName: adminUser.full_name,
          role: adminUser.role,
          token,
        },
      };
    } catch (err) {
      request.log.error(err);
      reply.status(500);
      const isDbTimeout =
        err.message?.includes("Connection terminated") ||
        err.message?.includes("connection timeout") ||
        err.message?.includes("ETIMEDOUT");

      return {
        success: false,
        message: isDbTimeout
          ? "Database connection timed out. If on a college or restricted Wi-Fi network, port 6543 is blocked — please switch to mobile hotspot."
          : "An internal database or authentication error occurred.",
        error: err.message,
      };
    }
  });

  // GET /api/admin/me - Verify current admin session against PostgreSQL
  fastify.get("/me", async (request, reply) => {
    try {
      const cookieToken = request.cookies?.[ADMIN_COOKIE_NAME];
      const authHeader = request.headers.authorization;
      const bearerToken = authHeader?.startsWith("Bearer ")
        ? authHeader.slice(7).trim()
        : null;

      const token = cookieToken || bearerToken;
      if (!token) {
        reply.status(401);
        return { success: false, message: "Unauthenticated admin session." };
      }

      const decoded = verifySessionJwt(token);
      if (!decoded || !decoded.id || !["superadmin", "admin", "manager"].includes(decoded.role)) {
        reply.status(401);
        return { success: false, message: "Invalid or expired admin session token." };
      }

      // Verify that the user still exists and remains active in PostgreSQL
      const { rows } = await db.query(
        "SELECT id, email, full_name, role, is_active FROM public.admin_users WHERE id = $1 LIMIT 1",
        [decoded.id]
      );

      if (rows.length === 0 || !rows[0].is_active) {
        reply.clearCookie(ADMIN_COOKIE_NAME, { path: "/" });
        reply.status(401);
        return { success: false, message: "Admin account no longer active." };
      }

      const user = rows[0];
      return {
        success: true,
        admin: {
          id: user.id,
          email: user.email,
          fullName: user.full_name,
          role: user.role,
        },
      };
    } catch (err) {
      reply.status(401);
      return { success: false, message: "Session expired or invalid." };
    }
  });

  // POST /api/admin/logout - Clear admin session cookie
  fastify.post("/logout", async (request, reply) => {
    reply.clearCookie(ADMIN_COOKIE_NAME, { path: "/" });
    return { success: true, message: "Logged out successfully." };
  });

  // GET /api/admin/customers - List all registered customers from PostgreSQL with decrypted contact info
  fastify.get("/customers", async (request, reply) => {
    const admin = getAuthenticatedAdmin(request);
    if (!admin) {
      reply.status(401);
      return { success: false, message: "Unauthorized admin request." };
    }

    try {
      const customersRes = await db.query(`
        SELECT c.id, c.full_name, c.phone_encrypted, c.email_encrypted, c.is_phone_verified,
               c.status, c.segment, c.notes, c.created_at,
               COALESCE(COUNT(o.id), 0)::int AS order_count,
               COALESCE(SUM(o.total_amount), 0)::numeric AS total_spent
        FROM public.customers c
        LEFT JOIN public.orders o ON o.customer_id = c.id
        GROUP BY c.id
        ORDER BY c.created_at DESC
      `);

      const addressesRes = await db.query(`
        SELECT id, customer_id, label, recipient_name, phone_encrypted, address_line1, address_line2, city, state, pincode
        FROM public.customer_addresses
        ORDER BY is_default DESC, created_at DESC
      `);

      const addressesByCustomer = new Map();
      for (const addr of addressesRes.rows) {
        if (!addressesByCustomer.has(addr.customer_id)) {
          addressesByCustomer.set(addr.customer_id, []);
        }
        const fullAddress = [addr.address_line1, addr.address_line2, addr.city, addr.state, addr.pincode].filter(Boolean).join(", ");
        addressesByCustomer.get(addr.customer_id).push({
          label: addr.label || "Home",
          address: fullAddress || "Address on file",
        });
      }

      const formatted = customersRes.rows.map((row) => {
        let phone = "";
        let email = "";
        try {
          phone = row.phone_encrypted ? decryptPII(row.phone_encrypted) : "";
        } catch {
          phone = "";
        }
        try {
          email = row.email_encrypted ? decryptPII(row.email_encrypted) : "";
        } catch {
          email = "";
        }

        const rawName = row.full_name || (email ? email.split("@")[0] : phone ? `Customer (${phone.slice(-4)})` : "Verified Customer");
        const name = rawName.charAt(0).toUpperCase() + rawName.slice(1);
        const initials = name
          .split(" ")
          .map((w) => w[0])
          .join("")
          .slice(0, 2)
          .toUpperCase() || "CU";

        return {
          id: row.id,
          name,
          email: email || "Not provided",
          mobile: phone || "Not provided",
          joined: new Date(row.created_at).toLocaleDateString("en-IN", {
            day: "numeric",
            month: "short",
            year: "numeric",
          }),
          orders: Number(row.order_count) || 0,
          spent: Number(row.total_spent) || 0,
          segment: row.segment || "Retail",
          initials,
          status: row.status || (row.is_phone_verified ? "Active" : "Active"),
          addresses: addressesByCustomer.get(row.id) || [],
          notes: row.notes || "Registered customer via storefront phone verification.",
          recentActivity: [
            {
              label: "Account registered",
              date: new Date(row.created_at).toLocaleDateString("en-IN", {
                day: "numeric",
                month: "short",
                year: "numeric",
              }),
            },
          ],
        };
      });

      return { success: true, count: formatted.length, data: formatted };
    } catch (err) {
      request.log.error(err);
      reply.status(500);
      return { success: false, message: "Failed to fetch customers", error: err.message };
    }
  });

  // PATCH /api/admin/customers/:id - Update customer notes, segment, or status
  fastify.patch("/customers/:id", async (request, reply) => {
    const admin = getAuthenticatedAdmin(request);
    if (!admin) {
      reply.status(401);
      return { success: false, message: "Unauthorized admin request." };
    }

    const { id } = request.params;
    const { status, notes, segment } = request.body || {};

    try {
      const updates = [];
      const values = [];
      let idx = 1;

      if (status !== undefined) {
        updates.push(`status = $${idx++}`);
        values.push(status);
      }
      if (notes !== undefined) {
        updates.push(`notes = $${idx++}`);
        values.push(notes);
      }
      if (segment !== undefined) {
        updates.push(`segment = $${idx++}`);
        values.push(segment);
      }

      if (updates.length === 0) {
        return { success: true, message: "No changes requested." };
      }

      updates.push(`updated_at = NOW()`);
      values.push(id);

      const query = `
        UPDATE public.customers
        SET ${updates.join(", ")}
        WHERE id = $${idx}
        RETURNING id, status, notes, segment
      `;

      const { rows } = await db.query(query, values);
      if (rows.length === 0) {
        reply.status(404);
        return { success: false, message: "Customer not found." };
      }

      return { success: true, customer: rows[0] };
    } catch (err) {
      request.log.error(err);
      reply.status(500);
      return { success: false, message: "Failed to update customer." };
    }
  });

  // =========================================================================
  // ADMIN PRODUCTS MANAGEMENT
  // =========================================================================

  // GET /api/admin/products - List all products with admin metadata
  fastify.get("/products", async (request, reply) => {
    if (!requireAdmin(request, reply)) return reply;
    try {
      const { rows } = await db.query(`
        SELECT * FROM public.products
        ORDER BY updated_at DESC, created_at DESC
      `);

      const formatted = rows.map((r) => {
        const extra = r.extra_meta || {};
        return {
          id: r.id,
          name: r.name,
          category: r.category,
          subcategory: extra.subcategory || "General",
          sku: r.sku || extra.sku || r.id,
          price: Number(r.price) || 0,
          salePrice: Number(r.compare_at) || 0,
          inventory: Number(r.stock_quantity) || 0,
          status: r.availability || "In stock",
          publication: r.publication_status || "Published",
          brand: r.brand || extra.brand || "HCS Studio",
          accent: extra.accent || "#c5d6c3",
          initials: r.name.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase() || "HC",
          shortDescription: extra.shortDescription || r.description?.slice(0, 160) || "",
          description: r.description || "",
          tax: extra.tax || "GST 18%",
          lowStockThreshold: extra.lowStockThreshold ?? 2,
          weight: extra.weight || "",
          dimensions: r.size || extra.dimensions || "",
          // Admin works with { name: value }; some rows store a list of { label, value }
          specs: Array.isArray(r.specs)
            ? Object.fromEntries(r.specs.filter((x) => x && x.label).map((x) => [String(x.label), String(x.value ?? "")]))
            : r.specs && typeof r.specs === "object" ? r.specs : {},
          featured: Boolean(r.is_featured),
          bestseller: Boolean(extra.bestseller),
          newArrival: Boolean(extra.newArrival),
          seoTitle: extra.seoTitle || r.name,
          seoDescription: extra.seoDescription || r.description?.slice(0, 160) || "",
          slug: r.slug,
          imageCount: Array.isArray(r.gallery) ? r.gallery.length : 1,
          images: Array.isArray(r.gallery) && r.gallery.length > 0 ? r.gallery : [r.image],
          primaryImage: r.image,
          productType: r.type === "table" ? "Physical Product" : extra.productType || "Physical Product",
          collection: extra.collection || "",
          feeMode: extra.feeMode || "on_top",
          platformFeeType: extra.platformFeeType || "Percentage",
          platformFeeValue: extra.platformFeeValue ?? 5,
          trackStock: extra.trackStock !== false,
          allowBackorders: Boolean(extra.allowBackorders),
          minOrderQuantity: extra.minOrderQuantity || 1,
          variants: extra.variants || [],
          customSpecs: extra.customSpecs || [],
          shippingSkip: Boolean(extra.shippingSkip),
          shippingClass: extra.shippingClass || "Standard",
          deliveryType: extra.deliveryType || "Standard Delivery",
          shippingCharges: extra.shippingCharges || "Fixed Charge",
          installationRequired: Boolean(extra.installationRequired),
          installationType: extra.installationType || "",
          warrantyInfo: extra.warrantyInfo || "",
          returnEligibility: extra.returnEligibility || "",
          measurementUnit: extra.measurementUnit || "cm",
          packageLength: extra.packageLength || "",
          packageWidth: extra.packageWidth || "",
          packageHeight: extra.packageHeight || "",
          focusKeyword: extra.focusKeyword || "",
          canonicalUrl: extra.canonicalUrl || "",
          createdAt: r.created_at,
          updatedAt: r.updated_at,
        };
      });

      return { success: true, count: formatted.length, data: formatted };
    } catch (err) {
      request.log.error(err);
      reply.status(500);
      return { success: false, message: "Failed to fetch products", error: err.message };
    }
  });

  // POST /api/admin/products - Create or update a product in PostgreSQL
  fastify.post("/products", async (request, reply) => {
    if (!requireAdmin(request, reply)) return reply;
    try {
      const prod = request.body || {};
      if (!prod.name || !prod.name.trim()) {
        reply.status(400);
        return { success: false, message: "Product name is required" };
      }
      if (!prod.sku || !prod.sku.trim()) {
        reply.status(400);
        return { success: false, message: "Unique SKU is required" };
      }

      const id = prod.id || `prod-${Date.now()}`;
      const baseSlug = prod.slug?.trim() || prod.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
      const name = prod.name.trim();
      const sku = prod.sku.trim().toUpperCase();
      const brand = prod.brand || "HCS Studio";
      const category = prod.category || "Tables";
      const type = category.toLowerCase().includes("table") ? "table" : "accessory";
      const size = prod.dimensions || prod.size || "Standard";
      const price = Number(prod.price) || 0;
      const compare_at = Number(prod.salePrice) || null;
      const image = prod.primaryImage || prod.images?.[0] || prod.image || "/images/products/featured-table-12ft.jpg";
      const gallery = JSON.stringify(prod.images || [image]);
      const badge = prod.featured ? "Featured" : prod.bestseller ? "Best Seller" : prod.newArrival ? "New Arrival" : null;
      const availability = prod.status || "In stock";
      const description = prod.description || prod.shortDescription || "";
      const details = JSON.stringify(Array.isArray(prod.details) ? prod.details : []);
      const specs = JSON.stringify(typeof prod.specs === "object" ? prod.specs : {});
      const tags = [prod.category, prod.brand, prod.productType].filter(Boolean);
      const stock_quantity = Number(prod.inventory) || 0;
      const is_featured = Boolean(prod.featured);
      const publication_status = prod.publication || "Published";

      // Prevent duplicate slug collision with a different product ID
      let slug = baseSlug;
      const slugCheck = await db.query(
        "SELECT id FROM public.products WHERE slug = $1 AND id != $2 LIMIT 1",
        [slug, id]
      );
      if (slugCheck.rows.length > 0) {
        slug = `${baseSlug}-${Date.now().toString().slice(-4)}`;
      }

      const extra_meta = JSON.stringify({
        subcategory: prod.subcategory,
        shortDescription: prod.shortDescription,
        tax: prod.tax,
        lowStockThreshold: prod.lowStockThreshold,
        weight: prod.weight,
        dimensions: prod.dimensions,
        productType: prod.productType,
        collection: prod.collection,
        feeMode: prod.feeMode,
        platformFeeType: prod.platformFeeType,
        platformFeeValue: prod.platformFeeValue,
        trackStock: prod.trackStock,
        allowBackorders: prod.allowBackorders,
        minOrderQuantity: prod.minOrderQuantity,
        variants: prod.variants,
        customSpecs: prod.customSpecs,
        shippingSkip: prod.shippingSkip,
        shippingClass: prod.shippingClass,
        deliveryType: prod.deliveryType,
        shippingCharges: prod.shippingCharges,
        installationRequired: prod.installationRequired,
        installationType: prod.installationType,
        warrantyInfo: prod.warrantyInfo,
        returnEligibility: prod.returnEligibility,
        measurementUnit: prod.measurementUnit,
        packageLength: prod.packageLength,
        packageWidth: prod.packageWidth,
        packageHeight: prod.packageHeight,
        seoTitle: prod.seoTitle,
        seoDescription: prod.seoDescription,
        focusKeyword: prod.focusKeyword,
        canonicalUrl: prod.canonicalUrl,
        bestseller: prod.bestseller,
        newArrival: prod.newArrival,
      });

      const upsertQuery = `
        INSERT INTO public.products (
          id, slug, name, sku, brand, category, type, size, price, compare_at,
          image, gallery, badge, availability, description, details, specs,
          tags, stock_quantity, is_featured, publication_status, extra_meta,
          updated_at
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $7, $8, $9, $10,
          $11, $12, $13, $14, $15, $16, $17,
          $18, $19, $20, $21, $22,
          NOW()
        )
        ON CONFLICT (id) DO UPDATE SET
          slug = EXCLUDED.slug,
          name = EXCLUDED.name,
          sku = EXCLUDED.sku,
          brand = EXCLUDED.brand,
          category = EXCLUDED.category,
          type = EXCLUDED.type,
          size = EXCLUDED.size,
          price = EXCLUDED.price,
          compare_at = EXCLUDED.compare_at,
          image = EXCLUDED.image,
          gallery = EXCLUDED.gallery,
          badge = EXCLUDED.badge,
          availability = EXCLUDED.availability,
          description = EXCLUDED.description,
          details = EXCLUDED.details,
          specs = EXCLUDED.specs,
          tags = EXCLUDED.tags,
          stock_quantity = EXCLUDED.stock_quantity,
          is_featured = EXCLUDED.is_featured,
          publication_status = EXCLUDED.publication_status,
          extra_meta = EXCLUDED.extra_meta,
          updated_at = NOW()
        RETURNING *;
      `;

      const values = [
        id, slug, name, sku, brand, category, type, size, price, compare_at,
        image, gallery, badge, availability, description, details, specs,
        tags, stock_quantity, is_featured, publication_status, extra_meta,
      ];

      const { rows } = await db.query(upsertQuery, values);
      request.log.info({ productId: rows[0].id, name: rows[0].name, status: publication_status }, "Product saved to PostgreSQL");
      return { success: true, product: rows[0] };
    } catch (err) {
      request.log.error(err);
      reply.status(500);
      return { success: false, message: "Failed to save product", error: err.message };
    }
  });

  // DELETE /api/admin/products/:id - Delete product from PostgreSQL
  fastify.delete("/products/:id", async (request, reply) => {
    if (!requireAdmin(request, reply)) return reply;
    const { id } = request.params;
    try {
      const { rowCount } = await db.query("DELETE FROM public.products WHERE id = $1", [id]);
      if (rowCount === 0) {
        reply.status(404);
        return { success: false, message: "Product not found" };
      }
      return { success: true, message: "Product deleted" };
    } catch (err) {
      request.log.error(err);
      reply.status(500);
      return { success: false, message: "Failed to delete product", error: err.message };
    }
  });

  // =========================================================================
  // HOMEPAGE BANNERS & SECTION ORDER (no CMS: fixed spots, fixed sections)
  // =========================================================================

  // GET /api/admin/site - Everything the Banners and Homepage layout screens need
  fastify.get("/site", async (request, reply) => {
    if (!requireAdmin(request, reply)) return reply;
    const [banners, layout] = await Promise.all([
      db.query("SELECT * FROM public.site_banners ORDER BY placement, position, created_at"),
      db.query("SELECT value FROM public.site_settings WHERE key = 'homepage_layout' LIMIT 1"),
    ]);
    return {
      success: true,
      data: {
        banners: banners.rows.map(toApiBanner),
        layout: validateLayout(layout.rows[0]?.value ?? []).layout,
        sections: SECTIONS,
        themes: THEMES,
      },
    };
  });

  const fromApi = (b = {}) => ({
    placement: b.placement,
    position: b.position,
    is_active: b.isActive,
    kicker: b.kicker,
    title: b.title,
    highlight: b.highlight,
    subtitle: b.subtitle,
    cta_label: b.ctaLabel,
    cta_href: b.ctaHref,
    cta2_label: b.cta2Label,
    cta2_href: b.cta2Href,
    image: b.image,
    image_alt: b.imageAlt,
    theme: b.theme,
    custom_color: b.customColor,
  });

  // PUT /api/admin/site/banners/:id - Edit a banner
  fastify.put("/site/banners/:id", async (request, reply) => {
    if (!requireAdmin(request, reply)) return reply;
    const { id } = request.params;
    const existing = await db.query("SELECT placement FROM public.site_banners WHERE id = $1", [id]);
    if (!existing.rows.length) {
      reply.status(404);
      return { success: false, message: "Banner not found" };
    }
    // A banner's spot never changes; only its content and look
    const { banner, error } = validateBanner({ ...fromApi(request.body), placement: existing.rows[0].placement });
    if (error) {
      reply.status(400);
      return { success: false, message: error };
    }
    const sets = BANNER_COLUMNS.map((c, i) => `${c} = $${i + 2}`).join(", ");
    const { rows } = await db.query(
      `UPDATE public.site_banners SET ${sets}, updated_at = NOW() WHERE id = $1 RETURNING *`,
      [id, ...BANNER_COLUMNS.map((c) => banner[c])]
    );
    return { success: true, data: toApiBanner(rows[0]) };
  });

  // POST /api/admin/site/banners - Add a promo slide (hero and statement are single spots)
  fastify.post("/site/banners", async (request, reply) => {
    if (!requireAdmin(request, reply)) return reply;
    const { banner, error } = validateBanner({ ...fromApi(request.body), placement: "promo" });
    if (error) {
      reply.status(400);
      return { success: false, message: error };
    }
    const count = await db.query("SELECT COUNT(*)::int AS n FROM public.site_banners WHERE placement = 'promo'");
    if (count.rows[0].n >= 12) {
      reply.status(400);
      return { success: false, message: "Up to 12 promo banners are allowed" };
    }
    const next = await db.query("SELECT COALESCE(MAX(position), -1) + 1 AS p FROM public.site_banners WHERE placement = 'promo'");
    banner.position = next.rows[0].p;
    const id = `promo-${Date.now().toString(36)}`;
    const cols = ["id", ...BANNER_COLUMNS];
    const { rows } = await db.query(
      `INSERT INTO public.site_banners (${cols.join(", ")}) VALUES (${cols.map((_, i) => `$${i + 1}`).join(", ")}) RETURNING *`,
      [id, ...BANNER_COLUMNS.map((c) => banner[c])]
    );
    reply.status(201);
    return { success: true, data: toApiBanner(rows[0]) };
  });

  // DELETE /api/admin/site/banners/:id - Remove a promo slide
  fastify.delete("/site/banners/:id", async (request, reply) => {
    if (!requireAdmin(request, reply)) return reply;
    const { rowCount } = await db.query(
      "DELETE FROM public.site_banners WHERE id = $1 AND placement = 'promo'",
      [request.params.id]
    );
    if (!rowCount) {
      reply.status(404);
      return { success: false, message: "Only promo banners can be deleted" };
    }
    return { success: true };
  });

  // PUT /api/admin/site/banners-order - New order of the promo slides: { ids: [...] }
  fastify.put("/site/banners-order", async (request, reply) => {
    if (!requireAdmin(request, reply)) return reply;
    const ids = Array.isArray(request.body?.ids) ? request.body.ids.filter((x) => typeof x === "string").slice(0, 50) : [];
    if (!ids.length) {
      reply.status(400);
      return { success: false, message: "Send the banner ids in their new order" };
    }
    const client = await db.pool.connect();
    try {
      await client.query("BEGIN");
      for (let i = 0; i < ids.length; i++) {
        await client.query(
          "UPDATE public.site_banners SET position = $1, updated_at = NOW() WHERE id = $2 AND placement = 'promo'",
          [i, ids[i]]
        );
      }
      await client.query("COMMIT");
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
    return { success: true };
  });

  // PUT /api/admin/site/layout - Homepage section order and visibility
  fastify.put("/site/layout", async (request, reply) => {
    if (!requireAdmin(request, reply)) return reply;
    const { layout, error } = validateLayout(request.body?.layout);
    if (error) {
      reply.status(400);
      return { success: false, message: error };
    }
    await db.query(
      `INSERT INTO public.site_settings (key, value, updated_at) VALUES ('homepage_layout', $1::jsonb, NOW())
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
      [JSON.stringify(layout)]
    );
    return { success: true, data: { layout } };
  });

  // =========================================================================
  // ORDERS
  // =========================================================================

  const ORDER_FLOW = ["placed", "confirmed", "processing", "shipped", "delivered"];
  const ORDER_STATUSES = [...ORDER_FLOW, "cancelled"];
  const PAYMENT_STATUSES = ["pending", "paid", "failed", "refunded"];
  const safeDecrypt = (v) => {
    if (!v) return "";
    try {
      return decryptPII(v) || "";
    } catch {
      return "";
    }
  };
  const orderOut = (o, items) => ({
    id: o.id,
    orderNumber: o.order_number,
    customerId: o.customer_id,
    customerName: o.customer_name,
    customerEmail: safeDecrypt(o.customer_email),
    customerPhone: safeDecrypt(o.customer_phone),
    shippingAddress: o.shipping_address || {},
    subtotal: Number(o.subtotal),
    tax: Number(o.tax || 0),
    shippingCharge: Number(o.shipping_charge || 0),
    total: Number(o.total_amount),
    paymentMethod: o.payment_method,
    paymentStatus: o.payment_status,
    orderStatus: o.order_status,
    courier: o.courier,
    trackingNumber: o.tracking_number,
    statusHistory: o.status_history || [],
    notes: o.notes,
    createdAt: o.created_at,
    updatedAt: o.updated_at,
    itemCount: items ? items.reduce((n, i) => n + Number(i.quantity), 0) : Number(o.item_count || 0),
    items: items
      ? items.map((i) => ({
          id: i.id,
          productId: i.product_id,
          name: i.product_name,
          image: i.product_image,
          unitPrice: Number(i.unit_price),
          quantity: Number(i.quantity),
          total: Number(i.total_price),
        }))
      : undefined,
  });

  // GET /api/admin/orders?status=&q=
  fastify.get("/orders", async (request, reply) => {
    if (!requireAdmin(request, reply)) return reply;
    const { status, q } = request.query || {};
    const params = [];
    const where = [];
    if (status && ORDER_STATUSES.includes(status)) {
      params.push(status);
      where.push(`o.order_status = $${params.length}`);
    }
    if (q && String(q).trim()) {
      params.push(`%${String(q).trim().slice(0, 60)}%`);
      where.push(`(o.order_number ILIKE $${params.length} OR o.customer_name ILIKE $${params.length})`);
    }
    const { rows } = await db.query(
      `SELECT o.*, COALESCE(SUM(i.quantity), 0) AS item_count
         FROM public.orders o
         LEFT JOIN public.order_items i ON i.order_id = o.id
        ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
        GROUP BY o.id
        ORDER BY o.created_at DESC
        LIMIT 500`,
      params
    );
    const counts = await db.query("SELECT order_status, COUNT(*)::int AS n FROM public.orders GROUP BY order_status");
    return {
      success: true,
      data: rows.map((o) => orderOut(o)),
      counts: Object.fromEntries(counts.rows.map((r) => [r.order_status, r.n])),
    };
  });

  // GET /api/admin/orders/:id
  fastify.get("/orders/:id", async (request, reply) => {
    if (!requireAdmin(request, reply)) return reply;
    const { rows } = await db.query("SELECT * FROM public.orders WHERE id::text = $1 OR order_number = $1 LIMIT 1", [request.params.id]);
    if (!rows.length) {
      reply.status(404);
      return { success: false, message: "Order not found" };
    }
    const items = await db.query("SELECT * FROM public.order_items WHERE order_id = $1", [rows[0].id]);
    return { success: true, data: orderOut(rows[0], items.rows) };
  });

  // PATCH /api/admin/orders/:id  { orderStatus?, paymentStatus?, courier?, trackingNumber? }
  fastify.patch("/orders/:id", async (request, reply) => {
    const admin = requireAdmin(request, reply);
    if (!admin) return reply;
    const body = request.body || {};
    const client = await db.pool.connect();
    try {
      await client.query("BEGIN");
      const { rows } = await client.query("SELECT * FROM public.orders WHERE id::text = $1 FOR UPDATE", [request.params.id]);
      if (!rows.length) {
        await client.query("ROLLBACK");
        reply.status(404);
        return { success: false, message: "Order not found" };
      }
      const order = rows[0];
      const history = Array.isArray(order.status_history) ? [...order.status_history] : [];
      let orderStatus = order.order_status;
      let paymentStatus = order.payment_status;

      if (body.orderStatus !== undefined && body.orderStatus !== order.order_status) {
        if (!ORDER_STATUSES.includes(body.orderStatus)) {
          await client.query("ROLLBACK");
          reply.status(400);
          return { success: false, message: "Unknown order status" };
        }
        if (order.order_status === "cancelled" || order.order_status === "delivered") {
          await client.query("ROLLBACK");
          reply.status(400);
          return { success: false, message: `This order is already ${order.order_status}.` };
        }
        if (body.orderStatus !== "cancelled" && ORDER_FLOW.indexOf(body.orderStatus) < ORDER_FLOW.indexOf(order.order_status)) {
          await client.query("ROLLBACK");
          reply.status(400);
          return { success: false, message: "An order can only move forward." };
        }
        // Cancelling puts the stock back (made-to-order items never took any)
        if (body.orderStatus === "cancelled") {
          await client.query(
            `UPDATE public.products p
                SET stock_quantity = p.stock_quantity + i.quantity, updated_at = NOW()
               FROM public.order_items i
              WHERE i.order_id = $1 AND p.id = i.product_id AND p.availability <> 'Made to order'`,
            [order.id]
          );
        }
        orderStatus = body.orderStatus;
        history.push({ status: orderStatus, at: new Date().toISOString(), by: admin.email || "admin" });
      }

      if (body.paymentStatus !== undefined && body.paymentStatus !== order.payment_status) {
        if (!PAYMENT_STATUSES.includes(body.paymentStatus)) {
          await client.query("ROLLBACK");
          reply.status(400);
          return { success: false, message: "Unknown payment status" };
        }
        paymentStatus = body.paymentStatus;
        history.push({ status: `payment:${paymentStatus}`, at: new Date().toISOString(), by: admin.email || "admin" });
      }

      const clip = (v, n) => (v === undefined ? undefined : v === null || v === "" ? null : String(v).trim().slice(0, n));
      const courier = clip(body.courier, 60);
      const tracking = clip(body.trackingNumber, 80);

      const updated = await client.query(
        `UPDATE public.orders
            SET order_status = $2, payment_status = $3,
                courier = COALESCE($4, courier), tracking_number = COALESCE($5, tracking_number),
                status_history = $6::jsonb, updated_at = NOW()
          WHERE id = $1
          RETURNING *`,
        [order.id, orderStatus, paymentStatus, courier === undefined ? null : courier, tracking === undefined ? null : tracking, JSON.stringify(history)]
      );
      // Allow clearing courier / tracking explicitly
      if (body.courier === "" || body.trackingNumber === "") {
        await client.query(
          `UPDATE public.orders SET courier = CASE WHEN $2 THEN NULL ELSE courier END,
                  tracking_number = CASE WHEN $3 THEN NULL ELSE tracking_number END WHERE id = $1`,
          [order.id, body.courier === "", body.trackingNumber === ""]
        );
      }
      await client.query("COMMIT");
      const items = await db.query("SELECT * FROM public.order_items WHERE order_id = $1", [order.id]);
      const fresh = await db.query("SELECT * FROM public.orders WHERE id = $1", [order.id]);
      return { success: true, data: orderOut(fresh.rows[0] || updated.rows[0], items.rows) };
    } catch (err) {
      await client.query("ROLLBACK");
      request.log.error(err);
      reply.status(500);
      return { success: false, message: "Couldn't update the order" };
    } finally {
      client.release();
    }
  });

  // =========================================================================
  // DASHBOARD
  // =========================================================================

  // GET /api/admin/stats
  fastify.get("/stats", async (request, reply) => {
    if (!requireAdmin(request, reply)) return reply;
    const [totals, last30, prev30, byDay, lowStock, recent, customers, enquiries] = await Promise.all([
      db.query(`SELECT COUNT(*)::int AS orders,
                       COALESCE(SUM(total_amount) FILTER (WHERE order_status <> 'cancelled'), 0)::float AS revenue,
                       COALESCE(SUM(total_amount) FILTER (WHERE payment_status = 'paid'), 0)::float AS paid,
                       COUNT(*) FILTER (WHERE order_status IN ('placed', 'confirmed', 'processing'))::int AS to_fulfil
                  FROM public.orders`),
      db.query(`SELECT COUNT(*)::int AS orders, COALESCE(SUM(total_amount), 0)::float AS revenue
                  FROM public.orders WHERE order_status <> 'cancelled' AND created_at >= NOW() - INTERVAL '30 days'`),
      db.query(`SELECT COUNT(*)::int AS orders, COALESCE(SUM(total_amount), 0)::float AS revenue
                  FROM public.orders WHERE order_status <> 'cancelled'
                   AND created_at >= NOW() - INTERVAL '60 days' AND created_at < NOW() - INTERVAL '30 days'`),
      db.query(`SELECT to_char(d::date, 'YYYY-MM-DD') AS day,
                       COALESCE(SUM(o.total_amount), 0)::float AS revenue, COUNT(o.id)::int AS orders
                  FROM generate_series(NOW()::date - 29, NOW()::date, '1 day') d
                  LEFT JOIN public.orders o ON o.created_at::date = d::date AND o.order_status <> 'cancelled'
                 GROUP BY d ORDER BY d`),
      db.query(`SELECT id, name, image, stock_quantity, availability FROM public.products
                 WHERE availability <> 'Made to order' AND stock_quantity <= 3
                 ORDER BY stock_quantity ASC LIMIT 6`),
      db.query(`SELECT o.*, COALESCE(SUM(i.quantity), 0) AS item_count FROM public.orders o
                  LEFT JOIN public.order_items i ON i.order_id = o.id
                 GROUP BY o.id ORDER BY o.created_at DESC LIMIT 6`),
      db.query(`SELECT COUNT(*)::int AS total,
                       COUNT(*) FILTER (WHERE created_at >= NOW() - INTERVAL '30 days')::int AS recent
                  FROM public.customers`),
      db.query(`SELECT COUNT(*) FILTER (WHERE status = 'new')::int AS new FROM public.inquiries`),
    ]);
    const t = totals.rows[0];
    const nonCancelled = await db.query("SELECT COUNT(*)::int AS n FROM public.orders WHERE order_status <> 'cancelled'");
    return {
      success: true,
      data: {
        revenue: t.revenue,
        paidRevenue: t.paid,
        orders: t.orders,
        toFulfil: t.to_fulfil,
        averageOrder: nonCancelled.rows[0].n ? t.revenue / nonCancelled.rows[0].n : 0,
        customers: customers.rows[0].total,
        newCustomers30: customers.rows[0].recent,
        newEnquiries: enquiries.rows[0].new,
        last30: last30.rows[0],
        prev30: prev30.rows[0],
        byDay: byDay.rows,
        lowStock: lowStock.rows.map((p) => ({ id: p.id, name: p.name, image: p.image, stock: p.stock_quantity, availability: p.availability })),
        recentOrders: recent.rows.map((o) => orderOut(o)),
      },
    };
  });

  // =========================================================================
  // INVENTORY
  // =========================================================================

  /** Stock number → what the shop shows (made-to-order is set by hand) */
  const availabilityFor = (stock, current) => {
    if (current === "Made to order") return current;
    if (stock <= 0) return "Out of stock";
    if (stock <= 3) return "Low stock";
    return "In stock";
  };

  // PATCH /api/admin/products/:id/stock  { stock?, madeToOrder? }
  fastify.patch("/products/:id/stock", async (request, reply) => {
    if (!requireAdmin(request, reply)) return reply;
    const { stock, madeToOrder } = request.body || {};
    const { rows } = await db.query("SELECT stock_quantity, availability FROM public.products WHERE id = $1", [request.params.id]);
    if (!rows.length) {
      reply.status(404);
      return { success: false, message: "Product not found" };
    }
    let qty = rows[0].stock_quantity ?? 0;
    if (stock !== undefined) {
      const n = Number(stock);
      if (!Number.isInteger(n) || n < 0 || n > 100000) {
        reply.status(400);
        return { success: false, message: "Stock must be a whole number from 0 upwards" };
      }
      qty = n;
    }
    let current = rows[0].availability;
    if (madeToOrder === true) current = "Made to order";
    if (madeToOrder === false && current === "Made to order") current = "In stock";
    const availability = availabilityFor(qty, current);
    const upd = await db.query(
      "UPDATE public.products SET stock_quantity = $2, availability = $3, updated_at = NOW() WHERE id = $1 RETURNING id, name, stock_quantity, availability",
      [request.params.id, qty, availability]
    );
    const r = upd.rows[0];
    return { success: true, data: { id: r.id, name: r.name, stock: r.stock_quantity, availability: r.availability } };
  });

  // =========================================================================
  // ENQUIRIES
  // =========================================================================

  const ENQUIRY_STATUSES = ["new", "contacted", "scheduled_survey", "closed"];

  // GET /api/admin/inquiries?status=
  fastify.get("/inquiries", async (request, reply) => {
    if (!requireAdmin(request, reply)) return reply;
    const { status } = request.query || {};
    const params = [];
    let where = "";
    if (status && ENQUIRY_STATUSES.includes(status)) {
      params.push(status);
      where = "WHERE status = $1";
    }
    const { rows } = await db.query(`SELECT * FROM public.inquiries ${where} ORDER BY created_at DESC LIMIT 500`, params);
    const counts = await db.query("SELECT status, COUNT(*)::int AS n FROM public.inquiries GROUP BY status");
    return {
      success: true,
      data: rows.map((r) => ({
        id: r.id,
        fullName: r.full_name,
        phone: safeDecrypt(r.phone),
        email: safeDecrypt(r.email),
        city: r.city,
        productId: r.product_id,
        productInterest: r.product_interest,
        roomDimensions: r.room_dimensions,
        message: r.message,
        status: r.status,
        createdAt: r.created_at,
        updatedAt: r.updated_at,
      })),
      counts: Object.fromEntries(counts.rows.map((r) => [r.status, r.n])),
    };
  });

  // PATCH /api/admin/inquiries/:id  { status }
  fastify.patch("/inquiries/:id", async (request, reply) => {
    if (!requireAdmin(request, reply)) return reply;
    const { status } = request.body || {};
    if (!ENQUIRY_STATUSES.includes(status)) {
      reply.status(400);
      return { success: false, message: "Unknown enquiry status" };
    }
    const { rowCount } = await db.query("UPDATE public.inquiries SET status = $2, updated_at = NOW() WHERE id::text = $1", [request.params.id, status]);
    if (!rowCount) {
      reply.status(404);
      return { success: false, message: "Enquiry not found" };
    }
    return { success: true, data: { id: request.params.id, status } };
  });
}

module.exports = adminRoutes;
