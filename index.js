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
    const metadata = session.metadata; 

    try {

      const newOrder = await prisma.order.create({
        data: {
          userEmail: customerEmail,
          totalAmount: session.amount_total / 100, 
          status: "Completed"
        }
      });
      console.log('📦 Order saved to database. ID:', newOrder.id);

      if (metadata && metadata.productId) {
        await prisma.product.update({
          where: { id: metadata.productId },
          data: { stock: { decrement: 1 } } 
        });
        console.log(`📉 Product (${metadata.productId}) stock updated.`);
      }

      await resend.emails.send({
        from: 'onboarding@resend.dev', // Default testing email from Resend
        to: customerEmail,
        subject: 'Order Confirmed! - Quiblo',
        html: `
          <h1>Thank you! Your payment was successful.</h1>
          <p>Order ID: <strong>${newOrder.id}</strong></p>
          <p>Amount Paid: <strong>$${session.amount_total / 100}</strong></p>
          <p>Your order will be shipped shortly.</p>
        `
      });
      console.log('📧 Confirmation email sent to the customer!');

    } catch (error) {
      console.error("❌ Error during database or email operations:", error);
    }
  }
  response.send();
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
  console.log(`🚀 Server is running on port ${PORT} and listening for payments...`);
});