# Quiblo Backend - Production Ready

This project is a NodeJS Webhooks Handler application built with Express, Prisma (MongoDB), Stripe, and Resend.

## Lesson 44: Real-World Deployment & Architecture

### 1. Serverless Concepts

The application structure is designed to follow modern microservices and serverless principles. The webhook handler endpoints can be easily ported into serverless environments like AWS Lambda, Vercel Edge Functions, or Next.js API Routes, allowing them to scale automatically based on incoming payment event traffic without maintaining a 24/7 dedicated server instance.

### 2. CI/CD (Continuous Integration / Continuous Deployment)

To safely ship this application to production environments (such as Render, Heroku, or Vercel):

- **Continuous Integration:** Every pull request triggers automatic build checks to ensure that the Prisma schema compiles successfully with MongoDB.
- **Continuous Deployment:** Merging code into the `main` branch automatically triggers a deployment pipeline that re-generates the Prisma Client (`prisma generate`) and restarts the production environment seamlessly.

## Environment Variables

To deploy this application, copy the `.env.example` file to `.env` and fill in your production credentials.
