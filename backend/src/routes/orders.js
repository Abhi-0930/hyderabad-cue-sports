const db = require("../db");
const crypto = require("crypto");
const { optionalAuth, requireAuth } = require("../utils/auth-middleware");
const { encryptPII } = require("../utils/crypto");

/**
 * Fastify plugin for Orders routes with server-side price verification & stock deduction
 * @param {import('fastify').FastifyInstance} fastify
 */
async function ordersRoutes(fastify) {
  // POST /api/orders - Create a new order with server-verified product pricing
  // Checkout is for signed-in customers, so every order belongs to an account
  fastify.post("/", { preHandler: requireAuth }, async (request, reply) => {
    if (reply.sent) return reply;
    const client = await db.pool.connect();
    try {
      const {
        customerName,
        customerEmail,
        customerPhone,
        shippingAddress,
        items,
        paymentMethod = "online",
        notes,
      } = request.body || {};

      const resolvedEmail = customerEmail || request.customer?.email;
      const resolvedPhone = customerPhone || request.customer?.phone;

      // Email is optional: customers who signed up with only a phone can still order
      if (!customerName || !resolvedPhone || !Array.isArray(items) || items.length === 0) {
        reply.status(400);
        return {
          success: false,
          message: "Missing required order fields (customerName, phone, items).",
        };
      }
      if (!["online", "cod", "upi", "bank_transfer"].includes(paymentMethod)) {
        reply.status(400);
        return { success: false, message: "Unknown payment method." };
      }

      const productIds = items.map((item) => item.productId).filter(Boolean);
      if (productIds.length !== items.length) {
        reply.status(400);
        return { success: false, message: "Each order item must specify a valid productId." };
      }

      await client.query("BEGIN");

      // 1. Fetch authoritative prices & stock from PostgreSQL (prevents client-side price tampering)
      const productsRes = await client.query(
        "SELECT id, name, price, image, stock_quantity, availability FROM public.products WHERE id = ANY($1::text[]) FOR UPDATE",
        [productIds]
      );

      const productMap = new Map(productsRes.rows.map((p) => [p.id, p]));

      let serverSubtotal = 0;
      const verifiedItems = [];

      for (const item of items) {
        const product = productMap.get(item.productId);
        const qty = parseInt(item.quantity, 10);

        if (!product) {
          await client.query("ROLLBACK");
          reply.status(404);
          return { success: false, message: `Product not found: ${item.productId}` };
        }

        if (!Number.isInteger(qty) || qty <= 0) {
          await client.query("ROLLBACK");
          reply.status(400);
          return { success: false, message: `Invalid quantity for product: ${product.name}` };
        }

        // Made-to-order products are built after ordering, so they don't need stock
        const madeToOrder = product.availability === "Made to order";
        if (!madeToOrder && product.stock_quantity < qty) {
          await client.query("ROLLBACK");
          reply.status(409);
          return {
            success: false,
            message: `Insufficient stock for ${product.name}. Available: ${product.stock_quantity}`,
          };
        }

        const unitPrice = Number(product.price);
        const lineTotal = unitPrice * qty;
        serverSubtotal += lineTotal;

        verifiedItems.push({
          productId: product.id,
          name: product.name,
          image: product.image,
          unitPrice,
          quantity: qty,
          totalPrice: lineTotal,
          madeToOrder,
        });
      }

      // HCS-<date>-<random>: unique and not guessable from another order's number
      const d = new Date();
      const ymd = `${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
      const orderNumber = `HCS-${ymd}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;

      // 2. Insert parent order linked to customer_id if signed in (encrypting order contact PII)
      const orderResult = await client.query(
        `
        INSERT INTO public.orders (
          order_number, customer_id, customer_name, customer_email, customer_phone,
          shipping_address, subtotal, total_amount, payment_method, notes, status_history
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
        RETURNING id, order_number, subtotal, tax, shipping_charge, total_amount,
                  payment_method, payment_status, order_status, created_at;
        `,
        [
          orderNumber,
          request.customer?.id || null,
          customerName.trim(),
          resolvedEmail ? encryptPII(resolvedEmail) : "",
          encryptPII(resolvedPhone),
          JSON.stringify(shippingAddress || {}),
          serverSubtotal,
          serverSubtotal,
          paymentMethod,
          notes || null,
          JSON.stringify([{ status: "placed", at: new Date().toISOString(), by: "customer" }]),
        ]
      );

      const createdOrder = orderResult.rows[0];

      // 3. Insert order items & decrement inventory stock atomically
      const insertedItems = [];
      for (const item of verifiedItems) {
        const itemRes = await client.query(
          `
          INSERT INTO public.order_items (
            order_id, product_id, product_name, product_image, unit_price, quantity, total_price
          ) VALUES ($1, $2, $3, $4, $5, $6, $7)
          RETURNING *;
          `,
          [
            createdOrder.id,
            item.productId,
            item.name,
            item.image,
            item.unitPrice,
            item.quantity,
            item.totalPrice,
          ]
        );
        insertedItems.push(itemRes.rows[0]);

        if (!item.madeToOrder) {
          await client.query(
            "UPDATE public.products SET stock_quantity = stock_quantity - $1, updated_at = NOW() WHERE id = $2",
            [item.quantity, item.productId]
          );
        }
      }

      // 4. Save customer's full_name during their first checkout if not yet stored
      if (request.customer?.id && !request.customer.fullName && customerName) {
        await client.query(
          "UPDATE public.customers SET full_name = $1, updated_at = NOW() WHERE id = $2",
          [customerName.trim(), request.customer.id]
        );
      }

      await client.query("COMMIT");

      reply.status(201);
      return {
        success: true,
        message: "Order placed successfully",
        order: createdOrder,
        items: insertedItems,
      };
    } catch (err) {
      await client.query("ROLLBACK");
      request.log.error(err);
      reply.status(500);
      return { success: false, message: "Order creation failed. Please try again." };
    } finally {
      client.release();
    }
  });

  // GET /api/orders/:orderNumber - One order, only for the customer who placed it
  fastify.get("/:orderNumber", { preHandler: requireAuth }, async (request, reply) => {
    if (reply.sent) return reply;
    try {
      const { orderNumber } = request.params;
      const orderRes = await db.query(
        `
        SELECT id, order_number, customer_name, shipping_address, subtotal, tax, shipping_charge,
               total_amount, payment_method, payment_status, order_status, courier, tracking_number,
               status_history, created_at, updated_at
        FROM public.orders
        WHERE order_number = $1 AND customer_id = $2
        LIMIT 1
        `,
        [orderNumber, request.customer.id]
      );

      if (orderRes.rows.length === 0) {
        reply.status(404);
        return { success: false, message: "Order not found" };
      }

      const order = orderRes.rows[0];
      const itemsRes = await db.query(
        "SELECT id, product_id, product_name, product_image, unit_price, quantity, total_price FROM public.order_items WHERE order_id = $1",
        [order.id]
      );

      return {
        success: true,
        order: {
          ...order,
          items: itemsRes.rows,
        },
      };
    } catch (err) {
      request.log.error(err);
      reply.status(500);
      return { success: false, message: "Couldn't load the order. Please try again." };
    }
  });
}

module.exports = ordersRoutes;
