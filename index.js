require('dotenv').config();
const express = require('express');
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
const { PrismaClient } = require('@prisma/client');
const { Resend } = require('resend');

const app = express();
const prisma = new PrismaClient();
const resend = new Resend(process.env.RESEND_API_KEY);

app.post('/webhook', express.raw({ type: 'application/json' }), async (request, response) => {
  const sig = request.headers['stripe-signature'];
  let event;

  try {
    event = stripe.webhooks.constructEvent(request.body, sig, process.env.STRIPE_WEBHOOK_SECRET);
  } catch (err) {
    console.error(`⚠️ Webhook Signature Verification Failed: ${err.message}`);
    return response.status(400).send(`Webhook Error: ${err.message}`);
  }

  if (event.type === 'checkout.session.completed') {
    const session = event.data.object;
    console.log('✅ Successful payment captured! Session ID:', session.id);

    const customerEmail = session.customer_details?.email || session.receipt_email || 'test@user.com';

    try {

      const lineItems = await stripe.checkout.sessions.listLineItems(session.id);
      console.log(`📦 Retrieved ${lineItems.data.length} items from the purchase session.`);

      const newOrder = await prisma.order.create({
        data: {
          userEmail: customerEmail,
          totalAmount: session.amount_total / 100,
          status: "Completed"
        }
      });
      console.log('📋 Order history saved to database. ID:', newOrder.id);

      for (const item of lineItems.data) {

        const stripeProductId = item.price?.product; 
        const quantityPurchased = item.quantity || 1;

        if (stripeProductId) {

          const targetProduct = await prisma.product.findFirst({
            where: { stripePriceId: stripeProductId }
          });

          if (targetProduct) {
            await prisma.product.update({
              where: { id: targetProduct.id },
              data: { stock: { decrement: quantityPurchased } }
            });
            console.log(`📉 Decremented stock for product ${targetProduct.title} by ${quantityPurchased}.`);
          }
        }
      }

      let emailItemsHtml = lineItems.data.map(item => `
        <li>${item.description} x ${item.quantity} - $${item.amount_total / 100}</li>
      `).join('');

      await resend.emails.send({
        from: 'onboarding@resend.dev',
        to: customerEmail,
        subject: 'Your Quiblo Order Receipt',
        html: `
          <h1>Thank you for your purchase!</h1>
          <p>Order ID: <strong>${newOrder.id}</strong></p>
          <h3>Items Purchased:</h3>
          <ul>${emailItemsHtml}</ul>
          <p>Total Amount Paid: <strong>$${session.amount_total / 100}</strong></p>
          <p>We are preparing your package for shipment.</p>
        `
      });
      console.log('📧 Advanced confirmation email sent to the customer!');

    } catch (error) {
      console.error("❌ Error during advanced webhook operations:", error);
    }
  }

  response.send();
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
  console.log(`🚀 Server (Part 2) is running on port ${PORT} and listening for payments...`);
});