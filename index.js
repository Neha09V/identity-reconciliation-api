const express = require("express");
const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient({
 datasources: { db: { url: process.env.DATABASE_URL } }
});
const app = express();



app.use(express.json());

app.get("/", (req, res) => {
  res.send("Identity Service Running ");
});

app.post("/identify", async (req, res) => {
  try {
    const { email, phoneNumber } = req.body;

    if (!email && !phoneNumber) {
      return res.status(200).json({
        contact: {
          primaryContatctId: null,
          emails: [],
          phoneNumbers: [],
          secondaryContactIds: []
        }
      });
    }

    // Step 1: Find all matching contacts
    let matches = await prisma.contact.findMany({
      where: {
        OR: [
          { email: email || undefined },
          { phoneNumber: phoneNumber || undefined }
        ],
        deletedAt: null
      },
      orderBy: { createdAt: "asc" }
    });

    // CASE 1 → No match → create primary
    if (matches.length === 0) {
      const newPrimary = await prisma.contact.create({
        data: {
          email,
          phoneNumber,
          linkPrecedence: "primary"
        }
      });

      return res.status(200).json({
        contact: {
          primaryContatctId: newPrimary.id,
          emails: [newPrimary.email].filter(Boolean),
          phoneNumbers: [newPrimary.phoneNumber].filter(Boolean),
          secondaryContactIds: []
        }
      });
    }

    // Step 2: Find all involved primary contacts
    let primaryContacts = [];

    for (let contact of matches) {
      if (contact.linkPrecedence === "primary") {
        primaryContacts.push(contact);
      } else {
        const parent = await prisma.contact.findUnique({
          where: { id: contact.linkedId }
        });
        primaryContacts.push(parent);
      }
    }

    // Remove duplicates
    primaryContacts = [
      ...new Map(primaryContacts.map(p => [p.id, p])).values()
    ];

    // Sort by createdAt (oldest first)
    primaryContacts.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));

    const oldestPrimary = primaryContacts[0];

    // Step 3: Convert other primaries to secondary
    for (let i = 1; i < primaryContacts.length; i++) {
      await prisma.contact.update({
        where: { id: primaryContacts[i].id },
        data: {
          linkPrecedence: "secondary",
          linkedId: oldestPrimary.id
        }
      });
    }

    // Step 4: Fetch full consolidated cluster
    const related = await prisma.contact.findMany({
      where: {
        OR: [
          { id: oldestPrimary.id },
          { linkedId: oldestPrimary.id }
        ]
      },
      orderBy: { createdAt: "asc" }
    });

    const emailsSet = new Set();
    const phonesSet = new Set();
    const secondaryIds = [];

    related.forEach(c => {
      if (c.email) emailsSet.add(c.email);
      if (c.phoneNumber) phonesSet.add(c.phoneNumber);
      if (c.linkPrecedence === "secondary")
        secondaryIds.push(c.id);
    });

    // Step 5: If request contains new info → create secondary
    const emailExists = email && emailsSet.has(email);
    const phoneExists = phoneNumber && phonesSet.has(phoneNumber);

    if (!emailExists || !phoneExists) {
      const newSecondary = await prisma.contact.create({
        data: {
          email,
          phoneNumber,
          linkedId: oldestPrimary.id,
          linkPrecedence: "secondary"
        }
      });

      if (email) emailsSet.add(email);
      if (phoneNumber) phonesSet.add(phoneNumber);
      secondaryIds.push(newSecondary.id);
    }

    // Ensure primary info comes first
    const finalEmails = [
      oldestPrimary.email,
      ...Array.from(emailsSet).filter(e => e !== oldestPrimary.email)
    ].filter(Boolean);

    const finalPhones = [
      oldestPrimary.phoneNumber,
      ...Array.from(phonesSet).filter(p => p !== oldestPrimary.phoneNumber)
    ].filter(Boolean);

    return res.status(200).json({
      contact: {
        primaryContatctId: oldestPrimary.id,
        emails: finalEmails,
        phoneNumbers: finalPhones,
        secondaryContactIds: secondaryIds
      }
    });

  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "Internal Server Error" });
  }
});



const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});