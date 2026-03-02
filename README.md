# Identity Reconciliation API

A backend service built using Node.js, Express, Prisma, and PostgreSQL to identify and consolidate contacts based on email and phone number.

---

## 🚀 Tech Stack

- Node.js
- Express.js
- PostgreSQL
- Prisma ORM

---

## 📌 Features

- Identify contacts using email or phone number
- Merge duplicate contacts
- Maintain primary and secondary relationships
- Return consolidated contact cluster

---

## 📂 API Endpoint

### POST /identify

### Request Body

{
  "email": "string",
  "phoneNumber": "string"
}

### Response Format

{
  "contact": {
    "primaryContatctId": number,
    "emails": [],
    "phoneNumbers": [],
    "secondaryContactIds": []
  }
}

---

## 🛠 How to Run Locally

1. Clone repository

2. Install dependencies

npm install

3. Create .env file

DATABASE_URL=your_postgres_connection_string

4. Run migrations

npx prisma migrate dev

5. Start server

node index.js

## Live Endpoint
POST https://identity-reconciliation-api-9ad4.onrender.com/identify