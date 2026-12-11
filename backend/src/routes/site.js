const db = require("../db");
const { validateLayout, toApiBanner } = require("../utils/site-content");

/**
 * Public storefront content: active homepage banners and the section order.
 * Read-only; editing happens through /api/admin/site/*.
 * @param {import('fastify').FastifyInstance} fastify
 */
async function siteRoutes(fastify) {
  // GET /api/site/content
  fastify.get("/content", async (request, reply) => {
    const [banners, layout] = await Promise.all([
      db.query(
        `SELECT * FROM public.site_banners WHERE is_active = true ORDER BY placement, position, created_at`
      ),
      db.query(`SELECT value FROM public.site_settings WHERE key = 'homepage_layout' LIMIT 1`),
    ]);

    // Small cache so a busy homepage doesn't hit the database on every view
    reply.header("Cache-Control", "public, max-age=30, stale-while-revalidate=120");
    return {
      success: true,
      data: {
        banners: banners.rows.map(toApiBanner),
        layout: validateLayout(layout.rows[0]?.value ?? []).layout,
      },
    };
  });
}

module.exports = siteRoutes;
