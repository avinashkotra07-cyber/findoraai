import { PrismaClient } from "@prisma/client";
import { hashPassword } from "../src/lib/security";

const prisma = new PrismaClient();

async function main() {
  // Seed Campus Zones
  const zones = [
    {
      name: "Main Library",
      buildingCode: "LIB-01",
      latitude: 37.4275,
      longitude: -122.1697,
      deskLocation: "Ground Floor Reception Desk",
    },
    {
      name: "Student Union",
      buildingCode: "STU-02",
      latitude: 37.4241,
      longitude: -122.1704,
      deskLocation: "Info Counter, Lobby A",
    },
    {
      name: "Science & Engineering Block",
      buildingCode: "SCI-03",
      latitude: 37.4289,
      longitude: -122.1742,
      deskLocation: "Room 104 Security Office",
    },
    {
      name: "Central Cafeteria",
      buildingCode: "CAF-04",
      latitude: 37.4258,
      longitude: -122.1679,
      deskLocation: "Manager Booth near Exit B",
    },
    {
      name: "Sports & Athletics Complex",
      buildingCode: "SPT-05",
      latitude: 37.4312,
      longitude: -122.1635,
      deskLocation: "Main Locker Room Desk",
    },
  ];

  for (const zone of zones) {
    await prisma.zone.upsert({
      where: { name: zone.name },
      update: zone,
      create: zone,
    });
  }

  // Seed Demo Admin & Demo User
  await prisma.user.upsert({
    where: { email: "admin@findora.ai" },
    update: {},
    create: {
      email: "admin@findora.ai",
      fullName: "Campus Security Admin",
      passwordHash: hashPassword("Admin@Findora2026"),
      role: "admin",
    },
  });

  await prisma.user.upsert({
    where: { email: "alex@campus.edu" },
    update: {},
    create: {
      email: "alex@campus.edu",
      fullName: "Alex Rivera",
      passwordHash: hashPassword("User@Findora2026"),
      role: "user",
    },
  });

  console.log("Seed completed: 5 zones, 1 admin, 1 demo user.");
}

main()
  .catch((e) => {
    console.error("Seed failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
